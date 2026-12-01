<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DoubleFacePricing extends Model
{
    use HasFactory;

    protected $table = 'double_face_pricing';

    protected $fillable = [
        'size',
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
