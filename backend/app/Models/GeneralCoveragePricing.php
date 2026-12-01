<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class GeneralCoveragePricing extends Model
{
    use HasFactory;

    protected $table = 'general_coverage_pricing';

    protected $fillable = ['size', 'color', 'coverage', 'from_qty', 'to_qty', 'price'];

    protected $casts = [
        'from_qty' => 'integer',
        'to_qty' => 'integer',
        'price' => 'decimal:2',
    ];
}
