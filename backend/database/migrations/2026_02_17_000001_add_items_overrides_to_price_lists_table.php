<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * قوائم الاسعار: تخزين اسعار البنود داخل القائمة فقط (لا يغيّر السعر الأساسي للبند).
 * items_overrides = { "material_1": "10", "print_2": "5", "product_3": "20" }
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('price_lists', function (Blueprint $table) {
            $table->json('items_overrides')->nullable()->after('type');
        });
    }

    public function down(): void
    {
        Schema::table('price_lists', function (Blueprint $table) {
            $table->dropColumn('items_overrides');
        });
    }
};
