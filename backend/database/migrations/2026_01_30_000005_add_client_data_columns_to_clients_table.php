<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->string('code', 50)->nullable()->after('id');
            $table->string('mobile', 20)->nullable()->after('phone');
            $table->foreignId('client_segment_id')->nullable()->constrained('client_segments')->nullOnDelete()->after('company');
            $table->decimal('discount_percentage', 5, 2)->default(0)->after('client_segment_id');
            $table->boolean('has_contract')->default(false)->after('discount_percentage');
            $table->string('price_list')->nullable()->after('has_contract');
            $table->foreignId('student_faculty_id')->nullable()->constrained('student_faculties')->nullOnDelete()->after('price_list');
            $table->string('classification', 10)->nullable()->after('student_faculty_id'); // A, B, C, D
            $table->string('degree')->nullable()->after('classification');
            $table->foreignId('how_know_us_id')->nullable()->constrained('how_know_us')->nullOnDelete()->after('degree');
            $table->decimal('balance', 15, 2)->default(0)->after('how_know_us_id');
            $table->string('seller')->nullable()->after('balance');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropForeign(['client_segment_id']);
            $table->dropForeign(['student_faculty_id']);
            $table->dropForeign(['how_know_us_id']);
            $table->dropColumn([
                'code', 'mobile', 'client_segment_id', 'discount_percentage',
                'has_contract', 'price_list', 'student_faculty_id', 'classification',
                'degree', 'how_know_us_id', 'balance', 'seller',
            ]);
        });
    }
};
