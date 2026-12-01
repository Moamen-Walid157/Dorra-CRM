<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WastePricing extends Model
{
    use HasFactory;

    protected $table = 'waste_pricing';

    protected $fillable = [
        'size',
        'color',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
    ];
}
