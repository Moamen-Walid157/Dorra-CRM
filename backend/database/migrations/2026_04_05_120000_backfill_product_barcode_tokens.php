<?php

use App\Models\Product;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Assign 6-character barcode tokens to products that still use legacy values.
     */
    public function up(): void
    {
        Product::query()->orderBy('id')->chunk(100, function ($products) {
            foreach ($products as $product) {
                $bv = (string) ($product->barcode_value ?? '');
                if ($bv === '' || strlen($bv) !== 6 || str_starts_with($bv, 'DORRA-')) {
                    $product->barcode_value = Product::generateUniqueBarcodeToken();
                    $product->save();
                }
            }
        });
    }

    /**
     * Reverse migrations cannot restore previous barcode strings.
     */
    public function down(): void
    {
    }
};
