<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FolderPricing extends Model
{
    use HasFactory;

    protected $table = 'folder_pricing';

    protected $fillable = [
        'material', 'size', 'fold_type',
        'quantity_from', 'quantity_to', 'sides',
        'price', 'slovan_price', 'fold_price', 'total',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
        'slovan_price' => 'decimal:2',
        'fold_price' => 'decimal:2',
        'total' => 'decimal:2',
    ];
}
