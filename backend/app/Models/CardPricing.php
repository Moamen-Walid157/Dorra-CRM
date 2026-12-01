<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CardPricing extends Model
{
    use HasFactory;

    protected $table = 'card_pricing';

    protected $fillable = [
        'card_type', 'material', 'sides',
        'quantity_from', 'quantity_to', 'price',
        'slovan_price', 'normal_cut_cost', 'angle_cut_cost', 'total',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
        'slovan_price' => 'decimal:2',
        'normal_cut_cost' => 'decimal:2',
        'angle_cut_cost' => 'decimal:2',
        'total' => 'decimal:2',
    ];
}
