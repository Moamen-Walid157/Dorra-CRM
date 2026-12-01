<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Ensures one «main» delivery stand exists so «بدأ التنفيذ» can reserve a cell.
 * Safe to run multiple times.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('inventory_stands') || ! Schema::hasTable('inventory_stand_cells')) {
            return;
        }

        if (DB::table('inventory_stands')->where('type', 'main')->exists()) {
            return;
        }

        $now = now();

        $standId = DB::table('inventory_stands')->insertGetId([
            'name' => 'main_delivery',
            'type' => 'main',
            'machine_name' => null,
            'rows' => 5,
            'columns' => 5,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $rows = ['A', 'B', 'C', 'D', 'E'];
        $cols = ['1', '2', '3', '4', '5'];

        foreach ($rows as $r) {
            foreach ($cols as $c) {
                DB::table('inventory_stand_cells')->insert([
                    'stand_id' => $standId,
                    'row_label' => $r,
                    'col_label' => $c,
                    'status' => 'free',
                    'reserved_for' => null,
                    'work_order_id' => null,
                    'work_order_item_ref' => null,
                    'client_name' => null,
                    'reserved_at' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        // Do not remove stands that may already hold reservations.
    }
};
