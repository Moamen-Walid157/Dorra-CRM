<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use HasFactory;

    protected $table = 'products';

    protected $fillable = [
        'name',
        'specifications',
        'materials',
        'sizes',
        'covers',
        'binding',
        'slovan',
        'rig',
        'production_steps_order',
        'parts',
        'assembly',
        'printer_group',
        'min_quantity',
        'product_unit',
        'status',
        'total_price',
        'can_edit_price',
        'notes',
        'barcode_value',
        'manufacturer_code',
    ];

    protected $casts = [
        'specifications' => 'array',
        'materials' => 'array',
        'sizes' => 'array',
        'covers' => 'array',
        'binding' => 'array',
        'slovan' => 'array',
        'rig' => 'array',
        'production_steps_order' => 'array',
        'parts' => 'array',
        'assembly' => 'array',
        'min_quantity' => 'integer',
        'total_price' => 'decimal:2',
        'can_edit_price' => 'boolean',
    ];

    /**
     * 6-digit numeric token (CODE128 / scanners).
     */
    public static function generateUniqueBarcodeToken(): string
    {
        do {
            $token = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        } while (static::query()->where('barcode_value', $token)->exists());

        return $token;
    }
}

