<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrPayrollMonth extends Model
{
    use HasFactory;

    protected $table = 'hr_payroll_months';

    protected $fillable = ['month', 'year', 'status', 'processed_by', 'approved_by'];

    protected $casts = ['month' => 'integer', 'year' => 'integer'];

    public function employeePayrolls()
    {
        return $this->hasMany(HrEmployeePayroll::class, 'payroll_month_id');
    }

    public function processedBy()
    {
        return $this->belongsTo(User::class, 'processed_by');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
