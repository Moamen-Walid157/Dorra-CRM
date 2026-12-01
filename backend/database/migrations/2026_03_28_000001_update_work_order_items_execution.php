<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('work_order_items')) {
            Schema::table('work_order_items', function (Blueprint $table) {
                if (!Schema::hasColumn('work_order_items', 'started_at')) {
                    $table->timestamp('started_at')->nullable()->after('item_status');
                }
                if (!Schema::hasColumn('work_order_items', 'completed_at')) {
                    $table->timestamp('completed_at')->nullable()->after('started_at');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('work_order_items')) {
            Schema::table('work_order_items', function (Blueprint $table) {
                $cols = [];
                if (Schema::hasColumn('work_order_items', 'started_at'))   $cols[] = 'started_at';
                if (Schema::hasColumn('work_order_items', 'completed_at')) $cols[] = 'completed_at';
                if (!empty($cols)) $table->dropColumn($cols);
            });
        }
    }
};
