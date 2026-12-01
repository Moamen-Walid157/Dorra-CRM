<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stand_size_settings', function (Blueprint $table) {
            $table->id();
            $table->string('roll_up_type', 20);
            $table->json('enabled_size_ids')->nullable();
            $table->timestamps();
            $table->unique('roll_up_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stand_size_settings');
    }
};
