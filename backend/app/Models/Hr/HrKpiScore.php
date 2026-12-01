<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrKpiScore extends Model
{
    use HasFactory;

    protected $table = 'hr_kpi_scores';

    protected $fillable = ['review_id', 'kpi_id', 'actual_value', 'score', 'notes'];

    protected $casts = ['actual_value' => 'decimal:2', 'score' => 'decimal:2'];

    public function review()
    {
        return $this->belongsTo(HrPerformanceReview::class, 'review_id');
    }

    public function kpi()
    {
        return $this->belongsTo(HrKpi::class, 'kpi_id');
    }
}
