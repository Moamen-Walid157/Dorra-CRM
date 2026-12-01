<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * تسعير خدمات بعد الطباعة - السلوفان (سجل تسعير السلوفان)
     */
    public function up(): void
    {
        Schema::create('slovan_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('slovan_type_id')->constrained('slovan_types')->cascadeOnDelete();
            $table->string('size', 50); // مقاس (from مقاسات السلوفان)
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();

            $table->index(['slovan_type_id', 'size']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('slovan_pricing');
    }
};
