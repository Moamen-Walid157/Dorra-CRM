<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployee extends Model
{
    use HasFactory;

    protected $table = 'hr_employees';

    protected $fillable = [
        'employee_code', 'first_name', 'last_name', 'national_id', 'birth_date',
        'gender', 'nationality', 'phone', 'personal_email', 'address',
        'profile_photo', 'hire_date', 'status', 'user_id',
    ];

    protected $casts = [
        'birth_date' => 'date',
        'hire_date' => 'date',
    ];

    public function getFullNameAttribute(): string
    {
        return $this->first_name . ' ' . $this->last_name;
    }

    public function currentPosition()
    {
        return $this->hasOne(HrEmployeePosition::class, 'employee_id')->where('is_current', true);
    }

    public function positions()
    {
        return $this->hasMany(HrEmployeePosition::class, 'employee_id');
    }

    public function financials()
    {
        return $this->hasOne(HrEmployeeFinancial::class, 'employee_id');
    }

    public function contracts()
    {
        return $this->hasMany(HrEmployeeContract::class, 'employee_id');
    }

    public function history()
    {
        return $this->hasMany(HrEmployeeHistory::class, 'employee_id');
    }

    public function shifts()
    {
        return $this->hasMany(HrEmployeeShift::class, 'employee_id');
    }

    public function currentShift()
    {
        return $this->hasOne(HrEmployeeShift::class, 'employee_id')->where('is_current', true)->with('shift');
    }

    public function attendanceRecords()
    {
        return $this->hasMany(HrAttendanceRecord::class, 'employee_id');
    }

    public function leaveBalances()
    {
        return $this->hasMany(HrEmployeeLeaveBalance::class, 'employee_id');
    }

    public function leaveRequests()
    {
        return $this->hasMany(HrLeaveRequest::class, 'employee_id');
    }

    public function allowances()
    {
        return $this->hasMany(HrAllowance::class, 'employee_id');
    }

    public function rewardsDeductions()
    {
        return $this->hasMany(HrRewardsDeduction::class, 'employee_id');
    }
}
