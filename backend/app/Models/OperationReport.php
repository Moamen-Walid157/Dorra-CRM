<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class OperationReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'report_number',
        'title',
        'description',
        'operation_id',
        'report_type',
        'report_date',
        'data',
        'status',
    ];

    protected $casts = [
        'report_date' => 'date',
        'data' => 'array',
    ];

    /**
     * Get the operation that this report belongs to.
     */
    public function operation()
    {
        return $this->belongsTo(Operation::class);
    }
}

