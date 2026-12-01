<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BookCountSetting extends Model
{
    use HasFactory;

    protected $table = 'book_count_settings';

    protected $fillable = [
        'book_type',
        'book_count',
    ];
}
