<?php

// Run: php artisan migrate
// Adds client_type enum to clients table and backfills from has_contract.
// has_contract column is kept for backward compatibility.

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->enum('client_type', ['normal', 'contract', 'school'])
                  ->default('normal')
                  ->after('has_contract');
        });

        // Backfill: existing has_contract=true → contract; everything else → normal
        DB::statement("UPDATE clients SET client_type = 'contract' WHERE has_contract = 1");
        DB::statement("UPDATE clients SET client_type = 'normal' WHERE has_contract = 0");
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn('client_type');
        });
    }
};
