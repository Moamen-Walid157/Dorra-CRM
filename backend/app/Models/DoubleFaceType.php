<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DoubleFaceType extends Model
{
    use HasFactory;

    protected $table = 'double_face_types';

    protected $fillable = [
        'name',
    ];
}
