<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('client_balance_logs') || Schema::hasColumn('client_balance_logs', 'reverses_log_id')) {
            return;
        }

        Schema::table('client_balance_logs', function (Blueprint $table) {
            $table->unsignedBigInteger('reverses_log_id')->nullable()->unique();
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('client_balance_logs') || ! Schema::hasColumn('client_balance_logs', 'reverses_log_id')) {
            return;
        }

        Schema::table('client_balance_logs', function (Blueprint $table) {
            $table->dropUnique(['reverses_log_id']);
            $table->dropColumn('reverses_log_id');
        });
    }
};
