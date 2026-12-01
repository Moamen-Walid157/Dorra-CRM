<?php

namespace App\Console\Commands;

use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Services\WorkOrderInventoryService;
use Illuminate\Console\Command;

/**
 * One-time idempotent backfill:
 *   - not_started orders  → all items set to 'waiting'
 *   - in_progress orders  → first non-completed item → 'pending', rest → 'waiting'
 *   - completed  orders   → skip
 *
 * Safe to run multiple times.
 */
class FixWorkOrderItemSequence extends Command
{
    protected $signature   = 'work-orders:fix-item-sequence
                                {--dry-run : Print what would change without modifying the database}';

    protected $description = 'Backfill work_order_items.item_status so each work order has sequential locking (waiting → pending → completed).';

    public function handle(): int
    {
        $dryRun  = (bool) $this->option('dry-run');
        $fixed   = 0;
        $skipped = 0;

        if ($dryRun) {
            $this->warn('[dry-run] No database changes will be made.');
        }

        WorkOrder::chunk(50, function ($orders) use ($dryRun, &$fixed, &$skipped) {
            foreach ($orders as $order) {
                $status = trim((string) ($order->execution_status ?? ''));

                if ($status === 'completed') {
                    $skipped++;
                    continue;
                }

                $items = WorkOrderItem::where('work_order_id', $order->id)
                    ->where('is_collector', false)
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get();

                if ($items->isEmpty()) {
                    $skipped++;
                    continue;
                }

                if ($status === '' || $status === 'not_started') {
                    // لم يبدأ التنفيذ بعد → كل البنود في الانتظار
                    foreach ($items as $item) {
                        if ($item->item_status !== 'completed') {
                            $this->line("  WO #{$order->id} item #{$item->id} ({$item->item_name}): {$item->item_status} → waiting");
                            if (! $dryRun) {
                                $item->update(['item_status' => 'waiting']);
                            }
                        }
                    }
                    $fixed++;
                    continue;
                }

                if ($status === 'in_progress') {
                    // التنفيذ جارٍ → أول بند غير مكتمل يُفتح، الباقي في انتظار
                    $hasProductItems = $items->first(
                        fn ($i) => WorkOrderInventoryService::itemProductionProductPrefix($i) !== null
                    ) !== null;

                    if ($hasProductItems) {
                        // منتجات كاملة: منطق المسارات المستقلة — لا نلمسها (تهيئتها أكثر تعقيداً)
                        $skipped++;
                        continue;
                    }

                    $foundActive = false;
                    foreach ($items as $item) {
                        if ($item->item_status === 'completed') {
                            continue;
                        }
                        if (! $foundActive) {
                            $this->line("  WO #{$order->id} item #{$item->id} ({$item->item_name}): {$item->item_status} → pending");
                            if (! $dryRun) {
                                $item->update(['item_status' => 'pending']);
                            }
                            $foundActive = true;
                        } else {
                            $this->line("  WO #{$order->id} item #{$item->id} ({$item->item_name}): {$item->item_status} → waiting");
                            if (! $dryRun) {
                                $item->update(['item_status' => 'waiting']);
                            }
                        }
                    }
                    $fixed++;
                }
            }
        });

        $verb = $dryRun ? 'Would fix' : 'Fixed';
        $this->info("{$verb} {$fixed} work orders. Skipped {$skipped}.");

        return self::SUCCESS;
    }
}
