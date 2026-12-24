<?php

namespace App\Services;

class LocalPrintAgentRefresher
{
    /**
     * Replace the cashier agent on this PC when Laravel is serving a newer script.
     * The work-order screen copies files only when the browser and Laravel share this machine.
     *
     * @return array{updated: bool, running: bool, message: string}
     */
    public function refreshIfStale(): array
    {
        if (PHP_OS_FAMILY !== 'Windows') {
            return ['updated' => false, 'running' => false, 'message' => 'وكيل الطباعة يعمل على ويندوز فقط'];
        }

        $source = resource_path('cashier-print/agent.ps1');
        $localAppData = getenv('LOCALAPPDATA') ?: '';
        if ($localAppData === '' || ! is_file($source)) {
            return ['updated' => false, 'running' => false, 'message' => 'ملف وكيل الطباعة غير موجود'];
        }

        $dir = $localAppData.DIRECTORY_SEPARATOR.'DorraCashierPrint';
        $dest = $dir.DIRECTORY_SEPARATOR.'agent.ps1';
        $config = $dir.DIRECTORY_SEPARATOR.'config.json';
        if (! is_file($config)) {
            return ['updated' => false, 'running' => false, 'message' => 'وكيل الطباعة غير مثبت على هذا الجهاز'];
        }

        $sourceScript = (string) file_get_contents($source);
        if (! str_starts_with($sourceScript, "\xEF\xBB\xBF")) {
            $sourceScript = "\xEF\xBB\xBF".$sourceScript;
        }
        $sourceHash = hash('sha256', $sourceScript);
        $destHash = is_file($dest) ? hash_file('sha256', $dest) : null;
        if ($sourceHash && $destHash && hash_equals($sourceHash, $destHash) && $this->agentHealthy()) {
            return ['updated' => false, 'running' => true, 'message' => 'وكيل الطباعة محدّث'];
        }

        if (! is_dir($dir) && ! @mkdir($dir, 0775, true) && ! is_dir($dir)) {
            return ['updated' => false, 'running' => false, 'message' => 'تعذر تجهيز مجلد وكيل الطباعة'];
        }

        $script = (string) file_get_contents($source);
        if (! str_starts_with($script, "\xEF\xBB\xBF")) {
            $script = "\xEF\xBB\xBF".$script;
        }
        if (@file_put_contents($dest, $script) === false) {
            return ['updated' => false, 'running' => $this->agentHealthy(), 'message' => 'تعذر تحديث ملف وكيل الطباعة'];
        }

        $this->stopAgent($dir);
        $this->startAgent($dest);

        $running = false;
        for ($i = 0; $i < 20; $i++) {
            usleep(250000);
            if ($this->agentHealthy()) {
                $running = true;
                break;
            }
        }

        return [
            'updated' => true,
            'running' => $running,
            'message' => $running ? 'تم تحديث وكيل الطباعة' : 'تم نسخ وكيل الطباعة وتعذر التأكد من تشغيله',
        ];
    }

    private function agentHealthy(): bool
    {
        try {
            $context = stream_context_create(['http' => ['timeout' => 1, 'ignore_errors' => true]]);
            $raw = @file_get_contents('http://127.0.0.1:17891/health', false, $context);
            if (! is_string($raw) || $raw === '') {
                return false;
            }
            $json = json_decode($raw, true);

            return is_array($json) && ! empty($json['file_pick']) && (int) ($json['agent_rev'] ?? 0) >= 2;
        } catch (\Throwable) {
            return false;
        }
    }

    private function stopAgent(string $dir): void
    {
        $pidFile = $dir.DIRECTORY_SEPARATOR.'agent.pid';
        $pid = is_file($pidFile) ? (int) trim((string) file_get_contents($pidFile)) : 0;
        if ($pid > 0) {
            exec('taskkill /PID '.$pid.' /F /T 2>NUL');
        }
        usleep(400000);
    }

    private function startAgent(string $script): void
    {
        $command = 'start /B "" powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File '.escapeshellarg($script);
        pclose(popen($command, 'r'));
    }
}
