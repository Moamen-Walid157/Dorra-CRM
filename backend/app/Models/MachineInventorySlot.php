<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MachineInventorySlot extends Model
{
    protected $fillable = [
        'machine_id', 'slot_label', 'is_reserved',
        'work_order_id', 'work_order_item_id', 'work_order_number',
        'reserved_at', 'released_at',
    ];
    protected $casts = [
        'is_reserved' => 'boolean',
        'reserved_at' => 'datetime',
        'released_at' => 'datetime',
    ];

    public function machine(): BelongsTo     { return $this->belongsTo(Machine::class); }
    public function workOrder(): BelongsTo   { return $this->belongsTo(WorkOrder::class); }
    public function workOrderItem(): BelongsTo { return $this->belongsTo(WorkOrderItem::class); }
}
