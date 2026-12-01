<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            $table->foreignId('stand_id')->nullable()->after('printer_group_id')->constrained('inventory_stands')->nullOnDelete();
            $table->foreignId('cell_id')->nullable()->after('stand_id')->constrained('inventory_stand_cells')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cell_id');
            $table->dropConstrainedForeignId('stand_id');
        });
    }
};

