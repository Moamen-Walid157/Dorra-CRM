<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EmployeePermission extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'permission',
    ];

    /**
     * Get the employee that owns the permission.
     */
    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }
}

