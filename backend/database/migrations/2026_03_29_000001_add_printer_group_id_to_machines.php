<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('machines') || !Schema::hasTable('printer_groups')) {
            return;
        }
        Schema::table('machines', function (Blueprint $table) {
            if (!Schema::hasColumn('machines', 'printer_group_id')) {
                $table->foreignId('printer_group_id')
                    ->nullable()
                    ->after('is_active')
                    ->constrained('printer_groups')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('machines')) {
            return;
        }
        Schema::table('machines', function (Blueprint $table) {
            if (Schema::hasColumn('machines', 'printer_group_id')) {
                $table->dropForeign(['printer_group_id']);
                $table->dropColumn('printer_group_id');
            }
        });
    }
};
