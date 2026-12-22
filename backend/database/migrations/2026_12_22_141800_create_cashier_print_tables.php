<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (! Schema::hasTable('cashier_print_agents')) {
            Schema::create('cashier_print_agents', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120);
                $table->string('token_hash', 64)->nullable()->unique();
                $table->string('pairing_token_hash', 64)->nullable()->unique();
                $table->timestamp('pairing_expires_at')->nullable();
                $table->string('hostname', 120)->nullable();
                $table->timestamp('last_seen_at')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('cashier_printers')) {
            Schema::create('cashier_printers', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cashier_print_agent_id')->constrained('cashier_print_agents')->cascadeOnDelete();
                $table->string('name', 120);
                $table->string('ip', 45);
                $table->unsignedSmallInteger('port')->default(9100);
                $table->unsignedSmallInteger('paper_width_mm')->default(80);
                $table->boolean('is_default')->default(false);
                $table->boolean('last_probe_ok')->nullable();
                $table->string('last_probe_message', 255)->nullable();
                $table->timestamp('last_probe_at')->nullable();
                $table->timestamp('probe_requested_at')->nullable();
                $table->timestamps();

                $table->unique(['cashier_print_agent_id', 'ip', 'port']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cashier_printers');
        Schema::dropIfExists('cashier_print_agents');
    }
};
