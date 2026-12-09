<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class WorkOrder extends Model
{
    use HasFactory;

    protected $table = 'work_orders';

    protected $fillable = [
        'invoice_number',
        'barcode_value',
        'execution_barcode_start',
        'execution_barcode_done',
        'client_id',
        'created_by',
        'delivery_date',
        'delivery_after_minutes',
        'notes',
        'pdf_file_path',
        'without_files',
        'print_option',
        'service_option',
        'sections',
        'inventory_deduction',
        'main_stand_cell_id',
        'delivery_handoff_token',
        'delivery_handoff_scanned_at',
        'total',
        'price_profile',
        'status',
        'pending_reason',
        'pending_note',
        'assigned_to',
        'pending_since',
        'steps_progress',
        'execution_status',
        'telegram_notified_stages',
        'execution_started_at',
        'ready_product_ids',
        'ready_product_items',
        'product_slot_reservations',
        'items_initialized',
        'payment_type',
        'inventory_source',
        'client_inventory_id',
        'client_inventory_deducted',
        'stock_consumed_at',
        'stock_consumed_legacy',
        'page_count',
        'finance_paid_amount',
        'finance_payment_status',
    ];

    protected $casts = [
        'sections' => 'array',
        'inventory_deduction' => 'array',
        'total' => 'decimal:2',
        'finance_paid_amount' => 'decimal:2',
        'without_files' => 'boolean',
        'delivery_date' => 'date',
        'steps_progress' => 'array',
        'telegram_notified_stages' => 'array',
        'execution_started_at' => 'datetime',
        'delivery_handoff_scanned_at' => 'datetime',
        'ready_product_ids' => 'array',
        'ready_product_items' => 'array',
        'product_slot_reservations' => 'array',
        'items_initialized'          => 'boolean',
        'client_inventory_deducted'  => 'integer',
        'stock_consumed_at' => 'datetime',
        'stock_consumed_legacy' => 'boolean',
        'pending_since' => 'datetime',
        'page_count' => 'integer',
    ];

    public function client()
    {
        return $this->belongsTo(Client::class);
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function orderActions()
    {
        return $this->hasMany(OrderAction::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function productionSteps()
    {
        return $this->hasMany(WorkOrderProductionStep::class)->orderBy('step_order');
    }

    public function stockLines(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(WorkOrderStockLine::class);
    }

    public function workOrderItems(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(WorkOrderItem::class)->orderBy('sort_order');
    }

    public function printJobs(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(MachinePrintJob::class)->orderByDesc('id');
    }

    public function mainInventorySlot(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(MainInventorySlot::class);
    }

    public function mainStandCell(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        // Guard for environments where inventory stands are not deployed yet.
        if (!Schema::hasTable('inventory_stand_cells') || !Schema::hasColumn('work_orders', 'main_stand_cell_id')) {
            return $this->belongsTo(self::class, 'id', 'id')->whereRaw('1=0');
        }
        return $this->belongsTo(InventoryStandCell::class, 'main_stand_cell_id');
    }

    /**
     * Production status derived from steps: not_started | in_progress | completed.
     * لم تبدأ بعد | قيد التنفيذ | مكتمل
     */
    public function getProductionStatusAttribute(): string
    {
        return match ($this->status) {
            'completed' => 'completed',
            'in_production' => 'in_progress',
            default => 'not_started',
        };
    }

    /**
     * Generate next invoice number (e.g. WO-2026-0001).
     */
    public static function generateInvoiceNumber(): string
    {
        $year = date('Y');
        $last = static::whereRaw('YEAR(created_at) = ?', [$year])
            ->orderBy('id', 'desc')
            ->first();
        $seq = $last ? (int) preg_replace('/^.*-(\d+)$/', '$1', $last->invoice_number) + 1 : 1;
        return sprintf('WO-%s-%04d', $year, $seq);
    }
}
