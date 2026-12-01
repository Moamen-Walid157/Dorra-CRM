<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientInventory extends Model
{
    use HasFactory;

    protected $table = 'client_inventory';

    protected $fillable = [
        'client_id',
        'item_name',
        'item_type',
        'quantity',
        'min_alert_quantity',
        'unit',
        'notes',
    ];

    protected $casts = [
        'quantity'           => 'integer',
        'min_alert_quantity' => 'integer',
    ];

    protected $appends = ['is_low_stock'];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * True when current quantity is at or below the minimum alert threshold.
     */
    public function getIsLowStockAttribute(): bool
    {
        return $this->quantity <= $this->min_alert_quantity;
    }
}
