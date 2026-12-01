<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrImprovementPlan extends Model
{
    use HasFactory;

    protected $table = 'hr_improvement_plans';

    protected $fillable = [
        'employee_id', 'review_id', 'goal', 'action_plan', 'target_date', 'status', 'notes',
    ];

    protected $casts = ['target_date' => 'date'];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function review()
    {
        return $this->belongsTo(HrPerformanceReview::class, 'review_id');
    }
}
