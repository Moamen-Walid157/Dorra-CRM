<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use App\Models\User;

class HrEmployeeHistory extends Model
{
    public $timestamps = false;

    protected $table = 'hr_employee_history';

    protected $fillable = [
        'employee_id', 'change_type', 'old_value', 'new_value', 'changed_by', 'changed_at',
    ];

    protected $casts = [
        'old_value' => 'array',
        'new_value' => 'array',
        'changed_at' => 'datetime',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function changedBy()
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
