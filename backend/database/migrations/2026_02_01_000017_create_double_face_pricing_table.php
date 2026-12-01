<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير خدمات بعد الطباعة - الدبل فيس (سجل تسعير الدبل فيس) */
    public function up(): void
    {
        Schema::create('double_face_pricing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('double_face_type_id')->constrained('double_face_types')->cascadeOnDelete();
            $table->string('size', 50); // مقاس (from مقاسات التجليد)
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();

            $table->index(['double_face_type_id', 'size']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('double_face_pricing');
    }
};
