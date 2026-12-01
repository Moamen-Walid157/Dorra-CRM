<?php

namespace App\Console\Commands;

use App\Models\WorkOrder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class ReportMissingStockLedger extends Command
{
    protected $signature = 'stock:report-missing-ledger {--dry-run : Report only. This is the default and the only mode.}';

    protected $description = 'List work orders whose stock was recorded without a stock_movements row. Does not change data.';

    public function handle(): int
    {
        if ($this->option('dry-run') === false && $this->input->hasParameterOption('--apply')) {
            $this->error('Refusing to change historical stock. This command is report-only.');

            return self::FAILURE;
        }

        if (! Schema::hasTable('stock_movements') || ! Schema::hasTable('work_orders')) {
            $this->error('stock_movements or work_orders is missing. Run migrations first.');

            return self::FAILURE;
        }

        $rows = WorkOrder::query()
            ->orderBy('id')
            ->get(['id', 'invoice_number', 'status', 'inventory_deduction', 'client_inventory_deducted', 'stock_consumed_at', 'created_at']);

        $missing = [];
        foreach ($rows as $order) {
            $hasPlan = is_array($order->inventory_deduction) && $order->inventory_deduction !== [];
            $hasClientQty = (int) ($order->client_inventory_deducted ?? 0) > 0;
            if (! $hasPlan && ! $hasClientQty && $order->stock_consumed_at === null) {
                continue;
            }
            $movements = \App\Models\StockMovement::where('work_order_id', $order->id)->count();
            if ($movements > 0) {
                continue;
            }
            $missing[] = [
                $order->id,
                $order->invoice_number,
                $order->status,
                $order->stock_consumed_at ? 'yes' : 'no',
                (string) ($order->client_inventory_deducted ?? 0),
                $order->created_at?->format('Y-m-d H:i'),
            ];
        }

        $this->info('Dry run. No rows were changed.');
        if ($missing === []) {
            $this->info('No work orders with a stock plan and zero ledger rows.');

            return self::SUCCESS;
        }

        $this->table(
            ['id', 'invoice', 'status', 'consumed_flag', 'client_qty', 'created'],
            $missing
        );
        $this->warn(count($missing).' work order(s) need a manual ledger review.');

        return self::SUCCESS;
    }
}
