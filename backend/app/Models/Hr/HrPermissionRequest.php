<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrPermissionRequest extends Model
{
    use HasFactory;

    protected $table = 'hr_permission_requests';

    protected $fillable = [
        'employee_id', 'date', 'from_time', 'to_time', 'total_hours',
        'reason', 'status', 'approved_by', 'notes',
    ];

    protected $casts = [
        'date' => 'date',
        'total_hours' => 'decimal:2',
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
