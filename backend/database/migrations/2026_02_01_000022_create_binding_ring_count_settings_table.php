<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** إعدادات عدد الحلقات - إعدادات التجليد */
    public function up(): void
    {
        Schema::create('binding_ring_count_settings', function (Blueprint $table) {
            $table->id();
            $table->string('binding_type', 10);
            $table->string('thickness_id', 20);
            $table->string('paper_size_id', 20);
            $table->unsignedInteger('top_rings');
            $table->unsignedInteger('side_rings');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('binding_ring_count_settings');
    }
};
