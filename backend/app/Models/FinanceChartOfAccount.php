<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceChartOfAccount extends Model
{
    use HasFactory;

    protected $table = 'finance_chart_of_accounts';

    protected $fillable = [
        'account_code',
        'account_name',
        'account_type',
        'parent_account',
        'balance',
        'date',
        'description',
    ];

    protected $casts = [
        'balance' => 'decimal:2',
        'date' => 'date',
    ];
}

