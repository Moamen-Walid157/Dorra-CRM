<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StandsMachinesPricing extends Model
{
    use HasFactory;

    protected $table = 'stands_machines_pricing';

    protected $fillable = [
        'rollup_type',
        'size',
        'price',
        'install_price',
        'total',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'install_price' => 'decimal:2',
        'total' => 'decimal:2',
    ];
}
