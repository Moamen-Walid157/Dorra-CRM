<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            if (!Schema::hasColumn('work_order_items', 'barcode_start')) {
                $table->string('barcode_start', 64)->nullable()->unique()->after('sort_order');
            }
            if (!Schema::hasColumn('work_order_items', 'barcode_done')) {
                $table->string('barcode_done', 64)->nullable()->unique()->after('barcode_start');
            }
            if (!Schema::hasColumn('work_order_items', 'unlocked_by_item_id')) {
                $table->unsignedBigInteger('unlocked_by_item_id')->nullable()->after('barcode_done');
                $table->foreign('unlocked_by_item_id')
                    ->references('id')->on('work_order_items')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            if (Schema::hasColumn('work_order_items', 'unlocked_by_item_id')) {
                $table->dropForeign(['unlocked_by_item_id']);
                $table->dropColumn('unlocked_by_item_id');
            }
            if (Schema::hasColumn('work_order_items', 'barcode_done')) {
                $table->dropColumn('barcode_done');
            }
            if (Schema::hasColumn('work_order_items', 'barcode_start')) {
                $table->dropColumn('barcode_start');
            }
        });
    }
};
