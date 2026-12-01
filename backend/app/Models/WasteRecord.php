<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WasteRecord extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'waste_type',
        'description',
        'amount',
        'date',
        'status',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'date' => 'date',
    ];

    /**
     * Get the employee that owns the waste record.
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
            'recorded' => 'مسجل',
        ];
        return $statuses[$this->status] ?? $this->status;
    }
}

