<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** أنواع ومقاسات التكعيب - إعدادات التجليد */
    public function up(): void
    {
        Schema::create('binding_cube_settings', function (Blueprint $table) {
            $table->id();
            $table->boolean('plastic_enabled')->default(true);
            $table->json('plastic_size_ids')->nullable();
            $table->boolean('double_wire_enabled')->default(true);
            $table->json('double_wire_size_ids')->nullable();
            $table->boolean('spiral_enabled')->default(false);
            $table->json('spiral_size_ids')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('binding_cube_settings');
    }
};
