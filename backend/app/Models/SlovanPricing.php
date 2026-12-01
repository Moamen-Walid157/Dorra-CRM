<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SlovanPricing extends Model
{
    use HasFactory;

    protected $table = 'slovan_pricing';

    protected $fillable = [
        'slovan_type_id',
        'size',
        'quantity_from',
        'quantity_to',
        'price',
    ];

    protected $casts = [
        'quantity_from' => 'decimal:2',
        'quantity_to' => 'decimal:2',
        'price' => 'decimal:2',
    ];

    public function slovanType(): BelongsTo
    {
        return $this->belongsTo(SlovanType::class, 'slovan_type_id');
    }
}
