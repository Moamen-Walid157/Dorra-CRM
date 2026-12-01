<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hr_kpis', function (Blueprint $table) {
            $table->id();
            $table->string('kpi_name');
            $table->text('description')->nullable();
            $table->string('unit')->nullable();
            $table->decimal('target_value', 10, 2)->nullable();
            $table->integer('weight')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hr_kpis');
    }
};
