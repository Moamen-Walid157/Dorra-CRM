<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceVendor extends Model
{
    use HasFactory;

    protected $table = 'finance_vendors';

    protected $fillable = [
        'name',
        'company',
        'tax_id',
        'email',
        'phone',
    ];
}

