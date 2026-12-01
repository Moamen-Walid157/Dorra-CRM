<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BindingCubeSetting extends Model
{
    use HasFactory;

    protected $table = 'binding_cube_settings';

    protected $fillable = [
        'plastic_enabled',
        'plastic_size_ids',
        'double_wire_enabled',
        'double_wire_size_ids',
        'spiral_enabled',
        'spiral_size_ids',
    ];

    protected $casts = [
        'plastic_enabled' => 'boolean',
        'plastic_size_ids' => 'array',
        'double_wire_enabled' => 'boolean',
        'double_wire_size_ids' => 'array',
        'spiral_enabled' => 'boolean',
        'spiral_size_ids' => 'array',
    ];
}
