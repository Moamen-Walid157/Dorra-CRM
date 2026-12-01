<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('work_order_items')) {
            return;
        }

        Schema::table('work_order_items', function (Blueprint $table) {
            // Drop the existing non-nullable FK so we can make it nullable
            $table->dropForeign(['machine_id']);
            // Make nullable — items with only printer_group_id (no slot reservation) use NULL
            $table->unsignedBigInteger('machine_id')->nullable()->change();
            // Re-add FK with nullOnDelete so orphaned rows are cleaned up gracefully
            $table->foreign('machine_id')
                ->references('id')
                ->on('machines')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('work_order_items')) {
            return;
        }

        Schema::table('work_order_items', function (Blueprint $table) {
            $table->dropForeign(['machine_id']);
            // Restore as non-nullable (only safe if no NULL rows exist)
            $table->unsignedBigInteger('machine_id')->nullable(false)->change();
            $table->foreign('machine_id')
                ->references('id')
                ->on('machines');
        });
    }
};
