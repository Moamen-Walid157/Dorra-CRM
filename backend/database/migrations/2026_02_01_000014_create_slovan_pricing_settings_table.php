<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * قيمة الحد الأدنى بالجنيه - تسعير السلوفان (single row)
     */
    public function up(): void
    {
        Schema::create('slovan_pricing_settings', function (Blueprint $table) {
            $table->id();
            $table->decimal('min_by_size', 12, 2)->default(0);
            $table->decimal('min_per_meter', 12, 2)->default(0);
            $table->timestamps();
        });

        // One row for global settings
        DB::table('slovan_pricing_settings')->insert([
            'min_by_size' => 0,
            'min_per_meter' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('slovan_pricing_settings');
    }
};
