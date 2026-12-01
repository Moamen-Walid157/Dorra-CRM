<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SafeTransfer extends Model
{
    protected $fillable = [
        'transfer_no', 'from_safe_id', 'to_safe_id', 'amount', 'currency', 'exchange_rate',
        'destination_amount', 'destination_currency', 'notes', 'status', 'requires_confirmation',
        'created_by', 'received_by', 'received_at', 'rejected_reason',
        'out_transaction_id', 'in_transaction_id',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'exchange_rate' => 'decimal:6',
        'destination_amount' => 'decimal:2',
        'requires_confirmation' => 'boolean',
        'received_at' => 'datetime',
    ];

    public function fromSafe(): BelongsTo
    {
        return $this->belongsTo(Safe::class, 'from_safe_id');
    }

    public function toSafe(): BelongsTo
    {
        return $this->belongsTo(Safe::class, 'to_safe_id');
    }

    public function outTransaction(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'out_transaction_id');
    }

    public function inTransaction(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'in_transaction_id');
    }
}
