<?php
namespace App\Models;

use App\Services\PrinterGroupMachineResolver;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkOrderItem extends Model
{
    protected $fillable = [
        'work_order_id', 'machine_id', 'item_name', 'quantity',
        'process_steps', 'item_status', 'machine_slot_id', 'machine_slot_label', 'sort_order', 'is_collector',
        'printer_group_id',
        'stand_id',
        'cell_id',
        'started_at', 'completed_at',
        'barcode_start', 'barcode_done', 'unlocked_by_item_id',
        'product_id', 'product_line', 'part_index', 'part_label', 'stage_label',
        'pipeline_stage', 'is_assembly', 'is_section_header',
    ];
    protected $casts = [
        'process_steps' => 'array',
        'quantity'      => 'integer',
        'sort_order'    => 'integer',
        'is_collector'  => 'boolean',
        'product_id'    => 'integer',
        'product_line'  => 'integer',
        'part_index'    => 'integer',
        'pipeline_stage' => 'integer',
        'is_assembly'   => 'boolean',
        'is_section_header' => 'boolean',
        'started_at'    => 'datetime',
        'completed_at'  => 'datetime',
    ];

    public function workOrder(): BelongsTo   { return $this->belongsTo(WorkOrder::class); }
    public function machine(): BelongsTo     { return $this->belongsTo(Machine::class); }
    public function printerGroup(): BelongsTo { return $this->belongsTo(PrinterGroup::class); }
    public function machineSlot(): BelongsTo { return $this->belongsTo(MachineInventorySlot::class, 'machine_slot_id'); }

    public function stand(): BelongsTo { return $this->belongsTo(InventoryStand::class, 'stand_id'); }
    public function standCell(): BelongsTo { return $this->belongsTo(InventoryStandCell::class, 'cell_id'); }

    /** The item that must complete before this item becomes pending. */
    public function unlockedByItem(): BelongsTo
    {
        return $this->belongsTo(WorkOrderItem::class, 'unlocked_by_item_id');
    }

    /** Items that become pending when this item completes. */
    public function unlocksItems(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(WorkOrderItem::class, 'unlocked_by_item_id');
    }

    /**
     * نفس منطق scopeForMachineScreen — للباركود والتحقق من الشاشة.
     */
    public static function visibleOnMachineScreen(self $item, Machine $machine): bool
    {
        if (self::isCollectorItem($item)) {
            return false;
        }
        if ((int) ($item->machine_id ?? 0) === (int) $machine->id) {
            return true;
        }
        $pgIds = PrinterGroupMachineResolver::printerGroupIdsForMachine($machine);
        if ($pgIds->isEmpty()) {
            return false;
        }
        $itemPg = (int) ($item->printer_group_id ?? 0);
        if ($itemPg <= 0) {
            return false;
        }
        if ($item->machine_id !== null && (int) $item->machine_id > 0) {
            return false;
        }

        return $pgIds->contains($itemPg);
    }

    protected static function booted(): void
    {
        static::creating(function (WorkOrderItem $item) {
            if ($item->is_collector ?? false) {
                return;
            }
            if (! $item->printer_group_id) {
                return;
            }
            if ($item->machine_id !== null && (int) $item->machine_id > 0) {
                return;
            }
            $m = PrinterGroupMachineResolver::resolveDefaultMachineForPrinterGroupId((int) $item->printer_group_id);
            if ($m) {
                $item->machine_id = $m->id;
            }
        });
    }

    /**
     * Rows shown on a machine operator screen: assigned to this machine, or print rows from «ماكينة الطباعة»
     * (printer_group_id) linked via machines.printer_group_id أو تطابق الاسم/الكود كما في مراحل الإنتاج.
     */
    public static function isCollectorItem(self $item): bool
    {
        if (! \Illuminate\Support\Facades\Schema::hasColumn('work_order_items', 'is_collector')) {
            return false;
        }

        return (bool) ($item->is_collector ?? false);
    }

    /**
     * صف القسم المكرر لا يظهر للمشغّل إذا كان لنفس المرحلة صف باسم الملف.
     * كل ملف يفضل ظاهر لوحده على شاشة الماكينة.
     *
     * @param  \Illuminate\Support\Collection<int, self>  $items
     * @return \Illuminate\Support\Collection<int, self>
     */
    public static function withoutDuplicateSectionRows($items)
    {
        $fileStages = [];
        foreach ($items as $item) {
            if (! str_contains((string) $item->item_name, '—')) {
                continue;
            }
            if (\App\Services\WorkOrderInventoryService::manualFileNameFromItem($item) === null) {
                continue;
            }
            $fileStages[$item->work_order_id.'|'.\App\Services\WorkOrderInventoryService::itemStageKey($item)] = true;
        }

        return $items->filter(function (self $item) use ($fileStages) {
            if (str_contains((string) $item->item_name, '—')) {
                return true;
            }
            $key = $item->work_order_id.'|'.\App\Services\WorkOrderInventoryService::itemStageKey($item);

            return ! isset($fileStages[$key]);
        })->values();
    }

    public function scopeForMachineScreen(Builder $query, Machine $machine): Builder
    {
        return $query
            ->when(
                \Illuminate\Support\Facades\Schema::hasColumn('work_order_items', 'is_collector'),
                fn (Builder $q) => $q->where('is_collector', false)
            )
            ->where(function (Builder $q) use ($machine) {
            $q->where('machine_id', $machine->id);
            $pgIds = PrinterGroupMachineResolver::printerGroupIdsForMachine($machine);
            if ($pgIds->isNotEmpty()) {
                $q->orWhere(function (Builder $q2) use ($pgIds) {
                    $q2->where(function (Builder $q3) {
                        $q3->whereNull('machine_id')->orWhere('machine_id', 0);
                    })->whereIn('printer_group_id', $pgIds->all());
                });
            }
        });
    }
}
