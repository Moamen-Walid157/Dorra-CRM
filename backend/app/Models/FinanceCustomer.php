<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class FinanceCustomer extends Model
{
    use HasFactory;

    protected $table = 'finance_customers';

    protected $fillable = [
        'name',
        'company',
        'tax_id',
        'email',
        'phone',
    ];
}

