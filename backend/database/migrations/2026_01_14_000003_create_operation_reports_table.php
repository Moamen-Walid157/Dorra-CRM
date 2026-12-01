<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('operation_reports', function (Blueprint $table) {
            $table->id();
            $table->string('report_number')->unique();
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('operation_id')->nullable()->constrained('operations')->onDelete('set null');
            $table->string('report_type')->default('general'); // general, performance, quality, etc.
            $table->date('report_date');
            $table->json('data')->nullable(); // Store additional report data
            $table->enum('status', ['draft', 'submitted', 'approved', 'rejected'])->default('draft');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('operation_reports');
    }
};

