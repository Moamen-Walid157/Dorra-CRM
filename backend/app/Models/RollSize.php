<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RollSize extends Model
{
    use HasFactory;

    protected $table = 'roll_sizes';

    protected $fillable = [
        'name',
        'width_cm',
        'calc_type',
        'color',
        'material_type',
    ];
}
