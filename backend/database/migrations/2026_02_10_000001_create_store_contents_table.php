<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * محتويات المخازن: totals per فرخ type and product size (from مقاسات الخامات).
     */
    public function up(): void
    {
        Schema::create('store_contents', function (Blueprint $table) {
            $table->id();
            $table->string('farkh_type', 50); // geer-88-66, kamel-70-100, teba-geer-80-60
            $table->unsignedBigInteger('product_size_id');
            $table->unsignedInteger('quantity')->default(0);
            $table->timestamps();

            $table->unique(['farkh_type', 'product_size_id']);
            $table->foreign('product_size_id')->references('id')->on('product_sizes')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('store_contents');
    }
};
