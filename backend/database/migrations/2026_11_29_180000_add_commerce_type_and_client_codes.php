<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_code_counters', function (Blueprint $table) {
            $table->string('commerce_type', 16)->primary();
            $table->unsignedBigInteger('next_number')->default(1);
            $table->timestamps();
        });

        DB::table('client_code_counters')->insert([
            ['commerce_type' => 'individual', 'next_number' => 1, 'created_at' => now(), 'updated_at' => now()],
            ['commerce_type' => 'press', 'next_number' => 1, 'created_at' => now(), 'updated_at' => now()],
        ]);

        Schema::table('clients', function (Blueprint $table) {
            if (! Schema::hasColumn('clients', 'commerce_type')) {
                $table->string('commerce_type', 16)->default('individual')->after('client_type');
            }
            if (! Schema::hasColumn('clients', 'balance_credit_limit')) {
                $table->decimal('balance_credit_limit', 15, 2)->default(0)->after('balance');
            }
        });

        // Existing rows keep default individual; do not rewrite codes or types.
        Schema::create('client_profile_change_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->string('field', 64);
            $table->text('old_value')->nullable();
            $table->text('new_value')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_profile_change_logs');
        Schema::table('clients', function (Blueprint $table) {
            if (Schema::hasColumn('clients', 'balance_credit_limit')) {
                $table->dropColumn('balance_credit_limit');
            }
            if (Schema::hasColumn('clients', 'commerce_type')) {
                $table->dropColumn('commerce_type');
            }
        });
        Schema::dropIfExists('client_code_counters');
    }
};
