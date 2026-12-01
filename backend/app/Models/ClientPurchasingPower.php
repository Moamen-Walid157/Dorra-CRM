<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ClientPurchasingPower extends Model
{
    use HasFactory;

    protected $table = 'client_purchasing_power';

    protected $fillable = [
        'classification',
        'amount_from',
        'amount_to',
        'discount_percentage',
    ];

    protected $casts = [
        'amount_from' => 'decimal:2',
        'amount_to' => 'decimal:2',
        'discount_percentage' => 'decimal:2',
    ];
}
