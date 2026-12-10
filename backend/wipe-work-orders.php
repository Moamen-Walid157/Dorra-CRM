<?php

/**
 * One-shot wipe: all work orders + related rows, free machine/stand places.
 * Run from backend folder:
 *   php wipe-work-orders.php
 */

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

require __DIR__.'/vendor/autoload.php';
$app = require __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$before = Schema::hasTable('work_orders') ? (int) DB::table('work_orders')->count() : 0;
echo "work_orders before: {$before}\n";

Schema::disableForeignKeyConstraints();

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
        echo "cleared {$table}: {$n}\n";
    }
}

foreach (['finance_invoices', 'finance_cash_transactions', 'finance_receipts'] as $table) {
    if (Schema::hasTable($table) && Schema::hasColumn($table, 'work_order_id')) {
        DB::table($table)->whereNotNull('work_order_id')->update(['work_order_id' => null]);
        echo "unlinked {$table}.work_order_id\n";
    }
}

if (Schema::hasTable('machine_inventory_slots')) {
    $u = [
        'work_order_id' => null,
        'work_order_item_id' => null,
        'is_reserved' => 0,
        'work_order_number' => null,
        'reserved_at' => null,
    ];
    DB::table('machine_inventory_slots')->update($u);
    echo "freed machine_inventory_slots\n";
}

if (Schema::hasTable('main_inventory_slots')) {
    DB::table('main_inventory_slots')->update([
        'work_order_id' => null,
        'is_reserved' => 0,
        'work_order_number' => null,
        'reserved_at' => null,
    ]);
    echo "freed main_inventory_slots\n";
}

if (Schema::hasTable('inventory_stand_cells')) {
    $u = ['work_order_id' => null];
    if (Schema::hasColumn('inventory_stand_cells', 'is_occupied')) {
        $u['is_occupied'] = 0;
    }
    if (Schema::hasColumn('inventory_stand_cells', 'occupied_at')) {
        $u['occupied_at'] = null;
    }
    DB::table('inventory_stand_cells')->update($u);
    echo "freed inventory_stand_cells\n";
}

if (Schema::hasTable('work_orders')) {
    DB::table('work_orders')->delete();
    echo "deleted work_orders: {$before}\n";
}

Schema::enableForeignKeyConstraints();

$left = Schema::hasTable('work_orders') ? (int) DB::table('work_orders')->count() : 0;
echo "done. work_orders left: {$left}\n";
