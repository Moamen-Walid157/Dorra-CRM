<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->string('execution_barcode_start', 64)->nullable()->after('barcode_value');
            $table->string('execution_barcode_done', 64)->nullable()->after('execution_barcode_start');
        });

        Schema::table('work_orders', function (Blueprint $table) {
            $table->unique('execution_barcode_start', 'work_orders_execution_barcode_start_unique');
            $table->unique('execution_barcode_done', 'work_orders_execution_barcode_done_unique');
        });
    }

    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropUnique('work_orders_execution_barcode_start_unique');
            $table->dropUnique('work_orders_execution_barcode_done_unique');
        });
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropColumn(['execution_barcode_start', 'execution_barcode_done']);
        });
    }
};
