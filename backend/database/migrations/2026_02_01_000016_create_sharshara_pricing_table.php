<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير خدمات بعد الطباعة - الشرشرة (سجل تسعير الشرشرة) */
    public function up(): void
    {
        Schema::create('sharshara_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sharshara_type_id')->constrained('sharshara_types')->cascadeOnDelete();
            $table->string('book_count', 20); // الكمية بالدفتر e.g. 100
            $table->string('size', 50); // مقاس (from مقاسات التجليد)
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();

            $table->index(['sharshara_type_id', 'size']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sharshara_pricing');
    }
};
