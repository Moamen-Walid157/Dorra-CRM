<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrLeaveType extends Model
{
    use HasFactory;

    protected $table = 'hr_leave_types';

    protected $fillable = [
        'type_name', 'is_paid', 'max_days_per_year', 'carry_over', 'requires_approval',
    ];

    protected $casts = [
        'is_paid' => 'boolean',
        'carry_over' => 'boolean',
        'requires_approval' => 'boolean',
        'max_days_per_year' => 'integer',
    ];

    public function balances()
    {
        return $this->hasMany(HrEmployeeLeaveBalance::class, 'leave_type_id');
    }

    public function requests()
    {
        return $this->hasMany(HrLeaveRequest::class, 'leave_type_id');
    }
}
