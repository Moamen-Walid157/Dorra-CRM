<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrAttendanceRecord extends Model
{
    use HasFactory;

    protected $table = 'hr_attendance_records';

    protected $fillable = [
        'employee_id', 'date', 'check_in', 'check_out', 'source', 'status',
        'late_minutes', 'early_leave_minutes', 'overtime_minutes', 'approved_by', 'notes',
    ];

    protected $casts = [
        'date' => 'date',
        'late_minutes' => 'integer',
        'early_leave_minutes' => 'integer',
        'overtime_minutes' => 'integer',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function calculateMinutes(HrWorkShift $shift): void
    {
        if (!$this->check_in) return;

        $shiftStart = strtotime($this->date->format('Y-m-d') . ' ' . $shift->start_time);
        $shiftEnd = strtotime($this->date->format('Y-m-d') . ' ' . $shift->end_time);
        $checkIn = strtotime($this->date->format('Y-m-d') . ' ' . $this->check_in);
        $gracePeriod = $shift->grace_period_minutes * 60;

        $this->late_minutes = max(0, (int)(($checkIn - ($shiftStart + $gracePeriod)) / 60));

        if ($this->check_out) {
            $checkOut = strtotime($this->date->format('Y-m-d') . ' ' . $this->check_out);
            $this->early_leave_minutes = max(0, (int)(($shiftEnd - $checkOut) / 60));
            $this->overtime_minutes = max(0, (int)(($checkOut - $shiftEnd) / 60));
        }
    }
}
