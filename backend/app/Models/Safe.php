<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Safe extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code', 'name_ar', 'name_en', 'type', 'parent_id', 'currency', 'safe_kind',
        'branch_id', 'responsible_user_id', 'opening_balance', 'current_balance',
        'balance_version', 'min_balance_alert', 'max_balance_limit', 'allow_negative',
        'is_active', 'notes', 'created_by',
    ];

    protected $casts = [
        'opening_balance' => 'decimal:2',
        'current_balance' => 'decimal:2',
        'min_balance_alert' => 'decimal:2',
        'max_balance_limit' => 'decimal:2',
        'allow_negative' => 'boolean',
        'is_active' => 'boolean',
        'balance_version' => 'integer',
    ];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function responsibleUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsible_user_id');
    }

    public function assignedUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'safe_user')->withTimestamps();
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(SafeTransaction::class);
    }

    public function closings(): HasMany
    {
        return $this->hasMany(SafeClosing::class);
    }
}
