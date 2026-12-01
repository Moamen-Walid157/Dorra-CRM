<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hr_kpi_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_id')->constrained('hr_performance_reviews')->cascadeOnDelete();
            $table->foreignId('kpi_id')->constrained('hr_kpis')->cascadeOnDelete();
            $table->decimal('actual_value', 10, 2)->nullable();
            $table->decimal('score', 5, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hr_kpi_scores');
    }
};
