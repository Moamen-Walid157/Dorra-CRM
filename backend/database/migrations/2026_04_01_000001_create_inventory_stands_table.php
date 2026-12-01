<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_stands', function (Blueprint $table) {
            $table->id();
            $table->string('name', 255)->unique();
            $table->enum('type', ['main', 'machine']);
            $table->string('machine_name', 100)->nullable();
            $table->unsignedTinyInteger('rows')->default(5);
            $table->unsignedTinyInteger('columns')->default(5);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_stands');
    }
};

