<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Delete ALL work orders and free machine / stand places.
 *
 * Usage:
 *   php artisan work-orders:wipe --force
 */
class WipeWorkOrdersCommand extends Command
{
    protected $signature = 'work-orders:wipe {--force : Skip confirmation}';

    protected $description = 'Delete all work orders and related records; empty machine / stand slots';

    public function handle(): int
    {
        if (! $this->option('force')
            && ! $this->confirm('This will DELETE ALL work orders and free every machine place. Continue?')
        ) {
            $this->warn('Cancelled.');

            return self::FAILURE;
        }

        $before = Schema::hasTable('work_orders')
            ? (int) DB::table('work_orders')->count()
            : 0;

        Schema::disableForeignKeyConstraints();

        try {
            // Child / linked tables (delete rows)
            foreach ([
                'machine_print_jobs',
                'client_collection_dues',
                'work_order_stock_lines',
                'order_actions',
                'work_order_production_steps',
                'work_order_items',
                'stock_ledger_entries',
                'stock_ledger',
            ] as $table) {
                if (Schema::hasTable($table)) {
                    $n = DB::table($table)->count();
                    DB::table($table)->delete();
                    $this->line("cleared {$table}: {$n}");
                }
            }

            // Optional finance links (null, don't wipe whole finance tables)
            foreach (['finance_invoices', 'finance_cash_transactions', 'finance_receipts'] as $table) {
                if (Schema::hasTable($table) && Schema::hasColumn($table, 'work_order_id')) {
                    DB::table($table)->whereNotNull('work_order_id')->update(['work_order_id' => null]);
                    $this->line("unlinked {$table}.work_order_id");
                }
            }

            // Free machine places
            if (Schema::hasTable('machine_inventory_slots')) {
                $update = [];
                if (Schema::hasColumn('machine_inventory_slots', 'work_order_id')) {
                    $update['work_order_id'] = null;
                }
                if (Schema::hasColumn('machine_inventory_slots', 'work_order_item_id')) {
                    $update['work_order_item_id'] = null;
                }
                if (Schema::hasColumn('machine_inventory_slots', 'is_reserved')) {
                    $update['is_reserved'] = false;
                }
                if (Schema::hasColumn('machine_inventory_slots', 'work_order_number')) {
                    $update['work_order_number'] = null;
                }
                if (Schema::hasColumn('machine_inventory_slots', 'reserved_at')) {
                    $update['reserved_at'] = null;
                }
                if ($update !== []) {
                    DB::table('machine_inventory_slots')->update($update);
                    $this->line('freed machine_inventory_slots');
                }
            }

            // Free main delivery inventory slots
            if (Schema::hasTable('main_inventory_slots')) {
                $update = [];
                if (Schema::hasColumn('main_inventory_slots', 'work_order_id')) {
                    $update['work_order_id'] = null;
                }
                if (Schema::hasColumn('main_inventory_slots', 'is_reserved')) {
                    $update['is_reserved'] = false;
                }
                if (Schema::hasColumn('main_inventory_slots', 'work_order_number')) {
                    $update['work_order_number'] = null;
                }
                if (Schema::hasColumn('main_inventory_slots', 'reserved_at')) {
                    $update['reserved_at'] = null;
                }
                if ($update !== []) {
                    DB::table('main_inventory_slots')->update($update);
                    $this->line('freed main_inventory_slots');
                }
            }

            // Free stand cells
            if (Schema::hasTable('inventory_stand_cells')) {
                $update = [];
                if (Schema::hasColumn('inventory_stand_cells', 'work_order_id')) {
                    $update['work_order_id'] = null;
                }
                if (Schema::hasColumn('inventory_stand_cells', 'is_occupied')) {
                    $update['is_occupied'] = false;
                }
                if (Schema::hasColumn('inventory_stand_cells', 'occupied_at')) {
                    $update['occupied_at'] = null;
                }
                if ($update !== []) {
                    DB::table('inventory_stand_cells')->update($update);
                    $this->line('freed inventory_stand_cells');
                }
            }

            if (Schema::hasTable('work_orders')) {
                DB::table('work_orders')->delete();
                $this->line("deleted work_orders: {$before}");
            }
        } finally {
            Schema::enableForeignKeyConstraints();
        }

        $left = Schema::hasTable('work_orders')
            ? (int) DB::table('work_orders')->count()
            : 0;
        $this->info("Done. work_orders left: {$left}");

        return self::SUCCESS;
    }
}
