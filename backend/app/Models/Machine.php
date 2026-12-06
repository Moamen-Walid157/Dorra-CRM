<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Machine extends Model
{
    protected $fillable = [
        'name',
        'code',
        'color',
        'description',
        'is_active',
        'printer_group_id',
        'step_type',
        'price',
        'print_connection_enabled',
        'dfe_host',
        'share_host',
        'jobs_share_name',
        'asset_folder',
        'jdf_folder',
        'jmf_port',
        'jobs_root',
        'auto_send_to_press',
        'press_device_id',
        'press_queue',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'price' => 'decimal:2',
        'print_connection_enabled' => 'boolean',
        'jmf_port' => 'integer',
        'auto_send_to_press' => 'boolean',
    ];

    public function printerGroup(): BelongsTo
    {
        return $this->belongsTo(PrinterGroup::class);
    }

    public function subInventorySlots(): HasMany
    {
        return $this->hasMany(MachineInventorySlot::class);
    }

    public function workOrderItems(): HasMany
    {
        return $this->hasMany(WorkOrderItem::class);
    }

    /** Generate a URL-safe code from machine name (used when admin adds a machine without specifying a code) */
    public static function makeCode(string $name): string
    {
        return strtolower(preg_replace('/[^a-zA-Z0-9]+/', '_', trim($name)));
    }
}
