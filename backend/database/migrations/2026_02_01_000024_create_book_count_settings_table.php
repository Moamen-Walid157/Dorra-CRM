<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** كميات الدفاتر والنوت بوك - إعدادات التجليد */
    public function up(): void
    {
        Schema::create('book_count_settings', function (Blueprint $table) {
            $table->id();
            $table->string('book_type', 20);
            $table->string('book_count', 50);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_count_settings');
    }
};
