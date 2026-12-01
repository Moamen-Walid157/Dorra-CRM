<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientCollectionDue extends Model
{
    protected $table = 'client_collection_dues';

    protected $fillable = [
        'client_id',
        'work_order_id',
        'amount',
        'order_total',
        'balance_before',
        'balance_after',
        'status',
        'urgency',
        'approved_by',
        'notes',
        'collected_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'order_total' => 'decimal:2',
        'balance_before' => 'decimal:2',
        'balance_after' => 'decimal:2',
        'collected_at' => 'datetime',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
