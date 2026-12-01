<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * تسعير الخامات - pricing per material + size (from خامات الطباعه)
     */
    public function up(): void
    {
        Schema::create('material_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_material_id')->constrained('product_materials')->cascadeOnDelete();
            $table->string('size', 100); // مقاس الخامة (from selected_sizes of product_material)
            $table->decimal('price', 12, 2);
            $table->timestamps();

            $table->unique(['product_material_id', 'size']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('material_pricing');
    }
};
