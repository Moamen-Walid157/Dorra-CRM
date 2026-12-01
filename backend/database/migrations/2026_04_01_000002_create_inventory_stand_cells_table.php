<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_stand_cells', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stand_id')->constrained('inventory_stands')->cascadeOnDelete();
            $table->string('row_label', 1);
            $table->string('col_label', 1);
            $table->enum('status', ['free', 'reserved'])->default('free');
            $table->enum('reserved_for', ['final_product', 'item'])->nullable();
            $table->foreignId('work_order_id')->nullable()->constrained('work_orders')->nullOnDelete();
            $table->string('work_order_item_ref', 100)->nullable();
            $table->string('client_name', 255)->nullable();
            $table->timestamp('reserved_at')->nullable();
            $table->timestamps();

            $table->unique(['stand_id', 'row_label', 'col_label']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_stand_cells');
    }
};

