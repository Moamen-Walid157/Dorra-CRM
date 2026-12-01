<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * تسعير الكروت الشخصية، الفولدر، الخدمات (لصفحة تعديل جميع الأسعار)
     */
    public function up(): void
    {
        // 1. تسعير الكروت الشخصية (Card pricing)
        Schema::create('card_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('card_type', 100);
            $table->string('material', 100);
            $table->string('sides', 50);
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('price', 12, 2);
            $table->decimal('slovan_price', 12, 2)->default(0);
            $table->decimal('normal_cut_cost', 12, 2)->default(0);
            $table->decimal('angle_cut_cost', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->timestamps();
        });

        // 2. تسعير الفولدر (Folder pricing)
        Schema::create('folder_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('material', 100);
            $table->string('size', 100);
            $table->string('fold_type', 100);
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->string('sides', 50);
            $table->decimal('price', 12, 2);
            $table->decimal('slovan_price', 12, 2)->default(0);
            $table->decimal('fold_price', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->timestamps();
        });

        // 3. تسعير الخدمات (Services pricing)
        Schema::create('services_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('group_name', 150);
            $table->string('service_name', 150);
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('card_pricing');
        Schema::dropIfExists('folder_pricing');
        Schema::dropIfExists('services_pricing');
    }
};
