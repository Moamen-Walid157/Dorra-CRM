<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MaterialSizeSetting extends Model
{
    use HasFactory;

    protected $table = 'material_size_settings';

    protected $fillable = [
        'category',
        'enabled_size_ids',
    ];

    protected $casts = [
        'enabled_size_ids' => 'array',
    ];
}
