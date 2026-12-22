<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CashierPrintAgent extends Model
{
    protected $fillable = [
        'name',
        'token_hash',
        'pairing_token_hash',
        'pairing_expires_at',
        'hostname',
        'last_seen_at',
        'created_by',
    ];

    protected $hidden = [
        'token_hash',
        'pairing_token_hash',
    ];

    protected $casts = [
        'pairing_expires_at' => 'datetime',
        'last_seen_at' => 'datetime',
    ];

    public function printers(): HasMany
    {
        return $this->hasMany(CashierPrinter::class);
    }

    public function isOnline(): bool
    {
        return $this->last_seen_at !== null && $this->last_seen_at->gt(now()->subSeconds(20));
    }
}
