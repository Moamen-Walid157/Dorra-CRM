<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceCashTransaction extends Model
{
    use HasFactory;

    protected $table = 'finance_cash_transactions';

    protected $fillable = [
        'type',
        'amount',
        'date',
        'category',
        'description',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'date' => 'date',
    ];
}

