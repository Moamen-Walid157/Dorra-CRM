<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_sizes', function (Blueprint $table) {
            $table->string('count_from_a3', 20)->nullable()->after('name');
            $table->string('length_m', 20)->nullable()->after('count_from_a3');
            $table->string('width_m', 20)->nullable()->after('length_m');
            $table->unsignedInteger('sort_order')->nullable()->after('width_m');
            $table->boolean('deduct_from_roll')->default(false)->after('sort_order');
        });
    }

    public function down(): void
    {
        Schema::table('product_sizes', function (Blueprint $table) {
            $table->dropColumn(['count_from_a3', 'length_m', 'width_m', 'sort_order', 'deduct_from_roll']);
        });
    }
};
