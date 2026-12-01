<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->json('specifications')->nullable();
            $table->json('materials')->nullable();
            $table->json('sizes')->nullable();
            $table->json('covers')->nullable();
            $table->json('binding')->nullable();
            $table->string('printer_group')->nullable();
            $table->unsignedInteger('min_quantity')->default(0);
            $table->string('product_unit')->nullable();
            $table->string('status')->default('active');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};

