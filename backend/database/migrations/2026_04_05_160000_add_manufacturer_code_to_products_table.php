<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('manufacturer_code', 120)->nullable()->after('barcode_value');
        });
        Schema::table('products', function (Blueprint $table) {
            $table->unique('manufacturer_code');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique(['manufacturer_code']);
            $table->dropColumn('manufacturer_code');
        });
    }
};
