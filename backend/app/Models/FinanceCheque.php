<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinanceCheque extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'cheque_no', 'direction', 'bank_name', 'bank_branch', 'due_date', 'amount', 'currency',
        'status', 'safe_id', 'client_id', 'vendor_id', 'transaction_id', 'reminder_sent_at',
        'notes', 'created_by',
    ];

    protected $casts = [
        'due_date' => 'date',
        'amount' => 'decimal:2',
        'reminder_sent_at' => 'datetime',
    ];

    public function safe(): BelongsTo
    {
        return $this->belongsTo(Safe::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'transaction_id');
    }
}
