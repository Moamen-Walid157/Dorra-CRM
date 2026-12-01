<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('machine_inventory_slots', function (Blueprint $table) {
            if (!Schema::hasColumn('machine_inventory_slots', 'work_order_item_id')) {
                $table->foreignId('work_order_item_id')
                    ->nullable()
                    ->after('work_order_id')
                    ->constrained('work_order_items')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('machine_inventory_slots', function (Blueprint $table) {
            if (Schema::hasColumn('machine_inventory_slots', 'work_order_item_id')) {
                $table->dropForeign(['work_order_item_id']);
                $table->dropColumn('work_order_item_id');
            }
        });
    }
};
