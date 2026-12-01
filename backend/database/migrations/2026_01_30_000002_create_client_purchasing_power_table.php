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
        Schema::create('client_purchasing_power', function (Blueprint $table) {
            $table->id();
            $table->string('classification');       // التصنيف
            $table->decimal('amount_from', 15, 2);  // المبلغ من
            $table->decimal('amount_to', 15, 2);   // المبلغ إلي
            $table->decimal('discount_percentage', 5, 2)->default(0); // نسبة الخصم
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('client_purchasing_power');
    }
};
