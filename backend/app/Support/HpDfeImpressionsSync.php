<?php

namespace App\Support;

use App\Jobs\SyncHpDfeImpressionsJob;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Fire-and-forget helper so controllers/services do not block on DFE polling.
 */
final class HpDfeImpressionsSync
{
    /** Run after the HTTP response so print/WO APIs stay fast. */
    public static function afterResponse(?int $workOrderId = null): void
    {
        try {
            \App\Support\DetachedArtisan::run('impressions-sync', $workOrderId && $workOrderId > 0 ? $workOrderId : 0);
        } catch (Throwable $e) {
            Log::debug('HP DFE impressions sync schedule skipped', ['error' => $e->getMessage()]);
        }
    }
}
