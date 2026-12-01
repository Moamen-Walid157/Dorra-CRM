<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class HowKnowUs extends Model
{
    use HasFactory;

    protected $table = 'how_know_us';

    protected $fillable = [
        'method',
    ];
}
