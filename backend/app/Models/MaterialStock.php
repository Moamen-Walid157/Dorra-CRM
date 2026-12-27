<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MaterialStock extends Model
{
    protected $table = 'material_stocks';

    protected $fillable = [
        'product_material_id',
        'product_size_id',
        'client_id',
        'quantity',
        'min_alert_quantity',
        'label',
    ];

    protected $casts = [
        'product_material_id' => 'integer',
        'product_size_id' => 'integer',
        'client_id' => 'integer',
        'quantity' => 'integer',
        'min_alert_quantity' => 'integer',
    ];
}
