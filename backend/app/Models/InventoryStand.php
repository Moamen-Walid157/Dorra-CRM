<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InventoryStand extends Model
{
    protected $fillable = [
        'name',
        'type',
        'machine_name',
        'rows',
        'columns',
    ];

    public function cells(): HasMany
    {
        return $this->hasMany(InventoryStandCell::class, 'stand_id');
    }

    public function scopeMain(Builder $query): Builder
    {
        return $query->where('type', 'main');
    }

    public function scopeMachine(Builder $query, string $name): Builder
    {
        return $query->where('type', 'machine')->where('machine_name', $name);
    }

    public function getNextFreeCell(): ?InventoryStandCell
    {
        return $this->cells()
            ->where('status', 'free')
            ->orderBy('row_label')
            ->orderBy('col_label')
            ->first();
    }
}

