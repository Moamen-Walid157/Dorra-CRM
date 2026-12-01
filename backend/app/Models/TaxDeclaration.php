<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TaxDeclaration extends Model
{
    use HasFactory;

    protected $fillable = [
        'declaration_number',
        'tax_type',
        'filing_date',
        'period_start',
        'period_end',
        'taxable_amount',
        'tax_amount',
        'status',
        'notes',
    ];

    protected $casts = [
        'filing_date' => 'date',
        'period_start' => 'date',
        'period_end' => 'date',
        'taxable_amount' => 'decimal:2',
        'tax_amount' => 'decimal:2',
    ];
}

