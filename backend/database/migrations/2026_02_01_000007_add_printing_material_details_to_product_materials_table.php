<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_materials', function (Blueprint $table) {
            $table->json('selected_sizes')->nullable()->after('material_type');
            $table->json('print_types')->nullable()->after('selected_sizes');
            $table->json('colors')->nullable()->after('print_types');
            $table->boolean('double_face')->default(false)->after('colors');
            $table->json('extra_options')->nullable()->after('double_face');
        });
    }

    public function down(): void
    {
        Schema::table('product_materials', function (Blueprint $table) {
            $table->dropColumn([
                'selected_sizes',
                'print_types',
                'colors',
                'double_face',
                'extra_options',
            ]);
        });
    }
};
