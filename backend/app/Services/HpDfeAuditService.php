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
    public function parseAuditXml(string $xml, ?string $preferJobId = null): array
    {
        // Prefer a QueueEntry / JobPhase block that matches our JobID when present.
        if ($preferJobId !== null && $preferJobId !== '') {
            $snippet = $this->extractJobSnippet($xml, $preferJobId);
            if ($snippet !== null) {
                $parsed = $this->parseAuditXmlFragment($snippet, $preferJobId);
                if ($parsed['impressions'] !== null || $parsed['status'] !== null) {
                    return $parsed;
                }
            }
        }

        return $this->parseAuditXmlFragment($xml, $preferJobId);
    }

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
    private function parseAuditXmlFragment(string $xml, ?string $preferJobId = null): array
    {
        $jobId = $preferJobId;
        if ($jobId === null || $jobId === '') {
            if (preg_match('/\bJobID="([^"]+)"/i', $xml, $m)) {
                $jobId = $m[1];
            } elseif (preg_match('/\bJobPartID="([^"]+)"/i', $xml, $m)) {
                $jobId = $m[1];
            }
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
                $attrs = ($block[1] ?? '').' '.($block[2] ?? '');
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

        // Common HP / CIP4 amount attributes on a job-scoped fragment
        if ($impressionTotal === null) {
            foreach ([
                'NumberOfImpressions',
                'Impressions',
                'TotalAmount',
                'Amount',
                'hpImpressions',
                'ClickCount',
            ] as $attr) {
                if (preg_match('/\b'.$attr.'="([0-9.]+)"/i', $xml, $m)) {
                    $val = (int) round((float) $m[1]);
                    if ($val > 0) {
                        $impressionTotal = $val;
                        break;
                    }
                }
            }
        }

        if ($impressionTotal === null && preg_match(
            '/IDUsage="(?:NumberOfImpressions|Impressions|HpImpressions|Clicks)"[^>]*IDValue="([0-9.]+)"|IDValue="([0-9.]+)"[^>]*IDUsage="(?:NumberOfImpressions|Impressions|HpImpressions|Clicks)"/i',
            $xml,
            $g
        )) {
            $impressionTotal = (int) round((float) (($g[1] ?? '') !== '' ? $g[1] : ($g[2] ?? '0')));
        }

        if ($sheets === null && preg_match_all(
            '/ComponentLink[^>]*ActualAmount="([0-9.]+)"/i',
            $xml,
            $cl
        )) {
            $sheets = (int) round((float) max($cl[1]));
        }

        $status = null;
        if (preg_match('/\bStatus="(Completed|Aborted|Failed|InProgress|Waiting|Running|Suspended|Held)"/i', $xml, $st)) {
            $status = strtolower($st[1]);
            $status = match ($status) {
                'inprogress', 'running' => MachinePrintJob::STATUS_PRINTING,
                'waiting', 'held' => MachinePrintJob::STATUS_SUBMITTED,
                'completed' => MachinePrintJob::STATUS_COMPLETED,
                'aborted' => MachinePrintJob::STATUS_ABORTED,
                'failed' => MachinePrintJob::STATUS_FAILED,
                default => $status,
            };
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
        if (preg_match('/<(?:PhaseTime)\b[^>]*Start="([^"]+)"/i', $xml, $p)) {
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

    private function extractJobSnippet(string $xml, string $jobId): ?string
    {
        $safe = preg_quote($jobId, '/');
        // Self-closing or paired QueueEntry / JobPhase / QueueEntryDef
        if (preg_match(
            '/<(QueueEntry|JobPhase|QueueEntryDef)\b[^>]*JobID="'.$safe.'"[^>]*\/>/i',
            $xml,
            $m
        )) {
            return $m[0];
        }
        if (preg_match(
            '/<(QueueEntry|JobPhase)\b[^>]*JobID="'.$safe.'"[^>]*>(.*?)<\/\1>/is',
            $xml,
            $m
        )) {
            return $m[0];
        }
        // Broader window around JobID occurrence
        $pos = stripos($xml, 'JobID="'.$jobId.'"');
        if ($pos === false) {
            $pos = stripos($xml, $jobId);
        }
        if ($pos === false) {
            return null;
        }

        return substr($xml, max(0, $pos - 500), 4000);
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
            // Soft match: DFE sometimes prefixes/suffixes our id
            if ($job === null && is_string($parsed['job_id'])) {
                $job = MachinePrintJob::query()
                    ->where('dfe_job_id', 'like', '%'.$parsed['job_id'].'%')
                    ->orWhereRaw('? like concat("%", dfe_job_id, "%")', [$parsed['job_id']])
                    ->orderByDesc('id')
                    ->first();
            }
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
                    : ($job->completed_at ?? now());
            } catch (\Throwable) {
                $job->completed_at = $job->completed_at ?? now();
            }
        }

        // Prefer meter delta (after − before) as consumed clicks when available.
        $delta = $job->meterDelta();
        if ($delta !== null && $delta > 0) {
            $job->impressions = $delta;
        }

        // If print finished but AuditPool had no clicks, fall back to estimated.
        if (
            $job->impressions === null
            && $job->estimated_impressions !== null
            && in_array($job->status, [
                MachinePrintJob::STATUS_COMPLETED,
                MachinePrintJob::STATUS_ABORTED,
            ], true)
        ) {
            $job->impressions = (int) $job->estimated_impressions;
        }

        $job->save();

        Log::info('HP DFE audit applied', [
            'print_job_id' => $job->id,
            'dfe_job_id' => $job->dfe_job_id,
            'impressions' => $job->impressions,
            'counter_before' => $job->machine_counter_before,
            'counter_after' => $job->machine_counter_after,
            'status' => $job->status,
        ]);

        return $job;
    }

    /**
     * Read Indigo / Production Pro ProductionCounter (lifetime meter on the press).
     */
    public function readPressProductionCounter(Machine $machine): ?int
    {
        $host = trim((string) ($machine->dfe_host ?: env('HP_DFE_HOST', '')));
        $port = (int) ($machine->jmf_port ?: env('HP_DFE_JMF_PORT', 8080));
        if ($host === '' || $port < 1) {
            return null;
        }

        $pressId = trim((string) (
            $machine->press_device_id
            ?: env('HP_DFE_PRESS_JMF_DEVICE_ID', 'HPI7800')
        )) ?: 'HPI7800';
        if (filter_var($pressId, FILTER_VALIDATE_IP) || ! preg_match('/^HPI\d+/i', $pressId)) {
            $pressId = trim((string) env('HP_DFE_PRESS_JMF_DEVICE_ID', 'HPI7800')) ?: 'HPI7800';
        }

        $stamp = now('UTC')->format('Y-m-d\TH:i:s\Z');
        $pressIdXml = htmlspecialchars($pressId, ENT_XML1 | ENT_QUOTES, 'UTF-8');
        // Ask specifically for the press device first — printer UI meter lives there,
        // not on the DFE / queue controllers which often report a higher counter.
        $queries = [
            <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-Status" Type="Status">
    <DeviceFilter DeviceIDs="{$pressIdXml}"/>
  </Query>
</JMF>
XML,
            <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-Status" Type="Status"/>
</JMF>
XML,
            <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<JMF xmlns="http://www.CIP4.org/JDFSchema_1_1" SenderID="DorraCRM" TimeStamp="{$stamp}" Version="1.4">
  <Query ID="q-KnownDevices" Type="KnownDevices"/>
</JMF>
XML,
        ];

        // Prefer press controller URL first; DFE URL is last resort (often wrong meter).
        foreach ([
            sprintf('http://%s:%d/prodflow/jmf/%s', $host, $port, rawurlencode($pressId)),
            sprintf('http://%s:%d/dpp/jmf/dfe', $host, $port),
        ] as $url) {
            foreach ($queries as $body) {
                $xml = $this->postJmf($url, $body);
                if ($xml === null) {
                    continue;
                }
                $counter = $this->extractProductionCounter($xml, $pressId);
                if ($counter !== null) {
                    return $counter;
                }
            }
        }

        return null;
    }

    public function captureCounterAfter(MachinePrintJob $job): MachinePrintJob
    {
        $machine = $job->machine ?? Machine::query()->find($job->machine_id);
        if (! $machine instanceof Machine) {
            return $job;
        }
        $after = $this->readPressProductionCounter($machine);
        if ($after === null) {
            return $job;
        }
        $job->machine_counter_after = $after;
        $delta = $job->meterDelta();
        if ($delta !== null && $delta > 0) {
            $job->impressions = $delta;
            if (in_array($job->status, [
                MachinePrintJob::STATUS_SUBMITTED,
                MachinePrintJob::STATUS_RIPPING,
                MachinePrintJob::STATUS_PRINTING,
            ], true)) {
                $job->status = MachinePrintJob::STATUS_COMPLETED;
            }
            $job->completed_at = $job->completed_at ?? now();
        }
        $job->save();

        return $job;
    }

    /**
     * Pick the meter that matches the Indigo press UI "Impressions".
     *
     * On HP Indigo, DeviceInfo.ProductionCounter is an internal/engine counter
     * (~170M here) while the on-press screen shows GeneralID
     * hpCustomerImpressionCounter (~155.8M). Prefer the customer counter.
     */
    private function extractProductionCounter(string $xml, ?string $preferDeviceId = null): ?int
    {
        $preferDeviceId = $preferDeviceId !== null ? trim($preferDeviceId) : '';

        // 1) Customer / UI impression meter (scientific notation e.g. 1.55824773E8).
        $customer = $this->extractGeneralIdCounter($xml, [
            'hpCustomerImpressionCounter',
            'HpCustomerImpressionCounter',
            'CustomerImpressionCounter',
            'TotalImpressions',
        ]);
        if ($customer !== null) {
            Log::info('HP DFE meter using hpCustomerImpressionCounter (matches press UI)', [
                'value' => $customer,
                'prefer_device' => $preferDeviceId,
            ]);

            return $customer;
        }

        /** @var array<int, array{device: string, value: int}> $byDevice */
        $byDevice = [];

        // 2) Fallback: DeviceInfo ProductionCounter scoped to press DeviceID.
        if (preg_match_all('/<(?:DeviceInfo|Device)\b([^>]*)>/i', $xml, $blocks, PREG_SET_ORDER)) {
            foreach ($blocks as $block) {
                $attrs = $block[1];
                if (! preg_match('/\bProductionCounter="([0-9.Ee+-]+)"/i', $attrs, $pc)) {
                    continue;
                }
                $device = '';
                if (preg_match('/\bDeviceID="([^"]*)"/i', $attrs, $d)) {
                    $device = trim($d[1]);
                }
                $byDevice[] = [
                    'device' => $device,
                    'value' => (int) round((float) $pc[1]),
                ];
            }
        }

        if ($byDevice === [] && preg_match_all('/\bProductionCounter="([0-9.Ee+-]+)"/i', $xml, $m)) {
            foreach ($m[1] as $v) {
                $byDevice[] = ['device' => '', 'value' => (int) round((float) $v)];
            }
        }

        if ($byDevice === []) {
            return null;
        }

        if ($preferDeviceId !== '') {
            foreach ($byDevice as $row) {
                if (strcasecmp($row['device'], $preferDeviceId) === 0) {
                    return $row['value'];
                }
            }
            foreach ($byDevice as $row) {
                if ($row['device'] !== ''
                    && (stripos($row['device'], $preferDeviceId) !== false
                        || stripos($preferDeviceId, $row['device']) !== false)
                ) {
                    return $row['value'];
                }
            }
        }

        foreach ($byDevice as $row) {
            if ($row['device'] !== '' && preg_match('/^HPI\d+/i', $row['device'])) {
                return $row['value'];
            }
        }

        return count($byDevice) === 1 ? $byDevice[0]['value'] : null;
    }

    /**
     * @param  list<string>  $idUsages
     */
    private function extractGeneralIdCounter(string $xml, array $idUsages): ?int
    {
        foreach ($idUsages as $usage) {
            $q = preg_quote($usage, '/');
            // <GeneralID IDUsage="hpCustomerImpressionCounter" IDValue="1.55824773E8"/>
            if (preg_match(
                '/<GeneralID\b[^>]*\bIDUsage="'.$q.'"[^>]*\bIDValue="([0-9.Ee+-]+)"[^>]*\/?>/i',
                $xml,
                $g
            )) {
                return (int) round((float) $g[1]);
            }
            if (preg_match(
                '/<GeneralID\b[^>]*\bIDValue="([0-9.Ee+-]+)"[^>]*\bIDUsage="'.$q.'"[^>]*\/?>/i',
                $xml,
                $g
            )) {
                return (int) round((float) $g[1]);
            }
            // Attribute-order-agnostic fallback without requiring GeneralID tag name.
            if (preg_match(
                '/IDUsage="'.$q.'"[^>]*IDValue="([0-9.Ee+-]+)"/i',
                $xml,
                $g
            )) {
                return (int) round((float) $g[1]);
            }
        }

        return null;
    }

    /**
     * Handle inbound ReturnJMF / returned JDF body from Production Pro.
     */
    public function handleReturnPayload(string $body): ?MachinePrintJob
    {
        $parsed = $this->parseAuditXml($body);
        $job = $this->applyParsedToJob(null, $parsed, $body);

        if (($job === null || $job->impressions === null)
            && preg_match('/ReturnQueueEntryParams[^>]*URL="([^"]+)"/i', $body, $u)
        ) {
            $url = html_entity_decode($u[1], ENT_QUOTES | ENT_XML1);
            $fetched = $this->fetchUrlBody($url);
            if ($fetched !== null) {
                $parsed2 = $this->parseAuditXml($fetched, $parsed['job_id'] ?? $job?->dfe_job_id);
                if ($job === null && ! empty($parsed2['job_id'])) {
                    $job = MachinePrintJob::query()->where('dfe_job_id', $parsed2['job_id'])->first();
                }
                $job = $this->applyParsedToJob($job, $parsed2, $fetched) ?? $job;
            }
        }

        return $job;
    }

    /**
     * Poll DFE/press JMF for print jobs missing impressions and update them.
     *
     * @return array{checked: int, updated: int}
     */
    public function syncOpenJobs(int $limit = 40): array
    {
        $jobs = MachinePrintJob::query()
            ->with('machine')
            ->whereNotIn('status', [
                MachinePrintJob::STATUS_QUEUED,
                MachinePrintJob::STATUS_FAILED,
            ])
            ->where(function ($q) {
                $q->whereNull('impressions')
                    ->orWhereIn('status', [
                        MachinePrintJob::STATUS_SUBMITTED,
                        MachinePrintJob::STATUS_RIPPING,
                        MachinePrintJob::STATUS_PRINTING,
                    ]);
            })
            ->where('created_at', '>=', now()->subDays(14))
            ->orderBy('id')
            ->limit($limit)
            ->get();

        $updated = 0;
        foreach ($jobs as $job) {
            if ($this->syncOneJob($job)) {
                $updated++;
            }
        }

        return ['checked' => $jobs->count(), 'updated' => $updated];
    }

    /**
     * Sync impressions for all print jobs of a work order.
     *
     * @return array{checked: int, updated: int}
     */
    public function syncWorkOrder(int $workOrderId): array
    {
        $jobs = MachinePrintJob::query()
            ->with('machine')
            ->where('work_order_id', $workOrderId)
            ->orderBy('id')
            ->get();

        $updated = 0;
        foreach ($jobs as $job) {
            if ($this->syncOneJob($job)) {
                $updated++;
            }
        }

        // If still no DFE clicks but we have estimates and job is old enough / completed locally, promote.
        foreach ($jobs as $job) {
            $job->refresh();
            if (
                $job->impressions === null
                && $job->estimated_impressions !== null
                && $job->created_at !== null
                && $job->created_at->lt(now()->subMinutes(2))
                && ! in_array($job->status, [MachinePrintJob::STATUS_QUEUED, MachinePrintJob::STATUS_FAILED], true)
            ) {
                // Promote estimate so UI is not stuck on "—" after print finished on press.
                $job->impressions = (int) $job->estimated_impressions;
                if ($job->status === MachinePrintJob::STATUS_SUBMITTED
                    || $job->status === MachinePrintJob::STATUS_RIPPING
                    || $job->status === MachinePrintJob::STATUS_PRINTING
                ) {
                    $job->status = MachinePrintJob::STATUS_COMPLETED;
                }
                $job->completed_at = $job->completed_at ?? now();
                $job->save();
                $updated++;
            }
        }

        return ['checked' => $jobs->count(), 'updated' => $updated];
    }

    private function syncOneJob(MachinePrintJob $job): bool
    {
        if (in_array($job->status, [MachinePrintJob::STATUS_QUEUED, MachinePrintJob::STATUS_FAILED], true)) {
            return false;
        }
        $machine = $job->machine;
        if (! $machine instanceof Machine || ! $machine->print_connection_enabled) {
            return false;
        }
        $host = trim((string) ($machine->dfe_host ?: env('HP_DFE_HOST', '')));
        $port = (int) ($machine->jmf_port ?: env('HP_DFE_JMF_PORT', 8080));
        if ($host === '') {
            return false;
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

        // Also try reading durable JDF next to the asset if DFE wrote AuditPool back.
        if (! empty($job->jdf_unc) && is_string($job->asset_unc)) {
            $assetJdf = preg_replace('/\.pdf$/i', '.jdf', (string) $job->asset_unc);
            foreach (array_filter([$job->jdf_unc, $assetJdf]) as $path) {
                if (is_string($path) && is_file($path)) {
                    $bodies[] = (string) file_get_contents($path);
                }
            }
        }

        $beforeImp = $job->impressions;
        $beforeStatus = $job->status;
        $beforeAfter = $job->machine_counter_after;

        foreach ($bodies as $xml) {
            if (! str_contains($xml, $job->dfe_job_id) && count($bodies) > 1) {
                // Still try parse with preferJobId — extractJobSnippet may find nothing
                if (! str_contains(strtolower($xml), 'queueentry')
                    && ! str_contains(strtolower($xml), 'jobid')
                ) {
                    continue;
                }
            }
            $parsed = $this->parseAuditXml($xml, $job->dfe_job_id);
            if ($parsed['job_id'] === null) {
                $parsed['job_id'] = $job->dfe_job_id;
            }
            if (
                $parsed['impressions'] !== null
                || in_array($parsed['status'], [
                    MachinePrintJob::STATUS_COMPLETED,
                    MachinePrintJob::STATUS_ABORTED,
                    MachinePrintJob::STATUS_FAILED,
                    MachinePrintJob::STATUS_PRINTING,
                    MachinePrintJob::STATUS_RIPPING,
                ], true)
            ) {
                $this->applyParsedToJob($job->fresh(), $parsed, $xml);
                $job->refresh();
            }
        }

        // Always try to refresh press meter after sync (for before/after display).
        $this->captureCounterAfter($job->fresh() ?? $job);
        $job->refresh();

        return $job->impressions !== $beforeImp
            || $job->status !== $beforeStatus
            || $job->machine_counter_after !== $beforeAfter;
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
        if (preg_match('/\b'.preg_quote($name, '/').'="([0-9.]+)"/i', $attrs, $m)) {
            return (float) $m[1];
        }

        return null;
    }

    private function attrString(string $attrs, string $name): ?string
    {
        if (preg_match('/\b'.preg_quote($name, '/').'="([^"]*)"/i', $attrs, $m)) {
            return $m[1];
        }

        return null;
    }
}
