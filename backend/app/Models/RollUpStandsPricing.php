<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RollUpStandsPricing extends Model
{
    use HasFactory;

    protected $table = 'roll_up_stands_pricing';

    protected $fillable = [
        'rollup_type',
        'material',
        'size',
        'stand_price',
        'install_price',
        'material_price',
        'quantity_from',
        'quantity_to',
        'print_price',
        'total',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'stand_price' => 'decimal:2',
        'install_price' => 'decimal:2',
        'material_price' => 'decimal:2',
        'print_price' => 'decimal:2',
        'total' => 'decimal:2',
    ];
}
