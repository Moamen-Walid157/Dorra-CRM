$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'DorraCashierPrint'
$configPath = Join-Path $root 'config.json'
$pidPath = Join-Path $root 'agent.pid'
$logPath = Join-Path $root 'agent.log'
$printersPath = Join-Path $root 'printers.json'

function Write-AgentLog([string]$Message) {
  $line = ('{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message)
  Add-Content -Path $logPath -Value $line -Encoding UTF8
}

if (-not (Test-Path $configPath)) {
  Write-AgentLog 'Missing config.json'
  exit 1
}

$config = Get-Content -Path $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
$api = [string]$config.api
$token = [string]$config.token
if (-not $api -or -not $token) {
  Write-AgentLog 'Config is incomplete'
  exit 1
}

function Get-LocalAgentHash {
  $path = Join-Path $root 'agent.ps1'
  if (-not (Test-Path -LiteralPath $path)) { return '' }
  return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Sync-AgentScript([string]$ExpectedHash) {
  $dest = Join-Path $root 'agent.ps1'
  $tmp = $dest + '.download'
  try {
    Invoke-WebRequest -Uri ($api.TrimEnd('/') + '/cashier-print/agent.ps1') -OutFile $tmp -TimeoutSec 20 | Out-Null
  } catch {
    Write-AgentLog ('Agent update download failed: ' + $_.Exception.Message)
    return $false
  }
  if (-not (Test-Path -LiteralPath $tmp)) { return $false }
  $downloaded = (Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($ExpectedHash -and $downloaded -ne $ExpectedHash.ToLowerInvariant()) {
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    return $false
  }
  $current = Get-LocalAgentHash
  if ($downloaded -eq $current) {
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    return $false
  }
  Move-Item -LiteralPath $tmp -Destination $dest -Force
  Write-AgentLog 'Agent script updated'
  return $true
}

function Restart-AgentProcess {
  $dest = Join-Path $root 'agent.ps1'
  Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File', $dest)
}

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, 'Global\DorraCashierPrintAgent', [ref]$createdNew)
if (-not $createdNew) {
  exit 0
}

if (Sync-AgentScript '') {
  $mutex.ReleaseMutex()
  $mutex.Dispose()
  Restart-AgentProcess
  exit 0
}

Set-Content -Path $pidPath -Value $PID -Encoding ASCII
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
$script:InboxDir = ''
$script:ExpectedAgentHash = ''
$script:RestartAfterUpdate = $false

function Invoke-AgentApi([string]$Method, [string]$Path, $Body = $null) {
  $headers = @{ Authorization = "Bearer $token"; Accept = 'application/json' }
  $uri = $api.TrimEnd('/') + $Path
  if ($null -eq $Body) {
    return Invoke-RestMethod -Method $Method -Uri $uri -Headers $headers
  }
  $json = $Body | ConvertTo-Json -Compress -Depth 6
  return Invoke-RestMethod -Method $Method -Uri $uri -Headers $headers -ContentType 'application/json; charset=utf-8' -Body $json
}

function Test-PrinterPort([string]$Ip, [int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect($Ip, $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne(2000, $false)) {
      return $false
    }
    $client.EndConnect($async)
    return $client.Connected
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

function Save-Printers($Printers) {
  $Printers | ConvertTo-Json -Depth 5 | Set-Content -Path $printersPath -Encoding UTF8
}

function Read-Printers {
  if (-not (Test-Path $printersPath)) { return @() }
  $raw = Get-Content -Path $printersPath -Raw -Encoding UTF8
  if (-not $raw) { return @() }
  $parsed = $raw | ConvertFrom-Json
  if ($parsed -is [System.Array]) { return $parsed }
  return @($parsed)
}

function Get-DefaultPrinter {
  $printers = @(Read-Printers)
  $default = $printers | Where-Object { $_.is_default } | Select-Object -First 1
  if ($default) { return $default }
  return $printers | Select-Object -First 1
}

function Get-PrinterById($Id) {
  if ($null -eq $Id -or [string]$Id -eq '') { return $null }
  $printers = @(Read-Printers)
  return $printers | Where-Object { [int]$_.id -eq [int]$Id } | Select-Object -First 1
}

function Get-PrinterIdentity([string]$Ip, [int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect($Ip, $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne(2000, $false)) { return '' }
    $client.EndConnect($async)
    $stream = $client.GetStream()
    $stream.ReadTimeout = 800
    $cmd = [byte[]](0x1D, 0x49, 0x43)
    $stream.Write($cmd, 0, $cmd.Length)
    $stream.Flush()
    Start-Sleep -Milliseconds 220
    $buffer = New-Object byte[] 64
    try {
      $read = $stream.Read($buffer, 0, $buffer.Length)
      if ($read -gt 0) {
        return ([System.Text.Encoding]::ASCII.GetString($buffer, 0, $read)).Trim([char]0)
      }
    } catch {}
    return ''
  } catch {
    return ''
  } finally {
    $client.Close()
  }
}

function Resolve-PrintWidthDots([int]$PaperWidthMm, [string]$Model) {
  if ($PaperWidthMm -le 58) { return 384 }
  # Epson TM-T88III and close clones print 512 dots. 576-dot jobs can desync and print an error slip.
  if ($Model -match 'TM-T88') { return 512 }
  return 576
}

function Convert-PngToEscPos([string]$Base64, [int]$WidthDots) {
  $bytes = [Convert]::FromBase64String($Base64)
  $inputStream = New-Object System.IO.MemoryStream(,$bytes)
  $source = [System.Drawing.Bitmap]::FromStream($inputStream)
  $widthDots = [Math]::Max(8, $WidthDots)
  $heightDots = [Math]::Max(1, [int][Math]::Round($source.Height * ($widthDots / [Math]::Max(1, $source.Width))))
  $bitmap = New-Object System.Drawing.Bitmap $widthDots, $heightDots
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.Clear([System.Drawing.Color]::White)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.DrawImage($source, 0, 0, $widthDots, $heightDots)
  $graphics.Dispose()
  $source.Dispose()
  $inputStream.Dispose()

  $rect = New-Object System.Drawing.Rectangle 0, 0, $bitmap.Width, $bitmap.Height
  $data = $bitmap.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $stride = $data.Stride
  $pixels = New-Object byte[] ($stride * $bitmap.Height)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $pixels, 0, $pixels.Length)
  $bitmap.UnlockBits($data)

  $widthBytes = [int][Math]::Ceiling($widthDots / 8)
  $output = New-Object System.Collections.Generic.List[byte]
  $output.AddRange([byte[]](0x1B, 0x40))

  $row = 0
  while ($row -lt $heightDots) {
    $chunk = [Math]::Min(240, $heightDots - $row)
    $output.AddRange([byte[]](0x1D, 0x76, 0x30, 0x00))
    $output.Add([byte]($widthBytes -band 0xFF))
    $output.Add([byte](($widthBytes -shr 8) -band 0xFF))
    $output.Add([byte]($chunk -band 0xFF))
    $output.Add([byte](($chunk -shr 8) -band 0xFF))

    for ($y = 0; $y -lt $chunk; $y++) {
      $rowOffset = ($row + $y) * $stride
      for ($xb = 0; $xb -lt $widthBytes; $xb++) {
        $value = 0
        for ($bit = 0; $bit -lt 8; $bit++) {
          $x = ($xb * 8) + $bit
          if ($x -ge $widthDots) { continue }
          $i = $rowOffset + ($x * 4)
          $luma = [int](($pixels[$i + 2] * 0.3) + ($pixels[$i + 1] * 0.59) + ($pixels[$i] * 0.11))
          if ($luma -lt 170) {
            $value = $value -bor (0x80 -shr $bit)
          }
        }
        $output.Add([byte]$value)
      }
    }
    $row += $chunk
  }

  $bitmap.Dispose()
  $output.AddRange([byte[]](0x0A, 0x0A, 0x0A, 0x1D, 0x56, 0x41, 0x10))
  return ,$output.ToArray()
}

function Send-ToPrinter([string]$Ip, [int]$Port, [byte[]]$Payload) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect($Ip, $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne(4000, $false)) {
      throw "Printer $Ip`:$Port did not accept the connection"
    }
    $client.EndConnect($async)
    $stream = $client.GetStream()
    $stream.Write($Payload, 0, $Payload.Length)
    $stream.Flush()
    Start-Sleep -Milliseconds 250
  } finally {
    $client.Close()
  }
}

Add-Type -AssemblyName System.Net.Http
$script:HeartbeatClient = New-Object System.Net.Http.HttpClient
$script:HeartbeatClient.Timeout = [TimeSpan]::FromSeconds(15)
$script:HeartbeatTask = $null
$script:HeartbeatResponse = $null
$script:HeartbeatReading = $false

function Complete-HeartbeatResponse($response) {
  $printers = @($response.data.printers)
  Save-Printers $printers
  $script:ExpectedAgentHash = [string]$response.data.agent_sha256
  $inbox = [string]$response.data.inbox_dir
  if ($inbox) {
    $script:InboxDir = $inbox
    if (-not (Test-Path -LiteralPath $inbox)) {
      New-Item -ItemType Directory -Force -Path $inbox | Out-Null
    }
  }
  foreach ($printer in $printers) {
    if (-not $printer.probe_requested) { continue }
    $ok = Test-PrinterPort ([string]$printer.ip) ([int]$printer.port)
    $message = if ($ok) { 'reachable' } else { 'unreachable' }
    try {
      Invoke-AgentApi 'POST' ("/cashier-print/agent/printers/" + $printer.id + "/probe") @{ ok = $ok; message = $message } | Out-Null
    } catch {
      Write-AgentLog ("Probe report failed: " + $_.Exception.Message)
    }
  }
}

# Keep server and printer checks from delaying the file picker.
function Update-Heartbeat {
  if (-not $script:HeartbeatTask) { return }
  if (-not $script:HeartbeatTask.IsCompleted) { return }
  try {
    if (-not $script:HeartbeatReading) {
      $script:HeartbeatResponse = $script:HeartbeatTask.GetAwaiter().GetResult()
      [void]$script:HeartbeatResponse.EnsureSuccessStatusCode()
      $script:HeartbeatTask = $script:HeartbeatResponse.Content.ReadAsStringAsync()
      $script:HeartbeatReading = $true
      return
    }
    $json = $script:HeartbeatTask.GetAwaiter().GetResult()
    $response = $json | ConvertFrom-Json
    Complete-HeartbeatResponse $response
  } catch {
    Write-AgentLog ("Heartbeat failed: " + $_.Exception.Message)
  }
  if ($script:HeartbeatResponse) { $script:HeartbeatResponse.Dispose() }
  $script:HeartbeatResponse = $null
  $script:HeartbeatTask = $null
  $script:HeartbeatReading = $false
}

function Send-Heartbeat {
  Update-Heartbeat
  if ($script:HeartbeatTask) { return }
  $json = @{ hostname = $env:COMPUTERNAME } | ConvertTo-Json -Compress
  $request = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, ($api.TrimEnd('/') + '/cashier-print/agent/heartbeat'))
  $request.Headers.TryAddWithoutValidation('Authorization', "Bearer $token") | Out-Null
  $request.Headers.TryAddWithoutValidation('Accept', 'application/json') | Out-Null
  $request.Content = New-Object System.Net.Http.StringContent($json, [System.Text.Encoding]::UTF8, 'application/json')
  $script:HeartbeatReading = $false
  $script:HeartbeatTask = $script:HeartbeatClient.SendAsync($request)
}

function Write-Cors($Response, $Request) {
  $origin = $Request.Headers['Origin']
  if ($origin) {
    $Response.Headers['Access-Control-Allow-Origin'] = $origin
  } else {
    $Response.Headers['Access-Control-Allow-Origin'] = '*'
  }
  $Response.Headers['Access-Control-Allow-Headers'] = 'Content-Type'
  $Response.Headers['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS'
}

function Write-JsonResponse($Context, [int]$Status, $Payload) {
  $json = $Payload | ConvertTo-Json -Compress -Depth 5
  $buffer = [System.Text.Encoding]::UTF8.GetBytes($json)
  $Context.Response.StatusCode = $Status
  $Context.Response.ContentType = 'application/json; charset=utf-8'
  Write-Cors $Context.Response $Context.Request
  $Context.Response.OutputStream.Write($buffer, 0, $buffer.Length)
  $Context.Response.Close()
}

function Read-RequestBody($Request) {
  $reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
  try { return $reader.ReadToEnd() } finally { $reader.Close() }
}

function Test-PdfHeader([string]$Path) {
  $stream = [System.IO.File]::OpenRead($Path)
  try {
    $buffer = New-Object byte[] 5
    $read = $stream.Read($buffer, 0, 5)
    if ($read -lt 5) { return $false }
    return ([System.Text.Encoding]::ASCII.GetString($buffer) -eq '%PDF-')
  } finally {
    $stream.Close()
  }
}

$script:PickerWorker = $null
$script:PickerScript = Join-Path $env:TEMP 'dorra-pick-pdf-worker.ps1'

function Stop-PickerWorker {
  if ($script:PickerWorker) {
    try {
      if (-not $script:PickerWorker.HasExited) { $script:PickerWorker.Kill() }
    } catch {}
    try { $script:PickerWorker.Dispose() } catch {}
    $script:PickerWorker = $null
  }
}

function Start-PickerWorker {
  if ($script:PickerWorker) {
    try { if (-not $script:PickerWorker.HasExited) { return } } catch {}
    Stop-PickerWorker
  }
  if (-not (Test-Path -LiteralPath $script:PickerScript) -or -not $script:PickerScriptWritten) {
    Write-PickerScript
  }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'powershell.exe'
  $psi.Arguments = '-NoProfile -STA -ExecutionPolicy Bypass -File "' + $script:PickerScript + '"'
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardInput = $true
  $script:PickerWorker = [System.Diagnostics.Process]::Start($psi)
}

function Write-PickerScript {
  @'
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Application]::EnableVisualStyles()
$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding($false)))
$command = $reader.ReadLine()
if (-not $command) { exit 0 }
$parts = $command.Split([char]'|', 2)
$mode = $parts[0]
$outFile = $parts[1]
$paths = @()
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.ShowInTaskbar = $true
$owner.StartPosition = 'CenterScreen'
$owner.Width = 320
$owner.Height = 80
$owner.Text = 'اختيار ملفات PDF'
$owner.Show()
$owner.Activate()
$owner.BringToFront()
if ($mode -eq 'folder') {
  $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
  $dialog.Description = 'اختيار مجلد ملفات PDF'
  if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
    $paths = @(Get-ChildItem -LiteralPath $dialog.SelectedPath -Filter '*.pdf' -File -Recurse | ForEach-Object { $_.FullName })
  }
} else {
  $dialog = New-Object System.Windows.Forms.OpenFileDialog
  $dialog.Filter = 'PDF (*.pdf)|*.pdf'
  $dialog.Multiselect = $true
  $dialog.Title = 'اختيار ملفات PDF'
  if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
    $paths = @($dialog.FileNames)
  }
}
$owner.Close()
$owner.Dispose()
$paths | Set-Content -LiteralPath $outFile -Encoding UTF8
'@ | Set-Content -LiteralPath $script:PickerScript -Encoding UTF8
  $script:PickerScriptWritten = $true
}

function Select-LocalPdfs([bool]$Folder) {
  $outFile = Join-Path $env:TEMP ('dorra-pick-' + [guid]::NewGuid().ToString('N') + '.txt')
  $mode = if ($Folder) { 'folder' } else { 'files' }
  try {
    Start-PickerWorker
    $proc = $script:PickerWorker
    $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($mode + '|' + $outFile + "`n")
    $proc.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $proc.StandardInput.BaseStream.Flush()
    $proc.StandardInput.Close()
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) { throw 'تعذر فتح نافذة اختيار الملفات' }
    if (-not (Test-Path -LiteralPath $outFile)) { return @() }
    $paths = @(Get-Content -LiteralPath $outFile -Encoding UTF8 | Where-Object { $_ })
    return $paths
  } finally {
    Remove-Item -LiteralPath $outFile -Force -ErrorAction SilentlyContinue
    Stop-PickerWorker
    try { Start-PickerWorker } catch { Write-AgentLog ('Picker preparation failed: ' + $_.Exception.Message) }
  }
}

function Copy-PdfsToInbox([string[]]$Paths) {
  $deadline = (Get-Date).AddSeconds(15)
  while (-not $script:InboxDir -and $script:HeartbeatTask -and (Get-Date) -lt $deadline) {
    Update-Heartbeat
    if (-not $script:InboxDir) { Start-Sleep -Milliseconds 100 }
  }
  if (-not $script:InboxDir) {
    throw 'مجلد تجهيز الملفات غير جاهز — انتظر اتصال وكيل الطباعة بالسيرفر'
  }
  if (-not (Test-Path -LiteralPath $script:InboxDir)) {
    New-Item -ItemType Directory -Force -Path $script:InboxDir | Out-Null
  }
  $files = @()
  foreach ($source in $Paths) {
    if (-not (Test-Path -LiteralPath $source)) { continue }
    $name = [System.IO.Path]::GetFileName($source)
    if ($name -notmatch '\.pdf$') { continue }
    $size = (Get-Item -LiteralPath $source).Length
    if ($size -le 0) { throw "ملف PDF فارغ: $name" }
    if ([int64]$size -gt 2147483648) { throw "ملف أكبر من 2 جيجابايت: $name" }
    if (-not (Test-PdfHeader $source)) { throw "يجب اختيار ملف PDF صالح: $name" }
    $token = [guid]::NewGuid().ToString('N')
    $dest = Join-Path $script:InboxDir ($token + '.pdf')
    [System.IO.File]::Copy($source, $dest, $true)
    # File.Copy keeps the source timestamp; purge must see the staging time.
    (Get-Item -LiteralPath $dest).LastWriteTime = Get-Date
    $meta = @{ token = $token; name = $name; size = $size } | ConvertTo-Json -Compress
    $metaPath = Join-Path $script:InboxDir ($token + '.json')
    [System.IO.File]::WriteAllText($metaPath, $meta)
    (Get-Item -LiteralPath $metaPath).LastWriteTime = Get-Date
    $files += @{ token = $token; name = $name; size = $size }
  }
  return $files
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://127.0.0.1:17891/')
$listener.Start()
Write-AgentLog 'Agent started'
try { Start-PickerWorker } catch { Write-AgentLog ('Picker preparation failed: ' + $_.Exception.Message) }
$lastHeartbeat = [datetime]::MinValue

try {
  while ($listener.IsListening) {
    if (((Get-Date) - $lastHeartbeat).TotalSeconds -ge 3) {
      try {
        Send-Heartbeat
      } catch {
        Write-AgentLog ("Heartbeat failed: " + $_.Exception.Message)
      }
      $lastHeartbeat = Get-Date
    }

    $pending = $listener.BeginGetContext($null, $null)
    while (-not $pending.AsyncWaitHandle.WaitOne(400)) {
      try { Update-Heartbeat } catch { Write-AgentLog ("Heartbeat failed: " + $_.Exception.Message) }
      if (((Get-Date) - $lastHeartbeat).TotalSeconds -ge 3) {
        try { Send-Heartbeat } catch { Write-AgentLog ("Heartbeat failed: " + $_.Exception.Message) }
        $lastHeartbeat = Get-Date
        if ($script:ExpectedAgentHash -and (Get-LocalAgentHash) -ne $script:ExpectedAgentHash.ToLowerInvariant()) {
          if (Sync-AgentScript $script:ExpectedAgentHash) {
            $script:RestartAfterUpdate = $true
            $listener.Stop()
            break
          }
        }
      }
    }
    if ($script:RestartAfterUpdate) { break }

    $context = $listener.EndGetContext($pending)
    $path = $context.Request.Url.AbsolutePath.TrimEnd('/')
    if ($path -eq '') { $path = '/' }

    try {
      if ($context.Request.HttpMethod -eq 'OPTIONS') {
        Write-Cors $context.Response $context.Request
        $context.Response.StatusCode = 204
        $context.Response.Close()
        continue
      }

      if ($context.Request.HttpMethod -eq 'GET' -and $path -eq '/health') {
        Write-JsonResponse $context 200 @{ success = $true; online = $true; file_pick = $true; agent_rev = 2 }
        continue
      }

      if ($context.Request.HttpMethod -eq 'POST' -and ($path -eq '/pick-pdfs' -or $path -eq '/pick-pdf-folder')) {
        $paths = @(Select-LocalPdfs ($path -eq '/pick-pdf-folder'))
        if ($paths.Count -eq 0) {
          Write-JsonResponse $context 200 @{ success = $true; cancelled = $true; files = @() }
          continue
        }
        $copied = @(Copy-PdfsToInbox $paths)
        if ($copied.Count -eq 0) { throw 'لم يتم العثور على ملفات PDF' }
        Write-AgentLog ("Staged " + $copied.Count + " PDF file(s)")
        Write-JsonResponse $context 200 @{ success = $true; cancelled = $false; files = $copied }
        continue
      }

      if ($context.Request.HttpMethod -eq 'POST' -and $path -eq '/print') {
        $raw = Read-RequestBody $context.Request
        $body = $raw | ConvertFrom-Json
        $printer = if ($body.printer_id) { Get-PrinterById $body.printer_id } else { Get-DefaultPrinter }
        if (-not $printer) { throw 'No cashier printer is configured' }
        if (-not $body.png_base64) { throw 'Missing receipt image' }
        if (-not (Test-PrinterPort ([string]$printer.ip) ([int]$printer.port))) {
          throw "Printer $($printer.ip):$($printer.port) did not accept the connection"
        }
        $model = Get-PrinterIdentity ([string]$printer.ip) ([int]$printer.port)
        $widthDots = Resolve-PrintWidthDots ([int]$printer.paper_width_mm) $model
        $payload = Convert-PngToEscPos ([string]$body.png_base64) $widthDots
        Send-ToPrinter ([string]$printer.ip) ([int]$printer.port) $payload
        Write-AgentLog ("Printed receipt on " + $printer.ip + " model=" + $model + " width=" + $widthDots)
        Write-JsonResponse $context 200 @{ success = $true; printer = $printer.name; ip = $printer.ip }
        continue
      }

      Write-JsonResponse $context 404 @{ success = $false; message = 'Not found' }
    } catch {
      Write-AgentLog ("Request failed: " + $_.Exception.Message)
      try {
        Write-JsonResponse $context 422 @{ success = $false; message = $_.Exception.Message }
      } catch {}
    }
  }
} finally {
  Stop-PickerWorker
  if ($listener.IsListening) { $listener.Stop() }
  $mutex.ReleaseMutex()
  $mutex.Dispose()
}

if ($script:RestartAfterUpdate) {
  Restart-AgentProcess
}
