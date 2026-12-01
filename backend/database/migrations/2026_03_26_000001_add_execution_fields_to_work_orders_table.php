<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->json('steps_progress')->nullable()->after('status');
            $table->string('execution_status', 32)->default('not_started')->after('steps_progress');
            $table->timestamp('execution_started_at')->nullable()->after('execution_status');
        });
    }

    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropColumn(['steps_progress', 'execution_status', 'execution_started_at']);
        });
    }
};
