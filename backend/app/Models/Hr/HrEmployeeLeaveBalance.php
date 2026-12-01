<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeeLeaveBalance extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_leave_balances';
    public $timestamps = false;

    protected $fillable = [
        'employee_id', 'leave_type_id', 'year', 'total_days', 'used_days', 'remaining_days',
    ];

    protected $casts = [
        'total_days' => 'decimal:2',
        'used_days' => 'decimal:2',
        'remaining_days' => 'decimal:2',
        'year' => 'integer',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function leaveType()
    {
        return $this->belongsTo(HrLeaveType::class, 'leave_type_id');
    }
}
