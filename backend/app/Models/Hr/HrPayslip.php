<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrPayslip extends Model
{
    use HasFactory;

    protected $table = 'hr_payslips';

    protected $fillable = ['employee_payroll_id', 'file_url', 'generated_at'];

    protected $casts = ['generated_at' => 'datetime'];

    public function employeePayroll()
    {
        return $this->belongsTo(HrEmployeePayroll::class, 'employee_payroll_id');
    }
}
