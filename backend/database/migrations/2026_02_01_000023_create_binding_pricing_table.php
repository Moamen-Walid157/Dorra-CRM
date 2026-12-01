<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير التجليد - سجل تسعير التجليد (سوفت كافر، هارد كافر، تكعيب، ...) */
    public function up(): void
    {
        Schema::create('binding_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('binding_type', 10);
            $table->string('size_id', 20);
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('binding_pricing');
    }
};
