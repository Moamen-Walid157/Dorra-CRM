<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            if (! Schema::hasColumn('work_order_items', 'is_collector')) {
                $table->boolean('is_collector')->default(false)->after('sort_order');
            }
        });
    }

    public function down(): void
    {
        Schema::table('work_order_items', function (Blueprint $table) {
            if (Schema::hasColumn('work_order_items', 'is_collector')) {
                $table->dropColumn('is_collector');
            }
        });
    }
};
