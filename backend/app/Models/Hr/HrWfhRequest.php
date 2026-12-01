<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrWfhRequest extends Model
{
    use HasFactory;

    protected $table = 'hr_wfh_requests';

    protected $fillable = ['employee_id', 'date', 'reason', 'status', 'approved_by', 'notes'];

    protected $casts = ['date' => 'date'];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
