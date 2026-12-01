<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Sanction extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'type',
        'sanction_type',
        'amount',
        'reason',
        'date',
        'status',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'date' => 'date',
    ];

    /**
     * Get the employee that owns the sanction.
     */
    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }

    /**
     * Get status label in Arabic.
     */
    public function getStatusLabelAttribute()
    {
        $statuses = [
            'pending' => 'قيد المراجعة',
            'approved' => 'موافق عليه',
            'applied' => 'نشط',
        ];
        return $statuses[$this->status] ?? $this->status;
    }
}

