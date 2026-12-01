<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * تسعير الطباعة العام: 6 tables (تسعير الطباعة، التصوير، الاسكان، برنت اند كت، طباعة حسب التغطية، كاتر بلوتر)
     */
    public function up(): void
    {
        // 1. تسعير الطباعة (Print pricing)
        Schema::create('general_print_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->string('color', 50)->nullable();
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });

        // 2. التصوير (Copy pricing)
        Schema::create('general_copy_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->string('color', 50)->nullable();
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });

        // 3. الاسكان (Scan pricing)
        Schema::create('general_scan_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->string('color', 50)->nullable();
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });

        // 4. برنت اند كت (Print and cut pricing)
        Schema::create('general_print_cut_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->string('color', 50)->nullable();
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->decimal('double_face_price', 12, 2)->nullable();
            $table->timestamps();
        });

        // 5. طباعة حسب التغطية (Coverage pricing)
        Schema::create('general_coverage_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->string('color', 50)->nullable();
            $table->string('coverage', 50);
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });

        // 6. كاتر بلوتر (Cutter plotter pricing)
        Schema::create('general_cutter_plotter_pricing', function (Blueprint $table) {
            $table->id();
            $table->string('size', 50);
            $table->unsignedInteger('from_qty');
            $table->unsignedInteger('to_qty');
            $table->decimal('price', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('general_print_pricing');
        Schema::dropIfExists('general_copy_pricing');
        Schema::dropIfExists('general_scan_pricing');
        Schema::dropIfExists('general_print_cut_pricing');
        Schema::dropIfExists('general_coverage_pricing');
        Schema::dropIfExists('general_cutter_plotter_pricing');
    }
};
