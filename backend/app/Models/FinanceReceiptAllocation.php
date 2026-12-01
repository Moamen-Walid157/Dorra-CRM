<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinanceReceiptAllocation extends Model
{
    protected $fillable = [
        'receipt_id', 'allocatable_type', 'allocatable_id', 'amount', 'reversed_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'reversed_at' => 'datetime',
    ];

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(FinanceReceipt::class, 'receipt_id');
    }
}
