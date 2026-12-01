<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PublicFormSubmission extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'form_type',
        'form_title',
        'form_data',
        'status',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'form_data' => 'array',
        'reviewed_at' => 'datetime',
    ];

    protected $appends = ['user_name'];

    /**
     * Display name for the submitter: employee full_name if linked, else user name.
     */
    public function getUserNameAttribute(): ?string
    {
        $user = $this->relationLoaded('user') ? $this->user : $this->user()->first();
        if (!$user) {
            return null;
        }
        $employee = $user->relationLoaded('employees')
            ? $user->employees->first()
            : $user->employees()->first();
        return $employee ? $employee->full_name : $user->name;
    }

    /**
     * Get the user that submitted the form.
     */
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the admin who reviewed the submission.
     */
    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Get status label in Arabic.
     */
    public function getStatusLabelAttribute()
    {
        return match($this->status) {
            'pending' => 'قيد الانتظار',
            'approved' => 'مقبول',
            'rejected' => 'مرفوض',
            default => 'غير معروف',
        };
    }

    /**
     * Get form type label in Arabic.
     */
    public function getFormTypeLabelAttribute()
    {
        return match($this->form_type) {
            'leave' => 'طلب إجازة',
            'overtime' => 'طلب عمل إضافي',
            'advance' => 'طلب سلفة',
            'complaint' => 'شكوى',
            'suggestion' => 'اقتراح',
            'attendance_correction' => 'تصحيح حضور',
            'late_arrival' => 'تأخير',
            'early_leave' => 'انصراف مبكر',
            default => $this->form_type,
        };
    }
}

