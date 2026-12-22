<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashierPrinter extends Model
{
    protected $fillable = [
        'cashier_print_agent_id',
        'name',
        'ip',
        'port',
        'paper_width_mm',
        'is_default',
        'last_probe_ok',
        'last_probe_message',
        'last_probe_at',
        'probe_requested_at',
    ];

    protected $casts = [
        'port' => 'integer',
        'paper_width_mm' => 'integer',
        'is_default' => 'boolean',
        'last_probe_ok' => 'boolean',
        'last_probe_at' => 'datetime',
        'probe_requested_at' => 'datetime',
    ];

    public function agent(): BelongsTo
    {
        return $this->belongsTo(CashierPrintAgent::class, 'cashier_print_agent_id');
    }
}
