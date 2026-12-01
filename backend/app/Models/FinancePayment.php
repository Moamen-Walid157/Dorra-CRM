<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class FinancePayment extends Model
{
    use SoftDeletes;

    protected $table = 'finance_payments';

    protected $fillable = [
        'payment_no', 'safe_id', 'payee_type', 'payee_id', 'payee_name', 'vendor_id',
        'employee_id', 'client_id', 'work_order_id', 'supplier_bill_id', 'category_id',
        'amount', 'currency', 'exchange_rate', 'payment_date', 'payment_method', 'description',
        'status', 'attachments', 'transaction_id', 'created_by', 'approved_by', 'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'exchange_rate' => 'decimal:6',
        'payment_date' => 'date',
        'attachments' => 'array',
        'approved_at' => 'datetime',
    ];

    public function safe(): BelongsTo
    {
        return $this->belongsTo(Safe::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(SafeTransaction::class, 'transaction_id');
    }

    public function bill(): BelongsTo
    {
        return $this->belongsTo(FinanceSupplierBill::class, 'supplier_bill_id');
    }

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }
}
