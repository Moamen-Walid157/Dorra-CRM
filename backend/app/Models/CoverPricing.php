<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CoverPricing extends Model
{
    use HasFactory;

    protected $table = 'cover_pricing';

    protected $fillable = [
        'material',
        'size',
        'color',
        'print_face',
        'quantity_from',
        'quantity_to',
        'price',
        'slovan_price',
        'slovan_type_id',
        'total',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
        'slovan_price' => 'decimal:2',
        'total' => 'decimal:2',
    ];
}
