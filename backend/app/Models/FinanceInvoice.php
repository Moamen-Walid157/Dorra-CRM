<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceInvoice extends Model
{
    use HasFactory;

    protected $table = 'finance_invoices';

    protected $fillable = [
        'invoice_number',
        'from_name',
        'from_address',
        'from_phone',
        'from_email',
        'from_tax_id',
        'to_name',
        'to_address',
        'to_phone',
        'to_email',
        'to_tax_id',
        'date',
        'due_date',
        'currency',
        'items',
        'subtotal',
        'tax',
        'discount',
        'total',
        'status',
        'client_id',
        'paid_amount',
        'payment_status',
        'notes',
        'legal_points',
    ];

    protected $casts = [
        'items' => 'array',
        'subtotal' => 'decimal:2',
        'tax' => 'decimal:2',
        'discount' => 'decimal:2',
        'total' => 'decimal:2',
        'paid_amount' => 'decimal:2',
        'date' => 'date',
        'due_date' => 'date',
    ];
}

