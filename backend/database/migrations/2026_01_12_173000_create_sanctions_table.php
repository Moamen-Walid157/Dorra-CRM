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
        Schema::create('sanctions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->onDelete('cascade');
            $table->string('type'); // behavior_sanction, attendance_sanction
            $table->string('sanction_type'); // e.g., "إنذار", "خصم"
            $table->decimal('amount', 10, 2)->nullable();
            $table->text('reason');
            $table->date('date');
            $table->enum('status', ['pending', 'approved', 'applied'])->default('pending');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sanctions');
    }
};

