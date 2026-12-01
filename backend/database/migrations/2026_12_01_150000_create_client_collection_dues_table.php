<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('client_collection_dues')) {
            return;
        }

        Schema::create('client_collection_dues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->foreignId('work_order_id')->constrained('work_orders')->cascadeOnDelete();
            $table->decimal('amount', 15, 2);
            $table->decimal('order_total', 15, 2);
            $table->decimal('balance_before', 15, 2);
            $table->decimal('balance_after', 15, 2)->nullable();
            $table->string('status', 20)->default('open');
            $table->string('urgency', 20)->default('asap');
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamp('collected_at')->nullable();
            $table->timestamps();

            $table->index(['client_id', 'status']);
            $table->index(['status', 'urgency']);
            $table->unique('work_order_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_collection_dues');
    }
};
