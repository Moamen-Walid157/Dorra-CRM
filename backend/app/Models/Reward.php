<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Reward extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'type',
        'reward_type',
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
     * Get the employee that owns the reward.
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
            'paid' => 'مكتمل',
        ];
        return $statuses[$this->status] ?? $this->status;
    }
}

