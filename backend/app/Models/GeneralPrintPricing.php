<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class GeneralPrintPricing extends Model
{
    use HasFactory;

    protected $table = 'general_print_pricing';

    protected $fillable = ['size', 'color', 'from_qty', 'to_qty', 'price'];

    protected $casts = [
        'from_qty' => 'integer',
        'to_qty' => 'integer',
        'price' => 'decimal:2',
    ];
}
