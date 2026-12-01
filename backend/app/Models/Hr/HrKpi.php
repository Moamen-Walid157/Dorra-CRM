<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrKpi extends Model
{
    use HasFactory;

    protected $table = 'hr_kpis';

    protected $fillable = ['kpi_name', 'description', 'unit', 'target_value', 'weight'];

    protected $casts = ['target_value' => 'decimal:2', 'weight' => 'integer'];

    public function scores()
    {
        return $this->hasMany(HrKpiScore::class, 'kpi_id');
    }
}
