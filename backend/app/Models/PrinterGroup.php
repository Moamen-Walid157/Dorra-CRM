<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PrinterGroup extends Model
{
    use HasFactory;

    protected $table = 'printer_groups';

    protected $fillable = [
        'name',
        'group_type',
        'price',
    ];

    protected $casts = [
        'price' => 'decimal:2',
    ];

    public function machines(): HasMany
    {
        return $this->hasMany(Machine::class);
    }
}
