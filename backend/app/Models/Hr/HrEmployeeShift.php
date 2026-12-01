<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeeShift extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_shifts';

    protected $fillable = [
        'employee_id', 'shift_id', 'start_date', 'end_date', 'is_current',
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

    public function shift()
    {
        return $this->belongsTo(HrWorkShift::class, 'shift_id');
    }
}
