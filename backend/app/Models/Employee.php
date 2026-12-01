<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Employee extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'full_name',
        'email',
        'phone',
        'department',
        'position',
        'start_date',
        'salary',
    ];

    protected $casts = [
        'start_date' => 'date',
        'salary' => 'decimal:2',
    ];

    /**
     * Get the permissions for the employee.
     */
    public function permissions()
    {
        return $this->hasMany(EmployeePermission::class);
    }

    /**
     * Get the permission names as an array.
     */
    public function getPermissionNamesAttribute()
    {
        return $this->permissions->pluck('permission')->toArray();
    }

    /**
     * Get the user account for this employee.
     */
    public function user()
    {
        return $this->belongsTo(User::class);
    }
}

