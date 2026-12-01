<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SafeClosing extends Model
{
    protected $fillable = [
        'closing_no', 'safe_id', 'business_date', 'shift_label', 'expected_balance',
        'actual_balance', 'difference', 'reason', 'denominations', 'status',
        'closed_by', 'approved_by', 'approved_at', 'adjustment_transaction_id',
        'reopened_by', 'reopened_at', 'reopen_reason',
    ];

    protected $casts = [
        'business_date' => 'date',
        'expected_balance' => 'decimal:2',
        'actual_balance' => 'decimal:2',
        'difference' => 'decimal:2',
        'denominations' => 'array',
        'approved_at' => 'datetime',
        'reopened_at' => 'datetime',
    ];

    public function safe(): BelongsTo
    {
        return $this->belongsTo(Safe::class);
    }

    public function adjustment(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'adjustment_transaction_id');
    }
}
