<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrAllowance extends Model
{
    use HasFactory;

    protected $table = 'hr_allowances';

    protected $fillable = [
        'employee_id', 'allowance_type', 'amount', 'is_permanent', 'start_date', 'end_date',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'is_permanent' => 'boolean',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }
}
