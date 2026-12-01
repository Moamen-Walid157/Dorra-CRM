<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Service extends Model
{
    protected $fillable = ['service_group_id', 'name', 'value', 'sort_order', 'price', 'pin_price'];

    protected $casts = [
        'price' => 'decimal:2',
        'pin_price' => 'boolean',
    ];

    public function serviceGroup(): BelongsTo
    {
        return $this->belongsTo(ServiceGroup::class, 'service_group_id');
    }
}
