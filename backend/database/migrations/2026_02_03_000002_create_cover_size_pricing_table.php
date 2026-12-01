<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير الغلاف — مقاس الغلاف + السعر (نفس فكرة تسعير التجليد) */
    public function up(): void
    {
        Schema::create('cover_size_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size_id', 20);
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cover_size_pricing');
    }
};
