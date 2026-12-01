<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WorkOrderProductionStep extends Model
{
    use HasFactory;

    protected $table = 'work_order_production_steps';

    protected $fillable = [
        'work_order_id',
        'step_name',
        'step_order',
        'status',
        'completed_at',
    ];

    protected $casts = [
        'completed_at' => 'datetime',
    ];

    public function workOrder()
    {
        return $this->belongsTo(WorkOrder::class);
    }

    /** Default step names when creating steps for a new work order */
    public static function defaultStepNames(): array
    {
        return [
            'مرحلة الطباعة',
            'مرحلة التغليف',
            'مرحلة السلوفان',
            'مرحلة التجميع النهائي',
        ];
    }
}
