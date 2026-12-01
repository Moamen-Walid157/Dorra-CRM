<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EmployeeRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'employee_id',
        'request_type',
        'request_date',
        'start_date',
        'end_date',
        'time',
        'amount',
        'reason',
        'status',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'request_date' => 'date',
        'start_date' => 'date',
        'end_date' => 'date',
        'amount' => 'decimal:2',
        'reviewed_at' => 'datetime',
    ];

    /**
     * Get the employee that owns the request.
     */
    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }

    /**
     * Get the user who reviewed the request.
     */
    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Get request type label in Arabic.
     */
    public function getRequestTypeLabelAttribute()
    {
        $types = [
            'leave' => 'طلب أجازة',
            'overtime' => 'أذن عمل إضافي',
            'early_leave' => 'أذن انصراف مبكر',
            'late_arrival' => 'أذن تأخير',
            'advance' => 'طلب سلفة',
        ];
        return $types[$this->request_type] ?? $this->request_type;
    }

    /**
     * Get status label in Arabic.
     */
    public function getStatusLabelAttribute()
    {
        $statuses = [
            'pending' => 'قيد المراجعة',
            'approved' => 'مقبول',
            'rejected' => 'مرفوض',
        ];
        return $statuses[$this->status] ?? $this->status;
    }
}

