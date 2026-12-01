<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Replace non–6-digit tokens with 6-digit numeric tokens.
     */
    public function up(): void
    {
        Product::query()->orderBy('id')->chunk(100, function ($products) {
            foreach ($products as $product) {
                $bv = (string) ($product->barcode_value ?? '');
                if ($bv === '' || ! preg_match('/^\d{6}$/', $bv)) {
                    $product->barcode_value = Product::generateUniqueBarcodeToken();
                    $product->save();
                }
            }
        });
    }

    public function down(): void
    {
    }
};
