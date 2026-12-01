<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('work_order_items') || !Schema::hasTable('printer_groups')) {
            return;
        }
        Schema::table('work_order_items', function (Blueprint $table) {
            if (!Schema::hasColumn('work_order_items', 'printer_group_id')) {
                $table->foreignId('printer_group_id')
                    ->nullable()
                    ->after('sort_order')
                    ->constrained('printer_groups')
                    ->nullOnDelete();
                $table->index('printer_group_id');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('work_order_items')) {
            return;
        }
        Schema::table('work_order_items', function (Blueprint $table) {
            if (Schema::hasColumn('work_order_items', 'printer_group_id')) {
                $table->dropForeign(['printer_group_id']);
                $table->dropColumn('printer_group_id');
            }
        });
    }
};
