<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkOrderStockLine extends Model
{
    protected $fillable = [
        'work_order_id',
        'stock_type',
        'stock_id',
        'quantity',
        'returned_at',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'returned_at' => 'datetime',
    ];

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }
}
