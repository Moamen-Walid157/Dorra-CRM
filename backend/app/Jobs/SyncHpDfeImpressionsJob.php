<?php

namespace App\Jobs;

use App\Services\HpDfeAuditService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Pull Indigo / Production Pro clicks into machine_print_jobs.
 * Prefer a work-order scope when known; otherwise scan open jobs.
 */
class SyncHpDfeImpressionsJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        public ?int $workOrderId = null,
        public int $limit = 40,
    ) {}

    public function handle(HpDfeAuditService $audit): void
    {
        try {
            $result = $this->workOrderId !== null && $this->workOrderId > 0
                ? $audit->syncWorkOrder($this->workOrderId)
                : $audit->syncOpenJobs($this->limit);

            Log::info('HP DFE impressions sync job finished', [
                'work_order_id' => $this->workOrderId,
                'checked' => $result['checked'] ?? null,
                'updated' => $result['updated'] ?? null,
            ]);
        } catch (Throwable $e) {
            Log::warning('HP DFE impressions sync job failed', [
                'work_order_id' => $this->workOrderId,
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }
}
