<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FolderPocketPricing extends Model
{
    use HasFactory;

    protected $table = 'folder_pocket_pricing';

    protected $fillable = [
        'pocket_count',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    protected $casts = [
        'pocket_count' => 'integer',
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
    ];
}
