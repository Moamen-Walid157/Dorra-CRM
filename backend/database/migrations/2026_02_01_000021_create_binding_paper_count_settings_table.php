<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** إعدادات كمية الورق للنسخة - إعدادات التجليد */
    public function up(): void
    {
        Schema::create('binding_paper_count_settings', function (Blueprint $table) {
            $table->id();
            $table->string('binding_type', 10);
            $table->string('thickness_id', 20);
            $table->decimal('quantity_from', 12, 2);
            $table->decimal('quantity_to', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('binding_paper_count_settings');
    }
};
