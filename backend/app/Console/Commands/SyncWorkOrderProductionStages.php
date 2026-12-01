<?php

namespace App\Console\Commands;

use App\Models\PrinterGroup;
use App\Models\WorkOrder;
use App\Services\WorkOrderInventoryService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class SyncWorkOrderProductionStages extends Command
{
    protected                          $signature   = 'work-orders:sync-production-stages';
    protected                          $description = 'ينشئ بنود مراحل الانتاج من أقسام كل أوامر الشغل (مزامنة لمرة واحدة للبيانات القديمة)';

    public function handle(WorkOrderInventoryService $inventoryService): int
    {
        if (
            !Schema::hasTable('work_orders')
            || !Schema::hasTable('work_order_items')
            || !Schema::hasTable('printer_groups')
            || !Schema::hasColumn('work_order_items', 'printer_group_id')
        ) {
            $this->warn('الجداول أو الأعمدة المطلوبة غير متوفرة.');

            return self::FAILURE;
        }

        $groups  = PrinterGroup::query()->orderBy('name')->get(['id', 'name'])->toArray();
        $created = 0;

        WorkOrder::query()->orderBy('id')->chunkById(100, function ($orders) use ($inventoryService, $groups, &$created) {
            foreach ($orders as $workOrder) {
                $created += $inventoryService->registerProductionItems($workOrder, $groups);
            }
        });

        $this->info("تم إنشاء أو تخطي البنود المكررة؛ إجمالي الصفوف الجديدة: {$created}");

        return self::SUCCESS;
    }
}
