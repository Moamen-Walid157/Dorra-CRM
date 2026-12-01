<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use App\Models\User;

class HrPerformanceReview extends Model
{
    use HasFactory;

    protected $table = 'hr_performance_reviews';

    protected $fillable = [
        'employee_id', 'cycle_id', 'reviewer_id', 'total_score', 'comments', 'status',
    ];

    protected $casts = ['total_score' => 'decimal:2'];

    public function employee()
    {
        return $this->belongsTo(HrEmployee::class, 'employee_id');
    }

    public function cycle()
    {
        return $this->belongsTo(HrPerformanceCycle::class, 'cycle_id');
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }

    public function kpiScores()
    {
        return $this->hasMany(HrKpiScore::class, 'review_id');
    }

    public function improvementPlans()
    {
        return $this->hasMany(HrImprovementPlan::class, 'review_id');
    }
}
