<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BindingRingCountSetting extends Model
{
    use HasFactory;

    protected $table = 'binding_ring_count_settings';

    protected $fillable = [
        'binding_type',
        'thickness_id',
        'paper_size_id',
        'top_rings',
        'side_rings',
    ];

    protected $casts = [
        'top_rings' => 'integer',
        'side_rings' => 'integer',
    ];
}
