<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServicesPricing extends Model
{
    use HasFactory;

    protected $table = 'services_pricing';

    protected $fillable = [
        'group_name', 'service_name',
        'quantity_from', 'quantity_to', 'price',
    ];

    protected $casts = [
        'quantity_from' => 'integer',
        'quantity_to' => 'integer',
        'price' => 'decimal:2',
    ];
}
