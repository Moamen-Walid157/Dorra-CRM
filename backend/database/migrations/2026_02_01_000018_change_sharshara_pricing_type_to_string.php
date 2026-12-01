<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير الشرشرة - النوع ثابت: تذاكر، ايصالات، فواتير، أوامر شغل، روشتات (22,23,25,26,24) */
    public function up(): void
    {
        Schema::table('sharshara_pricing', function (Blueprint $table) {
            $table->dropForeign(['sharshara_type_id']);
        });
        Schema::table('sharshara_pricing', function (Blueprint $table) {
            $table->dropIndex(['sharshara_type_id', 'size']);
            $table->dropColumn('sharshara_type_id');
        });
        Schema::table('sharshara_pricing', function (Blueprint $table) {
            $table->string('type', 20)->after('id'); // 22, 23, 25, 26, 24
            $table->index(['type', 'size']);
        });
    }

    public function down(): void
    {
        Schema::table('sharshara_pricing', function (Blueprint $table) {
            $table->dropIndex(['type', 'size']);
            $table->dropColumn('type');
        });
        Schema::table('sharshara_pricing', function (Blueprint $table) {
            $table->unsignedBigInteger('sharshara_type_id')->after('id');
            $table->index(['sharshara_type_id', 'size']);
            $table->foreign('sharshara_type_id')->references('id')->on('sharshara_types')->cascadeOnDelete();
        });
    }
};
