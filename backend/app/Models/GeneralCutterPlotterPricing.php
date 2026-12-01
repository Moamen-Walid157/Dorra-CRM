<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class GeneralCutterPlotterPricing extends Model
{
    use HasFactory;

    protected $table = 'general_cutter_plotter_pricing';

    protected $fillable = ['size', 'from_qty', 'to_qty', 'price'];

    protected $casts = [
        'from_qty' => 'integer',
        'to_qty' => 'integer',
        'price' => 'decimal:2',
    ];
}
