<?php

namespace App\Models;

use App\Exceptions\FinanceException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SafeTransaction extends Model
{
    protected $fillable = [
        'transaction_no', 'safe_id', 'type', 'direction', 'amount', 'currency', 'exchange_rate',
        'balance_before', 'balance_after', 'transaction_date', 'description', 'category_id',
        'reference_type', 'reference_id', 'payment_method', 'counterparty_type', 'counterparty_id',
        'counterparty_name', 'attachments', 'status', 'rejection_reason', 'reversal_reason',
        'created_by', 'approved_by', 'approved_at', 'reversed_by', 'reversed_at', 'reversal_of_id',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'exchange_rate' => 'decimal:6',
        'balance_before' => 'decimal:2',
        'balance_after' => 'decimal:2',
        'transaction_date' => 'date',
        'attachments' => 'array',
        'approved_at' => 'datetime',
        'reversed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::updating(function (SafeTransaction $tx) {
            $original = $tx->getOriginal('status');
            if (! in_array($original, ['posted', 'reversed'], true)) {
                return;
            }
            if ($original === 'reversed') {
                throw new FinanceException('لا يمكن تعديل حركة معكوسة', 422, 'immutable_transaction');
            }
            $allowed = ['status', 'reversed_by', 'reversed_at', 'reversal_reason', 'updated_at'];
            $blocked = array_diff(array_keys($tx->getDirty()), $allowed);
            if ($blocked !== []) {
                throw new FinanceException('لا يمكن تعديل حركة مرحّلة. التصحيح يتم بقيد عكسي', 422, 'immutable_transaction');
            }
            if ($tx->isDirty('status') && $tx->status !== 'reversed') {
                throw new FinanceException('الحركة المرحّلة لا تنتقل إلا إلى حالة معكوسة', 422, 'immutable_transaction');
            }
        });

        static::deleting(function () {
            throw new FinanceException('لا يمكن حذف قيود دفتر الخزينة', 422, 'immutable_transaction');
        });
    }

    public function safe(): BelongsTo
    {
        return $this->belongsTo(Safe::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(FinanceCategory::class, 'category_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function reversalOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reversal_of_id');
    }
}
