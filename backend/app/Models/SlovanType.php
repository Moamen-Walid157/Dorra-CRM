<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SlovanType extends Model
{
    use HasFactory;

    protected $table = 'slovan_types';

    protected $fillable = [
        'name',
    ];
}
