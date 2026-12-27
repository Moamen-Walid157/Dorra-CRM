<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('material_stocks')) {
            Schema::create('material_stocks', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('product_material_id');
                $table->unsignedBigInteger('product_size_id')->default(0);
                // 0 = company stock; otherwise the owning client.
                $table->unsignedBigInteger('client_id')->default(0);
                $table->unsignedInteger('quantity')->default(0);
                $table->unsignedInteger('min_alert_quantity')->default(20);
                $table->string('label', 500)->nullable();
                $table->timestamps();

                $table->unique(
                    ['product_material_id', 'product_size_id', 'client_id'],
                    'material_stocks_material_size_client_unique'
                );
            });
        }

        if (! Schema::hasTable('material_stock_legacy_links')) {
            Schema::create('material_stock_legacy_links', function (Blueprint $table) {
                $table->id();
                $table->string('legacy_type', 32);
                $table->unsignedBigInteger('legacy_id');
                $table->unsignedBigInteger('material_stock_id')->nullable();
                $table->timestamps();
                $table->unique(['legacy_type', 'legacy_id'], 'material_stock_legacy_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('material_stock_legacy_links');
        Schema::dropIfExists('material_stocks');
    }
};
