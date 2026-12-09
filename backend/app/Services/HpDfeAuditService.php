<?php

namespace App\Services;

use App\Models\Machine;
use App\Models\MachinePrintJob;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Parse Production Pro / Indigo AuditPool (clicks/impressions) and reconcile pending jobs.
 */
final class HpDfeAuditService
{
    /**
     * @return array{
     *   job_id: string|null,
     *   impressions: int|null,
     *   sheets: int|null,
     *   ink_impressions: array<string,int>,
     *   status: string|null,
     *   printed_at: string|null,
     *   completed_at: string|null
     * }
     */
    public function parseAuditXml(string $xml): array
    {
        $jobId = null;
        if (preg_match('/\bJobID="([^"]+)"/i', $xml, $m)) {
            $jobId = $m[1];
        } elseif (preg_match('/\bJobPartID="([^"]+)"/i', $xml, $m)) {
            $jobId = $m[1];
        }

        $ink = [];
        $impressionTotal = null;
        $sheets = null;

        // UsageCounter / UsageCounterLink ActualAmount (Impressions / clicks)
        if (preg_match_all(
            '/<UsageCounter\b([^>]*)>|<UsageCounterLink\b([^>]*)\/?>/i',
            $xml,
            $blocks,
            PREG_SET_ORDER
        )) {
            foreach ($blocks as $block) {
                $attrs = ($block[1] ?? '') . ' ' . ($block[2] ?? '');
                $amount = $this->attrFloat($attrs, 'ActualAmount') ?? $this->attrFloat($attrs, 'Amount');
                if ($amount === null) {
                    continue;
                }
                $types = strtolower((string) ($this->attrString($attrs, 'CounterTypes') ?? ''));
                $counterId = (string) ($this->attrString($attrs, 'CounterID')
                    ?? $this->attrString($attrs, 'rRef')
                    ?? 'impressions');
                if ($types === '' || str_contains($types, 'impression') || str_contains($types, 'click')) {
                    $impressionTotal = ($impressionTotal ?? 0) + (int) round($amount);
                    $ink[$counterId] = (int) round($amount);
                }
                if (str_contains($types, 'sheet')) {
                    $sheets = ($sheets ?? 0) + (int) round($amount);
                }
            }
        }

        // ResourceAudit UsageCounterLink without wrapping UsageCounter
        if ($impressionTotal === null && preg_match_all(
            '/UsageCounterLink[^>]*ActualAmount="([0-9.]+)"/i',
            $xml,
            $am
        )) {
            $sum = 0;
            foreach ($am[1] as $v) {
                $sum += (int) round((float) $v);
            }
            if ($sum > 0) {
                $impressionTotal = $sum;
            }
        }

        // HP GeneralID aliases
        if ($impressionTotal === null && preg_match(
            '/IDUsage="(?:NumberOfImpressions|Impressions|HpImpressions|Clicks)"[^>]*IDValue="([0-9.]+)"|IDValue="([0-9.]+)"[^>]*IDUsage="(?:NumberOfImpressions|Impressions|HpImpressions|Clicks)"/i',
            $xml,
            $g
        )) {
            $impressionTotal = (int) round((float) ($g[1] !== '' ? $g[1] : $g[2]));
        }

        // ProductionCounter in Status / DeviceInfo responses
        if ($impressionTotal === null && preg_match(
            '/\bProductionCounter="([0-9.]+)"/i',
            $xml,
            $pc
        )) {
            // Device total counter — only use when JobID matched a single completed entry context
            if (str_contains($xml, 'QueueEntry') || str_contains($xml, 'ResourceAudit')) {
                $impressionTotal = (int) round((float) $pc[1]);
            }
        }

        // ComponentLink ActualAmount as sheets fallback
        if ($sheets === null && preg_match_all(
            '/ComponentLink[^>]*ActualAmount="([0-9.]+)"/i',
            $xml,
            $cl
        )) {
            $sheets = (int) round((float) max($cl[1]));
        }

        $status = null;
        if (preg_match('/\bStatus="(Completed|Aborted|Failed|InProgress|Waiting|Running|Suspended)"/i', $xml, $st)) {
            $status = strtolower($st[1]);
            if ($status === 'inprogress' || $status === 'running') {
                $status = MachinePrintJob::STATUS_PRINTING;
            } elseif ($status === 'waiting') {
                $status = MachinePrintJob::STATUS_SUBMITTED;
            } elseif ($status === 'completed') {
                $status = MachinePrintJob::STATUS_COMPLETED;
            } elseif ($status === 'aborted') {
                $status = MachinePrintJob::STATUS_ABORTED;
            } elseif ($status === 'failed') {
                $status = MachinePrintJob::STATUS_FAILED;
            }
        }
        if ($status === null && str_contains($xml, 'ResourceAudit') && $impressionTotal !== null) {
            $status = MachinePrintJob::STATUS_COMPLETED;
        }

        $completedAt = null;
        if (preg_match('/<(?:PhaseTime|ResourceAudit|ProcessRun)\b[^>]*End="([^"]+)"/i', $xml, $e)) {
            $completedAt = $e[1];
        } elseif (preg_match('/<(?:PhaseTime|ResourceAudit)\b[^>]*TimeStamp="([^"]+)"/i', $xml, $e)) {
            $completedAt = $e[1];
        }

        $printedAt = null;
        if (preg_match('/<(?:PhaseTime)\b[^>]*Status="InProgress"[^>]*Start="([^"]+)"/i', $xml, $p)) {
            $printedAt = $p[1];
        } elseif (preg_match('/<(?:PhaseTime)\b[^>]*Start="([^"]+)"/i', $xml, $p)) {
            $printedAt = $p[1];
        }

        return [
            'job_id' => $jobId,
            'impressions' => $impressionTotal,
            'sheets' => $sheets,
            'ink_impressions' => $ink,
            'status' => $status,
            'printed_at' => $printedAt,
            'completed_at' => $completedAt,
        ];
    }

    /**
     * Apply parsed audit data onto a MachinePrintJob (matched by JobID).
     */
    public function applyParsedToJob(?MachinePrintJob $job, array $parsed, string $rawXml = ''): ?MachinePrintJob
    {
        if ($job === null && ! empty($parsed['job_id'])) {
            $job = MachinePrintJob::query()
                ->where('dfe_job_id', $parsed['job_id'])
                ->first();
        }
        if ($job === null) {
            return null;
        }

        if ($rawXml !== '') {
            $job->audit_xml = Str::limit($rawXml, 65000, '');
        }

        if ($parsed['impressions'] !== null) {
            $job->impressions = (int) $parsed['impressions'];
        }
        if ($parsed['sheets'] !== null) {
            $job->sheets = (int) $parsed['sheets'];
        }
        if (! empty($parsed['ink_impressions'])) {
            $job->ink_impressions = $parsed['ink_impressions'];
        }
        if (! empty($parsed['status'])) {
            $job->status = $parsed['status'];
        } elseif ($parsed['impressions'] !== null) {
            $job->status = MachinePrintJob::STATUS_COMPLETED;
        }
        if (! empty($parsed['printed_at'])) {
            try {
                $job->printed_at = \Carbon\Carbon::parse($parsed['printed_at']);
            } catch (\Throwable) {
            }
        }
        if (! empty($parsed['completed_at']) || $job->status === MachinePrintJob::STATUS_COMPLETED) {
            try {
                $job->completed_at = ! empty($parsed['completed_at'])
                    ? \Carbon\Carbon::parse($parsed['completed_at'])
                    : now();
            } catch (\Throwable) {
                $job->completed_at = now();
            }
        }

        $job->save();

        Log::info('HP DFE audit applied', [
            'print_job_id' => $job->id,
            'dfe_job_id' => $job->dfe_job_id,
            'impressions' => $job->impressions,
            'status' => $job->status,
        ]);

        return $job;
    }

    /**
     * Handle inbound ReturnJMF / returned JDF body from Production Pro.
     */
    public function handleReturnPayload(string $body): ?MachinePrintJob
    {
        $parsed = $this->parseAuditXml($body);
        $job = $this->applyParsedToJob(null, $parsed, $body);

        // ReturnQueueEntryParams URL → fetch returned JDF if no impressions yet
        if (($job === null || $job->impressions === null)
            && preg_match('/ReturnQueueEntryParams[^>]*URL="([^"]+)"/i', $body, $u)
        ) {
            $url = html_entity_decode($u[1], ENT_QUOTES | ENT_XML1);
            $fetched = $this->fetchUrlBody($url);
            if ($fetched !== null) {
                $parsed2 = $this->parseAuditXml($fetched);
                if ($job === null && ! empty($parsed2['job_id'])) {
                    $job = MachinePrintJob::query()->where('dfe_job_id', $parsed2['job_id'])->first();
                }
                $job = $this->applyParsedToJob($job, $parsed2, $fetched) ?? $job;
            }
        }

        return $job;
    }

    /**
     * Poll DFE/press JMF for open print jobs and update impressions when available.
     *
     * @return array{checked: int, updated: int}
     */
    public function syncOpenJobs(int $limit = 40): array
    {
        $jobs = MachinePrintJob::query()
            ->with('machine')
            ->whereIn('status', [
                MachinePrintJob::STATUS_SUBMITTED,
                MachinePrintJob::STATUS_RIPPING,
                MachinePrintJob::STATUS_PRINTING,
            ])
            ->where('created_at', '>=', now()->subDays(14))
            ->orderBy('id')
            ->limit($limit)
            ->get();

        $updated = 0;
        foreach ($jobs as $job) {
            $machine = $job->machine;
            if (! $machine instanceof Machine || ! $machine->print_connection_enabled) {
                continue;
            }
            $host = trim((string) ($machine->dfe_host ?: env('HP_DFE_HOST', '')));
            $port = (int) ($machine->jmf_port ?: env('HP_DFE_JMF_PORT', 8080));
            if ($host === '') {
                continue;
            }
            $pressId = trim((string) (
                $machine->press_device_id
                ?: env('HP_DFE_PRESS_JMF_DEVICE_ID', 'HPI7800')
            )) ?: 'HPI7800';
            if (filter_var($pressId, FILTER_VALIDATE_IP) || ! preg_match('/^HPI\d+/i', $pressId)) {
                $pressId = trim((string) env('HP_DFE_PRESS_JMF_DEVICE_ID', 'HPI7800')) ?: 'HPI7800';
            }

            $bodies = [];
            foreach ([
                sprintf('http://%s:%d/dpp/jmf/dfe', $host, $port),
                sprintf('http://%s:%d/prodflow/jmf/%s', $host, $port, rawurlencode($pressId)),
            ] as $url) {
                $statusXml = $this->queryJobStatus($url, $job->dfe_job_id);
                if ($statusXml !== null) {
                    $bodies[] = $statusXml;
                }
                $queueXml = $this->queryQueueStatus($url);
                if ($queueXml !== null) {
                    $bodies[] = $queueXml;
                }
            }

            foreach ($bodies as $xml) {
                // Prefer snippets that mention this JobID
                if (! str_contains($xml, $job->dfe_job_id) && count($bodies) > 1) {
                    continue;
                }
                $parsed = $this->parseAuditXml($xml);
                if (($parsed['job_id'] === null || $parsed['job_id'] === $job->dfe_job_id)
                    && ($parsed['impressions'] !== null || in_array($parsed['status'], [
                        MachinePrintJob::STATUS_COMPLETED,
                        MachinePrintJob::STATUS_ABORTED,
                        MachinePrintJob::STATUS_FAILED,
                        MachinePrintJob::STATUS_PRINTING,
                        MachinePrintJob::STATUS_RIPPING,
                    ], true))
                ) {
                    if ($parsed['job_id'] === null) {
                        $parsed['job_id'] = $job->dfe_job_id;
                    }
                    $before = $job->impressions;
                    $beforeStatus = $job->status;
                    $this->applyParsedToJob($job->fresh(), $parsed, $xml);
                    $job->refresh();
                    if ($job->impressions !== $before || $job->status !== $beforeStatus) {
                        $updated++;
                        break;
                    }
                }
            }
        }

        return ['checked' => $jobs->count(), 'updated' => $updated];
    }

    private function queryJobStatus(string $jmfUrl, string $jobId): ?string
    {
        $stamp = now('UTC')->format('Y-m-d\TH:i:s\Z');
        $safeJob = htmlspecialchars($jobId, ENT_QUOTES | ENT_XML1, 'UTF-8');
        $body = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-Status" Type="Status">
    <StatusQuParams JobDetails="Full" JobID="{$safeJob}"/>
  </Query>
</JMF>
XML;

        return $this->postJmf($jmfUrl, $body);
    }

    private function queryQueueStatus(string $jmfUrl): ?string
    {
        $stamp = now('UTC')->format('Y-m-d\TH:i:s\Z');
        $body = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-QueueStatus" Type="QueueStatus"/>
</JMF>
XML;

        return $this->postJmf($jmfUrl, $body);
    }

    private function postJmf(string $url, string $body): ?string
    {
        try {
            $response = Http::timeout(12)
                ->withBody($body, 'application/vnd.cip4-jmf+xml')
                ->post($url);
            if (! $response->successful()) {
                return null;
            }

            return (string) $response->body();
        } catch (\Throwable $e) {
            Log::debug('HP DFE audit JMF query failed', ['url' => $url, 'error' => $e->getMessage()]);

            return null;
        }
    }

    private function fetchUrlBody(string $url): ?string
    {
        try {
            if (str_starts_with(strtolower($url), 'file:')) {
                $path = preg_replace('#^file:/+#i', '', $url) ?? '';
                $path = str_replace('/', DIRECTORY_SEPARATOR, $path);
                if (is_file($path)) {
                    return (string) file_get_contents($path);
                }
                // UNC style file://host/share/...
                $unc = preg_replace('#^file://#i', '\\\\', $url) ?? '';
                $unc = str_replace('/', '\\', $unc);
                if (is_file($unc)) {
                    return (string) file_get_contents($unc);
                }

                return null;
            }
            $response = Http::timeout(15)->get($url);
            if ($response->successful()) {
                return (string) $response->body();
            }
        } catch (\Throwable $e) {
            Log::debug('HP DFE return URL fetch failed', ['url' => $url, 'error' => $e->getMessage()]);
        }

        return null;
    }

    private function attrFloat(string $attrs, string $name): ?float
    {
        if (preg_match('/\b' . preg_quote($name, '/') . '="([0-9.]+)"/i', $attrs, $m)) {
            return (float) $m[1];
        }

        return null;
    }

    private function attrString(string $attrs, string $name): ?string
    {
        if (preg_match('/\b' . preg_quote($name, '/') . '="([^"]*)"/i', $attrs, $m)) {
            return $m[1];
        }

        return null;
    }
}
