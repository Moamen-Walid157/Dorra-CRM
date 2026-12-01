<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roll_sizes', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('width_cm', 20);
            $table->string('calc_type', 20)->default('1');
            $table->string('color', 20)->nullable();
            $table->string('material_type', 50)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('roll_sizes');
    }
};
