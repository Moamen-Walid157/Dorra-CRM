<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeePayroll extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_payroll';

    protected $fillable = [
        'payroll_month_id', 'employee_id', 'basic_salary', 'total_allowances',
        'total_deductions', 'social_insurance', 'tax_amount', 'net_salary',
        'working_days_in_month', 'actual_working_days', 'absent_days',
        'late_deduction_amount', 'overtime_addition_amount', 'rewards_total',
        'deductions_total', 'advances_deducted', 'notes',
    ];

    protected $casts = [
        'basic_salary' => 'decimal:2',
        'total_allowances' => 'decimal:2',
        'total_deductions' => 'decimal:2',
        'social_insurance' => 'decimal:2',
        'tax_amount' => 'decimal:2',
        'net_salary' => 'decimal:2',
        'late_deduction_amount' => 'decimal:2',
        'overtime_addition_amount' => 'decimal:2',
        'rewards_total' => 'decimal:2',
        'deductions_total' => 'decimal:2',
        'advances_deducted' => 'decimal:2',
    ];

    public function payrollMonth()
    {
        return $this->belongsTo(HrPayrollMonth::class, 'payroll_month_id');
    }

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function payslip()
    {
        return $this->hasOne(HrPayslip::class, 'employee_payroll_id');
    }
}
