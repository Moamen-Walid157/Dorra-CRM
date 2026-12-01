<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeePosition extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_positions';

    protected $fillable = [
        'employee_id', 'department_id', 'job_title_id', 'direct_manager_id',
        'start_date', 'end_date', 'is_current',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'is_current' => 'boolean',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function department()
    {
        return $this->belongsTo(HrDepartment::class, 'department_id');
    }

    public function jobTitle()
    {
        return $this->belongsTo(HrJobTitle::class, 'job_title_id');
    }

    public function directManager()
    {
        return $this->belongsTo(HrEmployee::class, 'direct_manager_id');
    }
}
