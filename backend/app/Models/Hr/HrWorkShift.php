<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrWorkShift extends Model
{
    use HasFactory;

    protected $table = 'hr_work_shifts';

    protected $fillable = [
        'shift_name', 'start_time', 'end_time', 'shift_type', 'working_days', 'grace_period_minutes',
    ];

    protected $casts = [
        'working_days' => 'array',
        'grace_period_minutes' => 'integer',
    ];

    public function employeeShifts()
    {
        return $this->hasMany(HrEmployeeShift::class, 'shift_id');
    }
}
