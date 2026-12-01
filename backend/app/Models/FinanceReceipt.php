<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceReceipt extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'receipt_no', 'safe_id', 'client_id', 'amount', 'credit_amount', 'funding', 'currency',
        'exchange_rate', 'receipt_date', 'payment_method', 'description', 'status', 'attachments',
        'transaction_id', 'created_by', 'approved_by', 'approved_at', 'rejection_reason',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'credit_amount' => 'decimal:2',
        'exchange_rate' => 'decimal:6',
        'receipt_date' => 'date',
        'attachments' => 'array',
        'approved_at' => 'datetime',
    ];

    public function safe(): BelongsTo
    {
        return $this->belongsTo(Safe::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'transaction_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(FinanceReceiptAllocation::class, 'receipt_id');
    }
}
