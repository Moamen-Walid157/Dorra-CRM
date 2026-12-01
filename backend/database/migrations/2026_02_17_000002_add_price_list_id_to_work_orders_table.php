<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * أمر الشغل: خيار استخدام قائمة اسعار محددة لتسعير البنود (اختياري).
 * عند التعيين: تطبق اسعار القائمة على البنود في هذا الامر فقط — لا تغيّر السعر الأساسي لأي بند.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->foreignId('price_list_id')->nullable()->after('service_option')->constrained('price_lists')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('work_orders', function (Blueprint $table) {
            $table->dropForeign(['price_list_id']);
        });
    }
};
