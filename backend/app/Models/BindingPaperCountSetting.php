<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BindingPaperCountSetting extends Model
{
    use HasFactory;

    protected $table = 'binding_paper_count_settings';

    protected $fillable = [
        'binding_type',
        'thickness_id',
        'quantity_from',
        'quantity_to',
    ];

    protected $casts = [
        'quantity_from' => 'decimal:2',
        'quantity_to' => 'decimal:2',
    ];
}
