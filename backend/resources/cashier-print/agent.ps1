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

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, 'Global\DorraCashierPrintAgent', [ref]$createdNew)
if (-not $createdNew) {
  exit 0
}

Set-Content -Path $pidPath -Value $PID -Encoding ASCII
Add-Type -AssemblyName System.Drawing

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

function Send-Heartbeat {
  $response = Invoke-AgentApi 'POST' '/cashier-print/agent/heartbeat' @{ hostname = $env:COMPUTERNAME }
  $printers = @($response.data.printers)
  Save-Printers $printers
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

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://127.0.0.1:17891/')
$listener.Start()
Write-AgentLog 'Agent started'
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
      if (((Get-Date) - $lastHeartbeat).TotalSeconds -ge 3) {
        try { Send-Heartbeat } catch { Write-AgentLog ("Heartbeat failed: " + $_.Exception.Message) }
        $lastHeartbeat = Get-Date
      }
    }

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
        Write-JsonResponse $context 200 @{ success = $true; online = $true }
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
  if ($listener.IsListening) { $listener.Stop() }
  $mutex.ReleaseMutex()
  $mutex.Dispose()
}
