<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CoverSizePricing extends Model
{
    use HasFactory;

    protected $table = 'cover_size_pricing';

    protected $fillable = [
        'size_id',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    protected $casts = [
        'quantity_from' => 'decimal:2',
        'quantity_to' => 'decimal:2',
        'price' => 'decimal:2',
    ];
}
