<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientBalanceLog extends Model
{
    use HasFactory;

    protected $table = 'client_balance_logs';

    protected $fillable = [
        'client_id',
        'amount_delta',
        'balance_after',
        'reason',
        'reference_type',
        'reference_id',
        'reverses_log_id',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'amount_delta' => 'decimal:2',
        'balance_after' => 'decimal:2',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
