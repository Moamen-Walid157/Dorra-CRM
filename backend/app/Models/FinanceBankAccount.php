<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceBankAccount extends Model
{
    use HasFactory;

    protected $table = 'finance_bank_accounts';

    protected $fillable = [
        'bank_name',
        'account_number',
        'account_type',
        'balance',
        'currency',
        'date',
        'description',
    ];

    protected $casts = [
        'balance' => 'decimal:2',
        'date' => 'date',
    ];
}

