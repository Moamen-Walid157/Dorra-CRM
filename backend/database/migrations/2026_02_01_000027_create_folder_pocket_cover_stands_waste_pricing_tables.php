<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * تسعير الطباعة الخاص: جيب الفولدر، الأغلفة، ماكينات الاستاندات، الاستاندات، هدر الطباعة
     */
    public function up(): void
    {
        // 1. جيب الفولدر (Folder Pocket)
        Schema::create('folder_pocket_pricing', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('pocket_count')->default(1); // 1 or 2
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });

        // 2. الأغلفة (Cover)
        Schema::create('cover_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('material', 100);
            $table->string('size', 100);
            $table->string('color', 100);
            $table->string('print_face', 50)->default('وجه واحد');
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('price', 12, 2);
            $table->decimal('slovan_price', 12, 2)->default(0);
            $table->unsignedBigInteger('slovan_type_id')->nullable();
            $table->decimal('total', 12, 2)->default(0);
            $table->timestamps();
        });

        // 3. ماكينات الاستاندات (Stands Machines)
        Schema::create('stands_machines_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('rollup_type', 50); // رول اب، بوب اب، اكس بانر
            $table->string('size', 100);
            $table->decimal('price', 12, 2);
            $table->decimal('install_price', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->timestamps();
        });

        // 4. الاستاندات (Roll-up Stands)
        Schema::create('roll_up_stands_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('rollup_type', 50);
            $table->string('material', 100);
            $table->string('size', 100);
            $table->decimal('stand_price', 12, 2)->default(0);
            $table->decimal('install_price', 12, 2)->default(0);
            $table->decimal('material_price', 12, 2)->default(0);
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('print_price', 12, 2);
            $table->decimal('total', 12, 2)->default(0);
            $table->timestamps();
        });

        // 5. هدر الطباعة (Waste)
        Schema::create('waste_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 100);
            $table->string('color', 100);
            $table->unsignedInteger('quantity_from');
            $table->unsignedInteger('quantity_to');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('folder_pocket_pricing');
        Schema::dropIfExists('cover_pricing');
        Schema::dropIfExists('stands_machines_pricing');
        Schema::dropIfExists('roll_up_stands_pricing');
        Schema::dropIfExists('waste_pricing');
    }
};
