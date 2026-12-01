<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير خدمات بعد الطباعة - الريجة (سجل تسعير الريجة) - type: 1-7 فردي إلى سباعي */
    public function up(): void
    {
        Schema::create('rig_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('type', 10); // 1-7 (فردي، ثنائي، ...، سباعي)
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();

            $table->index('type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rig_pricing');
    }
};
