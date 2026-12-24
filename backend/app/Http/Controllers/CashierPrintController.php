<?php

namespace App\Http\Controllers;

use App\Models\CashierPrintAgent;
use App\Models\CashierPrinter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CashierPrintController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $agents = CashierPrintAgent::query()
            ->with(['printers' => fn ($q) => $q->orderByDesc('is_default')->orderBy('name')])
            ->orderBy('id')
            ->get()
            ->map(fn (CashierPrintAgent $agent) => $this->agentPayload($agent));

        return response()->json([
            'success' => true,
            'data' => $agents,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120',
        ]);

        $pairingToken = Str::random(48);
        $agent = CashierPrintAgent::query()->create([
            'name' => trim($validated['name']),
            'pairing_token_hash' => hash('sha256', $pairingToken),
            'pairing_expires_at' => now()->addMinutes(30),
            'created_by' => $request->user()?->id,
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'agent' => $this->agentPayload($agent->fresh('printers')),
                'pairing_token' => $pairingToken,
                'install_url' => $this->installUrl($request, $pairingToken),
                'powershell' => $this->powershellCommand($request, $pairingToken),
            ],
            'message' => 'تم إنشاء وكيل الطباعة',
        ], 201);
    }

    public function refreshPairing(Request $request, CashierPrintAgent $agent): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $pairingToken = Str::random(48);
        $agent->update([
            'pairing_token_hash' => hash('sha256', $pairingToken),
            'pairing_expires_at' => now()->addMinutes(30),
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'agent' => $this->agentPayload($agent->fresh('printers')),
                'pairing_token' => $pairingToken,
                'install_url' => $this->installUrl($request, $pairingToken),
                'powershell' => $this->powershellCommand($request, $pairingToken),
            ],
        ]);
    }

    public function destroy(Request $request, CashierPrintAgent $agent): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $agent->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف وكيل الطباعة',
        ]);
    }

    public function storePrinter(Request $request, CashierPrintAgent $agent): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'ip' => 'required|string|max:45',
            'port' => 'nullable|integer|min:1|max:65535',
            'paper_width_mm' => 'nullable|integer|in:58,80',
        ]);

        $ip = trim($validated['ip']);
        if (! $this->isPrivateIpv4($ip)) {
            return response()->json([
                'success' => false,
                'message' => 'أدخل عنوان IP محلي صحيح للطابعة على نفس الشبكة',
            ], 422);
        }

        $port = (int) ($validated['port'] ?? 9100);
        $exists = $agent->printers()->where('ip', $ip)->where('port', $port)->exists();
        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'هذه الطابعة مضافة بالفعل على هذا الوكيل',
            ], 422);
        }

        $makeDefault = ! $agent->printers()->exists();
        $printer = $agent->printers()->create([
            'name' => trim($validated['name']),
            'ip' => $ip,
            'port' => $port,
            'paper_width_mm' => (int) ($validated['paper_width_mm'] ?? 80),
            'is_default' => $makeDefault,
            'probe_requested_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'data' => $printer,
            'message' => 'تم حفظ الطابعة، وجاري التأكد من وصول الجهاز إليها',
        ], 201);
    }

    public function setDefaultPrinter(Request $request, CashierPrinter $printer): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        CashierPrinter::query()
            ->where('cashier_print_agent_id', $printer->cashier_print_agent_id)
            ->update(['is_default' => false]);
        $printer->update(['is_default' => true]);

        return response()->json([
            'success' => true,
            'data' => $printer->fresh(),
        ]);
    }

    public function probePrinter(Request $request, CashierPrinter $printer): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $printer->update(['probe_requested_at' => now()]);

        return response()->json([
            'success' => true,
            'data' => $printer->fresh(),
        ]);
    }

    public function destroyPrinter(Request $request, CashierPrinter $printer): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }
        if ($denied = $this->denyUnlessManager($request)) {
            return $denied;
        }

        $agentId = $printer->cashier_print_agent_id;
        $wasDefault = $printer->is_default;
        $printer->delete();

        if ($wasDefault) {
            $next = CashierPrinter::query()->where('cashier_print_agent_id', $agentId)->orderBy('id')->first();
            $next?->update(['is_default' => true]);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الطابعة',
        ]);
    }

    public function install(Request $request, string $pair)
    {
        $agent = $this->agentForPairingToken($pair);
        if (! $agent) {
            return response('Pairing token is invalid or expired.', 404)
                ->header('Content-Type', 'text/plain; charset=utf-8');
        }

        $api = $this->agentApiBase($request);
        $pairLiteral = $this->psQuote($pair);
        $apiLiteral = $this->psQuote($api);

        $script = <<<PS
\$ErrorActionPreference = 'Stop'
\$pair = {$pairLiteral}
\$api = {$apiLiteral}
\$dir = Join-Path \$env:LOCALAPPDATA 'DorraCashierPrint'
New-Item -ItemType Directory -Force -Path \$dir | Out-Null
\$body = @{ pairing_token = \$pair; hostname = \$env:COMPUTERNAME } | ConvertTo-Json
\$pairRes = Invoke-RestMethod -Method Post -Uri (\$api + '/cashier-print/pair') -ContentType 'application/json; charset=utf-8' -Body \$body
if (-not \$pairRes.success -or -not \$pairRes.data.agent_token) { throw 'Pairing failed' }
\$config = @{ api = \$api; token = \$pairRes.data.agent_token; agent_id = \$pairRes.data.agent_id } | ConvertTo-Json
Set-Content -Path (Join-Path \$dir 'config.json') -Value \$config -Encoding UTF8
Invoke-WebRequest -Uri (\$api + '/cashier-print/agent.ps1') -OutFile (Join-Path \$dir 'agent.ps1')
\$pidFile = Join-Path \$dir 'agent.pid'
if (Test-Path \$pidFile) {
  \$oldPid = (Get-Content \$pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if (\$oldPid) { Stop-Process -Id \$oldPid -Force -ErrorAction SilentlyContinue }
}
\$agentFile = Join-Path \$dir 'agent.ps1'
Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File', \$agentFile)
\$startup = [Environment]::GetFolderPath('Startup')
\$startupCmd = Join-Path \$startup 'DorraCashierPrintAgent.cmd'
\$startupBody = '@echo off' + [Environment]::NewLine + 'powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + \$agentFile + '"'
Set-Content -Path \$startupCmd -Value \$startupBody -Encoding ASCII
Write-Host 'Dorra cashier print agent is running.'
PS;

        return response($script, 200)->header('Content-Type', 'text/plain; charset=utf-8');
    }

    public function refreshLocalAgent(): JsonResponse
    {
        $result = app(\App\Services\LocalPrintAgentRefresher::class)->refreshIfStale();

        return response()->json([
            'success' => $result['running'] || $result['updated'],
            'message' => $result['message'],
            'data' => $result,
        ], $result['running'] ? 200 : 422);
    }

    public function agentScript()
    {
        $path = resource_path('cashier-print/agent.ps1');
        if (! is_file($path)) {
            return response('Agent script is missing.', 404)->header('Content-Type', 'text/plain; charset=utf-8');
        }

        $script = (string) file_get_contents($path);
        if (! str_starts_with($script, "\xEF\xBB\xBF")) {
            $script = "\xEF\xBB\xBF".$script;
        }

        return response($script, 200)->header('Content-Type', 'text/plain; charset=utf-8');
    }

    private function agentScriptHash(): ?string
    {
        $path = resource_path('cashier-print/agent.ps1');
        if (! is_file($path)) {
            return null;
        }

        $script = (string) file_get_contents($path);
        if (! str_starts_with($script, "\xEF\xBB\xBF")) {
            $script = "\xEF\xBB\xBF".$script;
        }

        return hash('sha256', $script);
    }

    public function pair(Request $request): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }

        $validated = $request->validate([
            'pairing_token' => 'required|string|max:80',
            'hostname' => 'nullable|string|max:120',
        ]);

        $agent = $this->agentForPairingToken($validated['pairing_token']);
        if (! $agent) {
            return response()->json([
                'success' => false,
                'message' => 'رمز الربط غير صالح أو منتهي',
            ], 422);
        }

        $agentToken = Str::random(64);
        $agent->update([
            'token_hash' => hash('sha256', $agentToken),
            'pairing_token_hash' => null,
            'pairing_expires_at' => null,
            'hostname' => $validated['hostname'] ?? $agent->hostname,
            'last_seen_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'agent_id' => $agent->id,
                'agent_token' => $agentToken,
            ],
        ]);
    }

    public function heartbeat(Request $request): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }

        $agent = $this->agentFromRequest($request);
        if (! $agent) {
            return response()->json(['success' => false, 'message' => 'وكيل غير مصرح'], 401);
        }

        $validated = $request->validate([
            'hostname' => 'nullable|string|max:120',
        ]);

        $agent->update([
            'hostname' => $validated['hostname'] ?? $agent->hostname,
            'last_seen_at' => now(),
        ]);

        $printers = $agent->printers()->orderByDesc('is_default')->orderBy('id')->get()->map(function (CashierPrinter $printer) {
            return [
                'id' => $printer->id,
                'name' => $printer->name,
                'ip' => $printer->ip,
                'port' => $printer->port,
                'paper_width_mm' => $printer->paper_width_mm,
                'is_default' => $printer->is_default,
                'probe_requested' => $printer->probe_requested_at !== null
                    && ($printer->last_probe_at === null || $printer->probe_requested_at->gt($printer->last_probe_at)),
            ];
        });

        $inbox = app(\App\Services\WorkOrderPdfInbox::class);
        $inbox->purgeExpired();

        return response()->json([
            'success' => true,
            'data' => [
                'agent_id' => $agent->id,
                'printers' => $printers,
                'inbox_dir' => $inbox->directory(),
                'agent_sha256' => $this->agentScriptHash(),
            ],
        ]);
    }

    public function reportProbe(Request $request, CashierPrinter $printer): JsonResponse
    {
        if ($missing = $this->missingTablesResponse()) {
            return $missing;
        }

        $agent = $this->agentFromRequest($request);
        if (! $agent || $printer->cashier_print_agent_id !== $agent->id) {
            return response()->json(['success' => false, 'message' => 'وكيل غير مصرح'], 401);
        }

        $validated = $request->validate([
            'ok' => 'required|boolean',
            'message' => 'nullable|string|max:255',
        ]);

        $printer->update([
            'last_probe_ok' => (bool) $validated['ok'],
            'last_probe_message' => $validated['message'] ?? null,
            'last_probe_at' => now(),
        ]);
        $agent->update(['last_seen_at' => now()]);

        return response()->json([
            'success' => true,
            'data' => $printer->fresh(),
        ]);
    }

    private function agentPayload(CashierPrintAgent $agent): array
    {
        $agent->loadMissing('printers');

        return [
            'id' => $agent->id,
            'name' => $agent->name,
            'hostname' => $agent->hostname,
            'online' => $agent->isOnline(),
            'paired' => $agent->token_hash !== null,
            'last_seen_at' => optional($agent->last_seen_at)?->toIso8601String(),
            'printers' => $agent->printers->map(fn (CashierPrinter $printer) => [
                'id' => $printer->id,
                'name' => $printer->name,
                'ip' => $printer->ip,
                'port' => $printer->port,
                'paper_width_mm' => $printer->paper_width_mm,
                'is_default' => $printer->is_default,
                'last_probe_ok' => $printer->last_probe_ok,
                'last_probe_message' => $printer->last_probe_message,
                'last_probe_at' => optional($printer->last_probe_at)?->toIso8601String(),
            ])->values(),
        ];
    }

    private function agentForPairingToken(string $pair): ?CashierPrintAgent
    {
        return CashierPrintAgent::query()
            ->where('pairing_token_hash', hash('sha256', $pair))
            ->where('pairing_expires_at', '>', now())
            ->first();
    }

    private function agentFromRequest(Request $request): ?CashierPrintAgent
    {
        $token = $request->bearerToken();
        if (! is_string($token) || $token === '') {
            return null;
        }

        return CashierPrintAgent::query()->where('token_hash', hash('sha256', $token))->first();
    }

    private function denyUnlessManager(Request $request): ?JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['success' => false, 'message' => 'غير مصرح'], 401);
        }
        if ($user->isAdmin()) {
            return null;
        }
        foreach (['operations.generalSettings.add', 'operations.generalSettings.edit', 'operations.generalSettings.delete'] as $permission) {
            if ($user->hasPermission($permission)) {
                return null;
            }
        }

        return response()->json(['success' => false, 'message' => 'غير مصرح'], 403);
    }

    private function missingTablesResponse(): ?JsonResponse
    {
        if (\Illuminate\Support\Facades\Schema::hasTable('cashier_print_agents')
            && \Illuminate\Support\Facades\Schema::hasTable('cashier_printers')) {
            return null;
        }

        return response()->json([
            'success' => false,
            'message' => 'جداول طباعة الكاشير غير موجودة — نفّذ php artisan migrate',
        ], 503);
    }

    private function isPrivateIpv4(string $ip): bool
    {
        if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            return false;
        }
        $long = ip2long($ip);
        if ($long === false) {
            return false;
        }

        return ($long >= ip2long('10.0.0.0') && $long <= ip2long('10.255.255.255'))
            || ($long >= ip2long('172.16.0.0') && $long <= ip2long('172.31.255.255'))
            || ($long >= ip2long('192.168.0.0') && $long <= ip2long('192.168.255.255'));
    }

    private function installUrl(Request $request, string $pair): string
    {
        return $this->agentApiBase($request).'/cashier-print/install/'.$pair;
    }

    private function agentApiBase(Request $request): string
    {
        $host = $request->getHost() ?: '127.0.0.1';
        $scheme = $request->getScheme() ?: 'http';
        $port = (int) $request->getPort();
        if (in_array($port, [3000, 3001], true)) {
            return $scheme.'://'.$host.':8000/api';
        }

        return $request->getSchemeAndHttpHost().'/api';
    }

    private function powershellCommand(Request $request, string $pair): string
    {
        $url = $this->installUrl($request, $pair);

        return 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm \''.$url.'\' | iex"';
    }

    private function psQuote(string $value): string
    {
        return "'".str_replace("'", "''", $value)."'";
    }
}
