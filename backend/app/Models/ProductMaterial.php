<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductMaterial extends Model
{
    use HasFactory;

    protected $table = 'product_materials';

    protected $fillable = [
        'name',
        'material_type',
        'selected_sizes',
        'print_types',
        'colors',
        'double_face',
        'extra_options',
        'price',
        'weight_grams',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'selected_sizes' => 'array',
        'print_types' => 'array',
        'colors' => 'array',
        'extra_options' => 'array',
        'double_face' => 'boolean',
    ];
}
