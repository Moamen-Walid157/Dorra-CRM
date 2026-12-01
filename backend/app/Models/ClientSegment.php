<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ClientSegment extends Model
{
    use HasFactory;

    protected $table = 'client_segments';

    protected $fillable = [
        'name',
        'category',
    ];

    /**
     * Allowed category values: طالب | شركة | افراد
     */
    public const CATEGORIES = ['طالب', 'شركة', 'افراد'];
}
