<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('value', 50)->unique()->comment('e.g. 28 for طباعة ID');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_group_id')->constrained('service_groups')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('value', 50)->comment('e.g. 1018 for طباعة وجه واحد');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->unique(['service_group_id', 'value']);
        });

        Schema::create('service_settings_history', function (Blueprint $table) {
            $table->id();
            $table->string('entity_type', 30); // group, service, pricing
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->string('action', 20); // created, updated, deleted
            $table->json('old_data')->nullable();
            $table->json('new_data')->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_settings_history');
        Schema::dropIfExists('services');
        Schema::dropIfExists('service_groups');
    }
};
