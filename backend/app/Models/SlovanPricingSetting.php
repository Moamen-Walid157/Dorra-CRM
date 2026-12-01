<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SlovanPricingSetting extends Model
{
    use HasFactory;

    protected $table = 'slovan_pricing_settings';

    protected $fillable = [
        'min_by_size',
        'min_per_meter',
    ];

    protected $casts = [
        'min_by_size' => 'decimal:2',
        'min_per_meter' => 'decimal:2',
    ];
}
