<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * مخازن الشركة (company) vs مخازن العملاء (client): add store_type and optional client_id.
     */
    public function up(): void
    {
        if (!Schema::hasColumn('store_contents', 'store_type')) {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->string('store_type', 20)->default('company')->after('id');
                $table->unsignedBigInteger('client_id')->default(0)->after('store_type');
            });
        }

        try {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->dropForeign(['client_id']);
            });
        } catch (\Throwable $e) {
            // no FK or already dropped
        }
        \DB::table('store_contents')->update(['store_type' => 'company', 'client_id' => 0]);
        if (Schema::hasColumn('store_contents', 'client_id')) {
            \DB::statement('ALTER TABLE store_contents MODIFY client_id BIGINT UNSIGNED NOT NULL DEFAULT 0');
        }

        try {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->dropUnique(['farkh_type', 'product_size_id']);
            });
        } catch (\Throwable $e) {
            // already dropped
        }
        if (Schema::hasColumn('store_contents', 'client_id')) {
            Schema::table('store_contents', function (Blueprint $table) {
                $table->unique(['farkh_type', 'product_size_id', 'store_type', 'client_id'], 'store_contents_farkh_size_type_client_unique');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('store_contents', function (Blueprint $table) {
            $table->dropUnique('store_contents_farkh_size_type_client_unique');
            $table->unique(['farkh_type', 'product_size_id']);
            $table->dropColumn(['store_type', 'client_id']);
        });
    }
};

