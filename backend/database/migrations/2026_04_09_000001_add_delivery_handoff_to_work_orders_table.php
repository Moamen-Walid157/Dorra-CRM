<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('work_orders')) {
            return;
        }
        Schema::table('work_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('work_orders', 'delivery_handoff_token')) {
                $table->string('delivery_handoff_token', 64)->nullable()->unique()->after('main_stand_cell_id');
            }
            if (! Schema::hasColumn('work_orders', 'delivery_handoff_scanned_at')) {
                $table->timestamp('delivery_handoff_scanned_at')->nullable()->after('delivery_handoff_token');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('work_orders')) {
            return;
        }
        Schema::table('work_orders', function (Blueprint $table) {
            if (Schema::hasColumn('work_orders', 'delivery_handoff_scanned_at')) {
                $table->dropColumn('delivery_handoff_scanned_at');
            }
            if (Schema::hasColumn('work_orders', 'delivery_handoff_token')) {
                $table->dropUnique(['delivery_handoff_token']);
                $table->dropColumn('delivery_handoff_token');
            }
        });
    }
};
