<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RigPricing extends Model
{
    use HasFactory;

    protected $table = 'rig_pricing';

    protected $fillable = [
        'type',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    /** type column holds rig_types.id (as string); resolve to RigType name for display */
    public function rigType()
    {
        return $this->belongsTo(RigType::class, 'type', 'id');
    }

    protected $casts = [
        'quantity_from' => 'decimal:2',
        'quantity_to' => 'decimal:2',
        'price' => 'decimal:2',
    ];
}
