<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClientCodeCounter extends Model
{
    protected $table = 'client_code_counters';

    protected $primaryKey = 'commerce_type';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['commerce_type', 'next_number'];

    protected $casts = [
        'next_number' => 'integer',
    ];
}
