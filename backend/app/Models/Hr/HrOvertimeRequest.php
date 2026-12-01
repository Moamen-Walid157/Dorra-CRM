<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrOvertimeRequest extends Model
{
    use HasFactory;

    protected $table = 'hr_overtime_requests';

    protected $fillable = [
        'employee_id', 'date', 'overtime_hours', 'reason', 'status',
        'approved_by', 'approved_at', 'notes',
    ];

    protected $casts = [
        'date' => 'date',
        'overtime_hours' => 'decimal:2',
        'approved_at' => 'datetime',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
