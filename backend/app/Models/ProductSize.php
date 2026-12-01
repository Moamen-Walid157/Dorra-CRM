<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductSize extends Model
{
    use HasFactory;

    protected $table = 'product_sizes';

    protected $fillable = [
        'name',
        'farkh_type',
        'count_from_a3',
        'length_m',
        'width_m',
        'sort_order',
        'deduct_from_roll',
        'price',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'deduct_from_roll' => 'boolean',
    ];
}
