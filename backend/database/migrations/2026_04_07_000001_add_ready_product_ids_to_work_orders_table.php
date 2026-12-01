<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            if (!Schema::hasColumn('work_orders', 'ready_product_ids')) {
                $table->json('ready_product_ids')->nullable()->after('sections');
            }
            if (!Schema::hasColumn('work_orders', 'product_slot_reservations')) {
                $table->json('product_slot_reservations')->nullable()->after('ready_product_ids');
            }
        });
    }

    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropColumn(array_filter([
                Schema::hasColumn('work_orders', 'ready_product_ids') ? 'ready_product_ids' : null,
                Schema::hasColumn('work_orders', 'product_slot_reservations') ? 'product_slot_reservations' : null,
            ]));
        });
    }
};
