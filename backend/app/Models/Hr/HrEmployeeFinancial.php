<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeeFinancial extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_financials';

    protected $fillable = [
        'employee_id', 'basic_salary', 'currency', 'bank_name',
        'account_number', 'iban', 'social_insurance_number', 'tax_number',
    ];

    protected $casts = [
        'basic_salary' => 'decimal:2',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }
}
