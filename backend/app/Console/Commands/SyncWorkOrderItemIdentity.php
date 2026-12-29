<?php

namespace App\Console\Commands;

use App\Models\WorkOrder;
use App\Services\WorkOrderItemIdentityService;
use Illuminate\Console\Command;

class SyncWorkOrderItemIdentity extends Command
{
    protected $signature = 'work-orders:sync-item-identity';

    protected $description = 'يربط بنود أوامر الشغل بالمنتج والجزء والمرحلة للوحة التتبع';

    public function handle(WorkOrderItemIdentityService $service): int
    {
        if (! WorkOrderItemIdentityService::columnsReady()) {
            $this->warn('أعمدة هوية البنود غير موجودة. شغّل php artisan migrate أولاً.');

            return self::FAILURE;
        }

        $count = 0;
        WorkOrder::query()->orderBy('id')->chunkById(100, function ($orders) use ($service, &$count) {
            foreach ($orders as $order) {
                $service->syncWorkOrder($order);
                $count++;
            }
        });

        $this->info("تمت مزامنة هوية البنود لعدد {$count} أمر شغل.");

        return self::SUCCESS;
    }
}
