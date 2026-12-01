<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryStandCell extends Model
{
    protected $fillable = [
        'stand_id',
        'row_label',
        'col_label',
        'status',
        'reserved_for',
        'work_order_id',
        'work_order_item_ref',
        'client_name',
        'reserved_at',
    ];

    protected $casts = [
        'reserved_at' => 'datetime',
    ];

    public function stand(): BelongsTo
    {
        return $this->belongsTo(InventoryStand::class, 'stand_id');
    }

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class, 'work_order_id');
    }

    public function reserve(WorkOrder $wo, string $for, ?string $itemRef = null): void
    {
        $this->status = 'reserved';
        $this->reserved_for = $for;
        $this->work_order_id = $wo->id;
        $this->work_order_item_ref = $itemRef;
        $this->client_name = $wo->client?->name;
        $this->reserved_at = now();
        $this->save();
    }

    public function release(): void
    {
        $this->status = 'free';
        $this->reserved_for = null;
        $this->work_order_id = null;
        $this->work_order_item_ref = null;
        $this->client_name = null;
        $this->reserved_at = null;
        $this->save();
    }
}

