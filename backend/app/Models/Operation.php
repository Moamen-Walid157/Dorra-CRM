<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Operation extends Model
{
    use HasFactory;

    protected $fillable = [
        'title',
        'description',
        'responsible_id',
        'due_date',
        'priority',
        'status',
    ];

    protected $casts = [
        'due_date' => 'date',
    ];

    /**
     * Get the employee responsible for this operation.
     */
    public function responsible()
    {
        return $this->belongsTo(Employee::class, 'responsible_id');
    }
}

