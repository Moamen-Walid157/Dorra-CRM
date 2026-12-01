<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrEmployeeContract extends Model
{
    use HasFactory;

    protected $table = 'hr_employee_contracts';

    protected $fillable = [
        'employee_id', 'contract_type', 'start_date', 'end_date', 'file_url', 'notes',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }
}
