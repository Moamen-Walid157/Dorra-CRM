<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrPerformanceCycle extends Model
{
    use HasFactory;

    protected $table = 'hr_performance_cycles';

    protected $fillable = ['cycle_name', 'start_date', 'end_date', 'status', 'description'];

    protected $casts = ['start_date' => 'date', 'end_date' => 'date'];

    public function reviews()
    {
        return $this->hasMany(HrPerformanceReview::class, 'cycle_id');
    }
}
