<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** تسعير الدبل فيس - لا يوجد نوع، فقط: المقاس، الكمية من، إلي، السعر */
    public function up(): void
    {
        Schema::table('double_face_pricing', function (Blueprint $table) {
            $table->dropForeign(['double_face_type_id']);
        });
        Schema::table('double_face_pricing', function (Blueprint $table) {
            $table->dropIndex(['double_face_type_id', 'size']);
            $table->dropColumn('double_face_type_id');
        });
        Schema::table('double_face_pricing', function (Blueprint $table) {
            $table->index('size');
        });
    }

    public function down(): void
    {
        Schema::table('double_face_pricing', function (Blueprint $table) {
            $table->dropIndex(['size']);
        });
        Schema::table('double_face_pricing', function (Blueprint $table) {
            $table->unsignedBigInteger('double_face_type_id')->after('id');
            $table->index(['double_face_type_id', 'size']);
            $table->foreign('double_face_type_id')->references('id')->on('double_face_types')->cascadeOnDelete();
        });
    }
};
