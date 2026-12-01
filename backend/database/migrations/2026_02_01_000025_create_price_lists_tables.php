<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** قوائم الأسعار وتعديل الأسعار - انشاء قائمة أسعار خاصة / فارغة */
    public function up(): void
    {
        Schema::create('price_lists', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->string('type', 20)->default('special'); // special | empty
            $table->timestamps();
        });

        Schema::create('price_list_data', function (Blueprint $table) {
            $table->id();
            $table->foreignId('price_list_id')->constrained('price_lists')->cascadeOnDelete();
            $table->string('category', 50); // print, copy, scan, slovan, bcard, folder, services, binding
            $table->json('data')->nullable(); // array of row objects
            $table->timestamps();
            $table->unique(['price_list_id', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('price_list_data');
        Schema::dropIfExists('price_lists');
    }
};
