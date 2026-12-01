<?php

namespace App\Models;

use App\Exceptions\FinanceException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinanceAuditLog extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id', 'ip', 'action', 'entity_type', 'entity_id', 'old_values', 'new_values', 'created_at',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
        'created_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::updating(function () {
            throw new FinanceException('سجل التدقيق غير قابل للتعديل', 422, 'immutable_audit');
        });
        static::deleting(function () {
            throw new FinanceException('سجل التدقيق غير قابل للحذف', 422, 'immutable_audit');
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
