<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrDepartment extends Model
{
    use HasFactory;

    protected $table = 'hr_departments';

    protected $fillable = ['department_name', 'parent_department_id', 'manager_employee_id'];

    public function parent()
    {
        return $this->belongsTo(HrDepartment::class, 'parent_department_id');
    }

    public function children()
    {
        return $this->hasMany(HrDepartment::class, 'parent_department_id');
    }

    public function manager()
    {
        return $this->belongsTo(HrEmployee::class, 'manager_employee_id');
    }

    public function positions()
    {
        return $this->hasMany(HrEmployeePosition::class, 'department_id');
    }

    public function currentEmployees()
    {
        return $this->hasMany(HrEmployeePosition::class, 'department_id')->where('is_current', true);
    }
}
