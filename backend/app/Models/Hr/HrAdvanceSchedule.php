<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrAdvanceSchedule extends Model
{
    use HasFactory;

    protected $table = 'hr_advance_schedule';

    protected $fillable = [
        'employee_id', 'amount', 'reason', 'request_date', 'status',
        'installments', 'monthly_deduction', 'approved_by', 'notes',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'monthly_deduction' => 'decimal:2',
        'request_date' => 'date',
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
