<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EmployeeReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'report_number',
        'title',
        'description',
        'employee_id',
        'report_type',
        'report_date',
        'data',
        'status',
    ];

    protected $casts = [
        'report_date' => 'date',
        'data' => 'array',
    ];

    /**
     * Get the employee that this report belongs to.
     */
    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }
}

