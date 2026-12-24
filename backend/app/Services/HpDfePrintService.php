<?php

namespace App\Services;

use App\Models\Machine;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Submit PDFs to HP Production Pro DFE the same way as Dorra - printer/Send-FirstJob.ps1:
 * 1) Optional JMF KnownDevices / QueueStatus probe
 * 2) Copy asset onto the Jobs share
 * 3) Atomically stage+rename a JDF ticket into the JDF hot folder
 */
final class HpDfePrintService
{
    public const MODE_QUEUE = 'queue';

    public const MODE_HELD = 'held';

    /**
     * @return array{
     *   ok: bool,
     *   job_id: string,
     *   job_name: string,
     *   copies: int,
     *   faces: string,
     *   colors: string,
     *   submit_mode: string,
     *   asset_unc: string,
     *   jdf_unc: string,
     *   jmf?: array{ok: bool, status: int|null, message: string}
     * }
     */
    public function submitPdf(
        Machine $machine,
        UploadedFile|string $pdf,
        string $jobName,
        int $copies = 1,
        string $faces = '1',
        string $colors = '1',
        string $submitMode = self::MODE_QUEUE,
        ?string $originalFilename = null
    ): array {
        $cfg = $this->resolveConnection($machine);
        if (! $cfg['enabled']) {
            throw new RuntimeException('اتصال الطابعة غير مفعّل لهذه الماكينة.');
        }
        if ($cfg['dfe_host'] === '' && $cfg['share_host'] === '' && $cfg['jobs_root'] === '') {
            throw new RuntimeException('عنوان الـ DFE أو مسار مجلد Jobs غير مضبوط على الماكينة.');
        }

        $copies = max(1, $copies);
        $faces = $faces === '2' ? '2' : '1';
        $submitMode = $submitMode === self::MODE_HELD ? self::MODE_HELD : self::MODE_QUEUE;
        $jobName = $this->sanitizeJobName($jobName !== '' ? $jobName : 'Dorra-Job');
        $jobId = preg_replace('/[^A-Za-z0-9]/', '', $jobName) . '-' . now()->format('YmdHis');
        $remoteName = $this->safeRemotePdfName($originalFilename, $jobId);

        $localPath = $pdf instanceof UploadedFile ? $pdf->getRealPath() : $pdf;
        if (! is_string($localPath) || $localPath === '' || ! is_file($localPath)) {
            throw new RuntimeException('ملف PDF غير صالح.');
        }

        $jobsRoot = $cfg['jobs_root'];
        if ($jobsRoot === '') {
            throw new RuntimeException('تعذر بناء مسار مجلد Jobs. اضبط share_host أو HP_DFE_JOBS_ROOT.');
        }
        if (! is_dir($jobsRoot)) {
            throw new RuntimeException("لا يمكن فتح مجلد Jobs: {$jobsRoot}");
        }

        $assetDir = $this->joinPath($jobsRoot, $cfg['asset_folder']);
        $jdfDir = $this->joinPath($jobsRoot, $cfg['jdf_folder']);
        if (! is_dir($jdfDir)) {
            throw new RuntimeException("مجلد JDF الساخن غير موجود: {$jdfDir}");
        }
        if (! is_dir($assetDir) && ! @mkdir($assetDir, 0775, true) && ! is_dir($assetDir)) {
            throw new RuntimeException("تعذر إنشاء مجلد الأصول: {$assetDir}");
        }

        $assetPath = $this->joinPath($assetDir, $remoteName);
        $partialPath = $assetPath.'.part';
        if (is_file($partialPath)) {
            @unlink($partialPath);
        }
        if (! @copy($localPath, $partialPath)) {
            @unlink($partialPath);
            throw new RuntimeException("فشل نسخ الملف إلى {$assetPath}");
        }
        if (is_file($assetPath)) {
            @unlink($assetPath);
        }
        if (! @rename($partialPath, $assetPath)) {
            $renamed = @copy($partialPath, $assetPath);
            @unlink($partialPath);
            if (! $renamed) {
                throw new RuntimeException("فشل نسخ الملف إلى {$assetPath}");
            }
        }

        $fileUrl = $this->buildFileUrl($cfg['share_host'], $cfg['jobs_share_name'], $cfg['asset_folder'], $remoteName);
        $jdf = $this->buildJdf(
            $jobId,
            $jobName,
            $fileUrl,
            $copies,
            $faces,
            $colors,
            $submitMode,
            (bool) $cfg['auto_send_to_press'],
            (string) $cfg['press_device_id'],
            (string) $cfg['press_queue'],
            (string) ($cfg['press_device_name'] ?? $cfg['press_device_id']),
            (string) ($cfg['return_jmf_url'] ?? '')
        );

        // Single submission path: hot-folder JDF only.
        // (A second JMF SubmitQueueEntry was double-printing on the press.)
        $assetJdf = $this->joinPath($assetDir, $jobId . '.jdf');
        $remoteJdf = $this->joinPath($jdfDir, $jobId . '.jdf');
        if (@file_put_contents($assetJdf, $jdf) === false) {
            throw new RuntimeException("فشل كتابة تذكرة JDF: {$assetJdf}");
        }
        $stagedJdf = $this->joinPath($assetDir, $jobId . '.hot.jdf');
        if (@copy($assetJdf, $stagedJdf) === false) {
            throw new RuntimeException("فشل تجهيز تذكرة JDF للمجلد الساخن");
        }
        if (! @rename($stagedJdf, $remoteJdf)) {
            if (! @copy($stagedJdf, $remoteJdf) || ! @unlink($stagedJdf)) {
                throw new RuntimeException("فشل نقل تذكرة JDF إلى المجلد الساخن: {$remoteJdf}");
            }
        }

        Log::info('HP DFE print job submitted', [
            'machine_id' => $machine->id,
            'job_id' => $jobId,
            'copies' => $copies,
            'faces' => $faces,
            'colors' => $colors,
            'submit_mode' => $submitMode,
            'auto_send_to_press' => $cfg['auto_send_to_press'],
            'press_device_id' => $cfg['press_device_id'],
            'press_queue' => $cfg['press_queue'],
            'asset' => $assetPath,
            'jdf' => $remoteJdf,
        ]);

        if ($cfg['dfe_host'] !== '') {
            \App\Support\DetachedArtisan::run('jmf-probe', (int) $machine->id);
        }

        return [
            'ok' => true,
            'job_id' => $jobId,
            'job_name' => $jobName,
            'copies' => $copies,
            'faces' => $faces,
            'colors' => $colors,
            'submit_mode' => $submitMode,
            'auto_send_to_press' => (bool) $cfg['auto_send_to_press'],
            'press_device_id' => (string) $cfg['press_device_id'],
            'press_queue' => (string) $cfg['press_queue'],
            'asset_unc' => $assetPath,
            'jdf_unc' => $remoteJdf,
            'jmf' => null,
        ];
    }

    /**
     * @return array{ok: bool, status: int|null, message: string, body?: string}
     */
    public function probeMachineJmf(Machine $machine): array
    {
        $cfg = $this->resolveConnection($machine);
        if ($cfg['dfe_host'] === '') {
            return [
                'ok' => false,
                'status' => null,
                'message' => 'عنوان الـ DFE غير مضبوط.',
            ];
        }

        return $this->probeJmf($cfg['dfe_host'], (int) $cfg['jmf_port']);
    }

    /**
     * @return array{ok: bool, status: int|null, message: string, body?: string}
     */
    public function testConnection(Machine $machine): array
    {
        $cfg = $this->resolveConnection($machine);
        if ($cfg['dfe_host'] === '') {
            return [
                'ok' => false,
                'status' => null,
                'message' => 'عنوان الـ DFE غير مضبوط.',
            ];
        }

        $probe = $this->probeJmf($cfg['dfe_host'], (int) $cfg['jmf_port']);
        $resolved = $this->findAccessibleJobsRoot($cfg);
        $jobsRoot = $resolved['path'];
        $shareOk = $resolved['ok'];
        $jdfPath = $shareOk ? $this->joinPath($jobsRoot, $cfg['jdf_folder']) : '';
        $jdfOk = $jdfPath !== '' && is_dir($jdfPath);

        $parts = [$probe['message']];
        if ($shareOk) {
            $parts[] = "مجلد Jobs متاح: {$jobsRoot}";
        } else {
            $tried = implode(' | ', $resolved['tried']);
            $parts[] = "مجلد Jobs غير مرئي لعملية PHP (جرّبنا: {$tried}). "
                . 'محرك P:\\ يظهر في PowerShell فقط لنفس الجلسة — أوقف الـ backend ثم شغّله من نفس نافذة PowerShell التي نفّذت net use، '
                . 'أو خزّن الاعتمادات ثم استخدم UNC: cmdkey /add:' . $cfg['share_host']
                . ' /user:' . $cfg['share_host'] . '\\Unicorn ثم ضع مسار Jobs المحلي = \\\\' . $cfg['share_host'] . '\\' . $cfg['jobs_share_name'];
        }
        if ($shareOk) {
            $parts[] = $jdfOk
                ? "مجلد JDF موجود: {$jdfPath}"
                : "مجلد JDF غير موجود داخل Jobs (المتوقع: {$jdfPath})";
        }

        return [
            'ok' => $probe['ok'] && $shareOk && $jdfOk,
            'status' => $probe['status'],
            'message' => implode(' — ', $parts),
            'body' => $probe['body'] ?? null,
            'jobs_root' => $jobsRoot,
            'jmf_ok' => $probe['ok'],
            'jobs_ok' => $shareOk,
            'jdf_ok' => $jdfOk,
            'tried_paths' => $resolved['tried'],
        ];
    }

    /**
     * @return array{
     *   enabled: bool,
     *   dfe_host: string,
     *   share_host: string,
     *   jobs_share_name: string,
     *   asset_folder: string,
     *   jdf_folder: string,
     *   jmf_port: int,
     *   jobs_root: string,
     *   auto_send_to_press: bool,
     *   press_device_id: string,
     *   press_queue: string
     * }
     */
    public function resolveConnection(Machine $machine): array
    {
        $dfeHost = trim((string) ($machine->dfe_host ?: env('HP_DFE_HOST', '')));
        $shareHost = trim((string) ($machine->share_host ?: env('HP_DFE_SHARE_HOST', $dfeHost)));
        $jobsShareName = trim((string) ($machine->jobs_share_name ?: env('HP_DFE_JOBS_SHARE', 'Jobs'))) ?: 'Jobs';
        $assetFolder = trim((string) ($machine->asset_folder ?: env('HP_DFE_ASSET_FOLDER', 'DorraTest'))) ?: 'DorraTest';
        $jdfFolder = trim((string) ($machine->jdf_folder ?: env('HP_DFE_JDF_FOLDER', 'JDF'))) ?: 'JDF';
        $jmfPort = (int) ($machine->jmf_port ?: env('HP_DFE_JMF_PORT', 8080));
        if ($jmfPort < 1 || $jmfPort > 65535) {
            $jmfPort = 8080;
        }

        $autoSend = $machine->auto_send_to_press;
        if ($autoSend === null) {
            $autoSend = filter_var(env('HP_DFE_AUTO_SEND_TO_PRESS', true), FILTER_VALIDATE_BOOLEAN);
        }
        // Device/@DeviceID must be the press DeviceID from KnownDevices (HPI7800).
        // Using the Press Controller host IP routes to "press controller" and still needs drag.
        $rawPressTarget = trim((string) ($machine->press_device_id ?: env('HP_DFE_PRESS_DEVICE_ID', 'HPI7800')));
        $pressDeviceId = $rawPressTarget;
        $pressDeviceName = trim((string) env(
            'HP_DFE_PRESS_DEVICE_NAME',
            'HPI7800 / HP Indigo 7800 Digital Press'
        )) ?: 'HPI7800 / HP Indigo 7800 Digital Press';
        if ($pressDeviceId === '' || filter_var($pressDeviceId, FILTER_VALIDATE_IP)) {
            $pressDeviceId = 'HPI7800';
        } elseif (preg_match('/^(HPI\d+)/i', $pressDeviceId, $m) === 1) {
            // Accept "HPI7800 / HP Indigo 7800 Digital Press" and keep DeviceID = HPI7800.
            if (str_contains($rawPressTarget, '/')) {
                $pressDeviceName = $rawPressTarget;
            }
            $pressDeviceId = strtoupper($m[1]);
        }
        $pressQueue = $this->normalizePressQueue(
            (string) ($machine->press_queue ?: env('HP_DFE_PRESS_QUEUE', 'Print'))
        );
        // JMF path device id (prodflow/jmf/{id}) — same as KnownDevices DeviceID.
        $pressJmfDeviceId = trim((string) (
            env('HP_DFE_PRESS_JMF_DEVICE_ID', '') ?: $pressDeviceId ?: 'HPI7800'
        )) ?: 'HPI7800';

        // Priority: machine.jobs_root → HP_DFE_JOBS_ROOT → UNC \\share_host\Jobs
        $jobsRootOverride = trim((string) ($machine->jobs_root ?: env('HP_DFE_JOBS_ROOT', '')));
        if ($jobsRootOverride !== '') {
            $jobsRoot = $this->normalizeJobsRoot($jobsRootOverride);
        } else {
            $jobsRoot = $shareHost !== '' ? '\\\\' . $shareHost . '\\' . $jobsShareName : '';
        }

        // Prefer a path PHP can actually see (mapped drive letters often fail for the web process).
        $accessible = $this->findAccessibleJobsRoot([
            'jobs_root' => $jobsRoot,
            'share_host' => $shareHost,
            'jobs_share_name' => $jobsShareName,
            'jdf_folder' => $jdfFolder,
            'dfe_host' => $dfeHost,
            'asset_folder' => $assetFolder,
            'jmf_port' => $jmfPort,
            'enabled' => (bool) $machine->print_connection_enabled,
        ]);
        if ($accessible['ok']) {
            $jobsRoot = $accessible['path'];
        }

        return [
            'enabled' => (bool) $machine->print_connection_enabled,
            'dfe_host' => $dfeHost,
            'share_host' => $shareHost,
            'jobs_share_name' => $jobsShareName,
            'asset_folder' => $assetFolder,
            'jdf_folder' => $jdfFolder,
            'jmf_port' => $jmfPort,
            'jobs_root' => $jobsRoot,
            'auto_send_to_press' => (bool) $autoSend,
            'press_device_id' => $pressDeviceId,
            'press_device_name' => $pressDeviceName,
            'press_queue' => $pressQueue,
            'press_jmf_device_id' => $pressJmfDeviceId,
            'return_jmf_url' => $this->buildReturnJmfUrl(),
        ];
    }

    /**
     * URL Production Pro can POST when a job finishes (must be reachable from the DFE LAN).
     */
    public function buildReturnJmfUrl(): string
    {
        $token = trim((string) env('HP_DFE_RETURN_TOKEN', ''));
        if ($token === '') {
            return '';
        }
        $base = rtrim((string) env('HP_DFE_RETURN_BASE_URL', env('APP_URL', '')), '/');
        if ($base === '') {
            return '';
        }

        return $base . '/api/hp-dfe/return-jmf/' . rawurlencode($token);
    }

    /**
     * @param  array{
     *   jobs_root: string,
     *   share_host: string,
     *   jobs_share_name: string,
     *   jdf_folder?: string,
     *   dfe_host?: string,
     *   asset_folder?: string,
     *   jmf_port?: int,
     *   enabled?: bool
     * }  $cfg
     * @return array{ok: bool, path: string, tried: list<string>}
     */
    private function findAccessibleJobsRoot(array $cfg): array
    {
        $candidates = [];
        $configured = trim((string) ($cfg['jobs_root'] ?? ''));
        if ($configured !== '') {
            foreach ($this->jobsRootVariants($configured) as $variant) {
                $candidates[] = $variant;
            }
        }

        $shareHost = trim((string) ($cfg['share_host'] ?? ''));
        $shareName = trim((string) ($cfg['jobs_share_name'] ?? 'Jobs')) ?: 'Jobs';
        if ($shareHost !== '') {
            $unc = '\\\\' . $shareHost . '\\' . $shareName;
            foreach ($this->jobsRootVariants($unc) as $variant) {
                $candidates[] = $variant;
            }
        }

        $tried = [];
        $seen = [];
        foreach ($candidates as $path) {
            if ($path === '' || isset($seen[$path])) {
                continue;
            }
            $seen[$path] = true;
            $tried[] = $path;
            if (@is_dir($path)) {
                return ['ok' => true, 'path' => $path, 'tried' => $tried];
            }
        }

        return [
            'ok' => false,
            'path' => $configured !== '' ? $configured : ($shareHost !== '' ? '\\\\' . $shareHost . '\\' . $shareName : ''),
            'tried' => $tried,
        ];
    }

    /** @return list<string> */
    private function jobsRootVariants(string $path): array
    {
        $normalized = $this->normalizeJobsRoot($path);
        $variants = [$normalized];

        // Drive letter: try P: and P:\
        if (preg_match('/^[A-Za-z]:$/', $normalized) === 1) {
            $variants[] = $normalized . DIRECTORY_SEPARATOR;
        } elseif (preg_match('/^[A-Za-z]:\\\\?$/', $path) === 1 || preg_match('/^[A-Za-z]:\\\\/', $normalized) === 1) {
            $variants[] = rtrim($normalized, '\\/') . DIRECTORY_SEPARATOR;
            $variants[] = rtrim($normalized, '\\/');
        }

        // Forward-slash form sometimes works for PHP on Windows.
        $variants[] = str_replace('\\', '/', $normalized);

        return array_values(array_unique($variants));
    }

    private function normalizeJobsRoot(string $path): string
    {
        $path = trim($path);
        if ($path === '') {
            return '';
        }

        // Keep UNC prefix \\server\share intact.
        if (str_starts_with($path, '\\\\') || str_starts_with($path, '//')) {
            $path = '\\\\' . ltrim(str_replace('/', '\\', $path), '\\');
            return rtrim($path, '\\');
        }

        $path = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $path);
        // Avoid turning "P:\" into empty via careless trim — keep "P:" at minimum.
        if (preg_match('/^[A-Za-z]:\\\\?$/', $path) === 1) {
            return strtoupper($path[0]) . ':';
        }

        return rtrim($path, DIRECTORY_SEPARATOR);
    }

    /**
     * @return array{ok: bool, status: int|null, message: string, body?: string}
     */
    private function probeJmf(string $dfeHost, int $port): array
    {
        $url = sprintf('http://%s:%d/dpp/jmf/dfe', $dfeHost, $port);
        $stamp = now('UTC')->format('Y-m-d\TH:i:s\Z');
        $body = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-KnownDevices" Type="KnownDevices"/>
</JMF>
XML;

        try {
            $response = Http::timeout(12)
                ->withBody($body, 'application/vnd.cip4-jmf+xml')
                ->post($url);

            $text = (string) $response->body();
            $ok = $response->successful() && Str::contains($text, 'ReturnCode="0"');
            if (! $ok) {
                $queue = $this->probeQueueStatus($url);
                if ($queue['ok']) {
                    return $queue;
                }
            }

            return [
                'ok' => $ok,
                'status' => $response->status(),
                'message' => $ok
                    ? 'DFE ردّ ReturnCode 0 على KnownDevices'
                    : 'KnownDevices لم يُرجع ReturnCode 0 — راجع JMF والمنفذ ' . $port,
                'body' => $text,
            ];
        } catch (\Throwable $e) {
            Log::warning('HP DFE JMF probe failed', ['host' => $dfeHost, 'error' => $e->getMessage()]);

            return [
                'ok' => false,
                'status' => null,
                'message' => 'تعذر الوصول لـ JMF: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * @return array{ok: bool, status: int|null, message: string, body?: string}
     */
    private function probeQueueStatus(string $jmfUrl): array
    {
        $stamp = now('UTC')->format('Y-m-d\TH:i:s\Z');
        $body = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-QueueStatus" Type="QueueStatus"/>
</JMF>
XML;

        try {
            $response = Http::timeout(12)
                ->withBody($body, 'application/vnd.cip4-jmf+xml')
                ->post($jmfUrl);
            $text = (string) $response->body();
            $ok = $response->successful() && Str::contains($text, 'ReturnCode="0"');

            return [
                'ok' => $ok,
                'status' => $response->status(),
                'message' => $ok
                    ? 'DFE ردّ ReturnCode 0 على QueueStatus'
                    : 'QueueStatus لم ينجح',
                'body' => $text,
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'status' => null,
                'message' => 'QueueStatus فشل: ' . $e->getMessage(),
            ];
        }
    }

    private function buildJdf(
        string $jobId,
        string $jobName,
        string $fileUrl,
        int $copies,
        string $faces,
        string $colors,
        string $submitMode,
        bool $autoSendToPress = true,
        string $pressDeviceId = '',
        string $pressQueue = 'Print',
        string $pressDeviceName = '',
        string $returnJmfUrl = ''
    ): string {
        $activation = $submitMode === self::MODE_HELD ? 'Held' : 'Active';
        $sides = $faces === '2' ? 'TwoSidedFlipY' : 'OneSidedFront';
        $processColorModel = $this->processColorModel($colors);
        $colorCount = $this->colorClickFactor($colors);
        $colorLabel = $this->colorsLabel($colors);
        $safeName = $this->xmlEscape($jobName . ' · ' . $colorLabel . ' · ' . ($faces === '2' ? 'وجهين' : 'وجه واحد') . ' · ×' . $copies);
        $safeUrl = $this->xmlEscape($fileUrl);
        $safeJobId = $this->xmlEscape($jobId);

        // When held at DFE only, do not auto-route to the press Print queue.
        $routeToPress = $autoSendToPress && $submitMode !== self::MODE_HELD && $pressDeviceId !== '';
        $safeDevice = $this->xmlEscape($pressDeviceId);
        $safeDeviceName = $this->xmlEscape($pressDeviceName !== '' ? $pressDeviceName : $pressDeviceId);
        // From KnownDevices DeviceCap: QueueDestination IDValue ∈ {Held, OffPress, Print}
        $queueName = $this->normalizePressQueue(
            $submitMode === self::MODE_HELD ? 'Held' : ($pressQueue !== '' ? $pressQueue : 'Print')
        );
        $safeQueue = $this->xmlEscape($queueName);
        $safeReturn = $returnJmfUrl !== '' ? $this->xmlEscape($returnJmfUrl) : '';

        $devicePool = '';
        $deviceLink = '';
        $destinationComments = '';
        if ($routeToPress) {
            // KnownDevices: Device/@DeviceID = HPI7800 (not controller IP).
            // QueueDestination=Print sends to that press Print queue after RIP.
            $devicePool = <<<XML

    <Device Class="Implementation" DeviceID="{$safeDevice}" DeviceType="HP Indigo Press" ID="DEV001" Status="Available" DescriptiveName="{$safeDeviceName}">
      <GeneralID DataType="NMTOKEN" IDUsage="QueueDestination" IDValue="{$safeQueue}"/>
    </Device>
XML;
            $deviceLink = <<<XML

    <DeviceLink Usage="Input" rRef="DEV001"/>
XML;
            $destinationComments = <<<XML

  <Comment Name="DestinationDevice">{$safeDevice}</Comment>
  <Comment Name="NetworkLocation">{$safeDeviceName}</Comment>
  <Comment Name="QueueDestination">{$safeQueue}</Comment>
XML;
        }

        // UsageCounter must be present in the ticket so AuditPool records ActualAmount (clicks).
        $usageCounterPool = <<<XML

    <UsageCounter Class="Parameter" CounterID="Impressions" CounterTypes="Impressions" ID="UC001" Status="Available"/>
XML;
        $usageCounterLink = <<<XML

    <UsageCounterLink rRef="UC001" Usage="Input"/>
XML;

        $nodeInfoPool = '';
        $nodeInfoLink = '';
        if ($safeReturn !== '') {
            $nodeInfoPool = <<<XML

    <NodeInfo Class="Parameter" ID="NI001" Status="Available" JobPriority="50" TargetRoute="{$safeReturn}">
      <GeneralID DataType="URL" IDUsage="ReturnJMF" IDValue="{$safeReturn}"/>
      <GeneralID DataType="URL" IDUsage="ReturnURL" IDValue="{$safeReturn}"/>
    </NodeInfo>
XML;
            $nodeInfoLink = <<<XML

    <NodeInfoLink Usage="Input" rRef="NI001"/>
XML;
            $destinationComments .= <<<XML

  <Comment Name="ReturnJMF">{$safeReturn}</Comment>
XML;
        }

        $safeColors = $this->xmlEscape($colors);
        $safeSides = $this->xmlEscape($sides);
        $facesLabel = $faces === '2' ? '2' : '1';
        // Specs the operator selected in CRM — applied as DFE/press ticket defaults.
        // Colors → ProcessColorModel; Faces → Sides (DigitalPrintingParams + LayoutPreparationParams).
        $specsComments = <<<XML

  <Comment Name="DorraCRM">colors={$safeColors}; color_count={$colorCount}; faces={$facesLabel}; sides={$safeSides}; copies={$copies}; mode={$submitMode}; auto_press={$routeToPress}</Comment>
  <Comment Name="PrintColors">{$safeColors}</Comment>
  <Comment Name="ColorCount">{$colorCount}</Comment>
  <Comment Name="Faces">{$facesLabel}</Comment>
  <Comment Name="Sides">{$safeSides}</Comment>
  <Comment Name="Copies">{$copies}</Comment>
XML;

        return <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JDF xmlns="http://www.CIP4.org/JDFSchema_1_1" Activation="{$activation}" DescriptiveName="{$safeName}" ID="{$safeJobId}" JobID="{$safeJobId}" JobPartID="{$safeJobId}" Status="Ready" Type="Combined" Types="DigitalPrinting" Version="1.3">
{$specsComments}{$destinationComments}
  <ResourcePool>
    <RunList Class="Parameter" ID="RL001" Status="Available" DocCopies="{$copies}" PageCopies="1">
      <LayoutElement>
        <FileSpec MimeType="application/pdf" URL="{$safeUrl}"/>
      </LayoutElement>
    </RunList>
    <Component Class="Quantity" ComponentType="FinalProduct" ID="CO001" Status="Unavailable"/>
    <LayoutPreparationParams Class="Parameter" ID="LPP001" Status="Available" Sides="{$safeSides}"/>
    <DigitalPrintingParams Class="Parameter" ID="DPP001" Status="Available" Sides="{$safeSides}">
      <GeneralID DataType="integer" IDUsage="DorraFaces" IDValue="{$facesLabel}"/>
      <GeneralID DataType="NMTOKEN" IDUsage="DorraSides" IDValue="{$safeSides}"/>
    </DigitalPrintingParams>
    <ColorantControl Class="Parameter" ID="CC001" Status="Available" ProcessColorModel="{$processColorModel}">
      <GeneralID DataType="integer" IDUsage="DorraColorCount" IDValue="{$colorCount}"/>
      <GeneralID DataType="string" IDUsage="DorraColorCode" IDValue="{$safeColors}"/>
    </ColorantControl>{$usageCounterPool}{$devicePool}{$nodeInfoPool}
  </ResourcePool>
  <ResourceLinkPool>
    <RunListLink Usage="Input" rRef="RL001"/>
    <LayoutPreparationParamsLink Usage="Input" rRef="LPP001"/>
    <DigitalPrintingParamsLink Usage="Input" rRef="DPP001"/>
    <ColorantControlLink Usage="Input" rRef="CC001"/>{$usageCounterLink}{$deviceLink}{$nodeInfoLink}
    <ComponentLink Amount="{$copies}" Usage="Output" rRef="CO001"/>
  </ResourceLinkPool>
</JDF>
XML;
    }

    /**
     * Clicks estimate factor from CRM color selection:
     * black/inkjet/1 → 1, "2"→2 … "7"→7
     */
    public function colorClickFactor(string $colors): int
    {
        $c = strtolower(trim($colors));
        if ($c === '' || $c === 'black' || $c === 'اسود' || $c === 'أسود' || $c === 'inkjet' || $c === 'انك جيت') {
            return 1;
        }
        if (ctype_digit($c)) {
            return max(1, min(7, (int) $c));
        }

        return 1;
    }

    /** Estimated Indigo clicks = colorCount × pages × quantity */
    public function estimateImpressions(string $colors, int $pages, int $copies): int
    {
        return $this->colorClickFactor($colors) * max(0, $pages) * max(1, $copies);
    }

    /**
     * Map CRM color choice onto Production Pro ColorantControl/@ProcessColorModel
     * (values from KnownDevices AllowedValueList).
     */
    private function processColorModel(string $colors): string
    {
        $c = strtolower(trim($colors));
        if ($this->isMonochrome($colors) || $c === '1') {
            return 'DeviceGray';
        }

        return match ($c) {
            '2' => 'DeviceCMY',
            '3' => 'DeviceCMY',
            '4' => 'DeviceCMYK',
            '5' => 'DeviceCMYK_k',
            '6' => 'DeviceCMYK_cm',
            '7' => 'DeviceCMYK_cmk',
            'inkjet' => 'DeviceCMYK',
            default => 'DeviceCMYK',
        };
    }

    private function buildFileUrl(string $shareHost, string $jobsShareName, string $assetFolder, string $remoteName): string
    {
        // Same shape as Dorra Send-FirstJob.ps1: file://HOST/Jobs/Folder/file.pdf
        $host = $shareHost !== '' ? $shareHost : 'localhost';

        return sprintf(
            'file://%s/%s/%s/%s',
            $host,
            str_replace('\\', '/', $jobsShareName),
            str_replace('\\', '/', $assetFolder),
            str_replace('\\', '/', $remoteName)
        );
    }

    private function isMonochrome(string $colors): bool
    {
        $c = strtolower(trim($colors));

        return $c === 'black' || $c === 'اسود' || $c === 'أسود';
    }

    private function colorsLabel(string $colors): string
    {
        $map = [
            '1' => 'لون واحد',
            '2' => '2 لون',
            '3' => '3 لون',
            '4' => '4 لون',
            '5' => '5 لون',
            '6' => '6 لون',
            '7' => '7 لون',
            'black' => 'اسود',
            'inkjet' => 'انك جيت',
        ];

        return $map[$colors] ?? $colors;
    }

    private function sanitizeJobName(string $name): string
    {
        $name = trim(preg_replace('/\s+/u', ' ', $name) ?? $name);
        $name = Str::limit($name, 80, '');

        return $name !== '' ? $name : 'Dorra-Job';
    }

    private function safeRemotePdfName(?string $originalFilename, string $jobId): string
    {
        $base = $originalFilename
            ? pathinfo($originalFilename, PATHINFO_FILENAME)
            : $jobId;
        $base = preg_replace('/[^A-Za-z0-9._-]+/', '_', (string) $base) ?: $jobId;
        $base = Str::limit($base, 60, '');

        return $base . '-' . substr($jobId, -8) . '.pdf';
    }

    /**
     * Map UI / env labels onto AllowedValueList from KnownDevices:
     * QueueDestination ∈ {Held, OffPress, Print}
     */
    private function normalizePressQueue(string $queue): string
    {
        $q = strtolower(trim($queue));
        if ($q === '' || str_contains($q, 'print')) {
            return 'Print';
        }
        if (str_contains($q, 'off')) {
            return 'OffPress';
        }
        if (str_contains($q, 'held') || str_contains($q, 'hold') || str_contains($q, 'load')) {
            return 'Held';
        }

        return 'Print';
    }

    private function xmlEscape(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private function joinPath(string $base, string $child): string
    {
        return rtrim($base, "\\/") . DIRECTORY_SEPARATOR . ltrim($child, "\\/");
    }
}
