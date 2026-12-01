<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StandSizeSetting extends Model
{
    use HasFactory;

    protected $table = 'stand_size_settings';

    protected $fillable = [
        'roll_up_type',
        'enabled_size_ids',
    ];

    protected $casts = [
        'enabled_size_ids' => 'array',
    ];
}
