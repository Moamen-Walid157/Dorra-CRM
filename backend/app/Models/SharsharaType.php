<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SharsharaType extends Model
{
    use HasFactory;

    protected $table = 'sharshara_types';

    protected $fillable = [
        'name',
    ];
}
