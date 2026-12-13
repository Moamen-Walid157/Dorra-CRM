<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Allow the same material name with different weights (flat variants).
 * Uniqueness of name+weight is enforced in ProductMaterialController.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('product_materials')) {
            return;
        }

        Schema::table('product_materials', function (Blueprint $table) {
            // Drop legacy unique-on-name so "كوشيه 80" + "كوشيه 120" can coexist.
            try {
                $table->dropUnique('product_materials_name_unique');
            } catch (\Throwable) {
                // Index may already be gone on some environments.
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('product_materials')) {
            return;
        }

        Schema::table('product_materials', function (Blueprint $table) {
            $table->unique('name', 'product_materials_name_unique');
        });
    }
};
