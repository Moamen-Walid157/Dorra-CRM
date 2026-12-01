<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FinanceIdempotencyKey extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id', 'idempotency_key', 'endpoint', 'response_status', 'response_body', 'created_at',
    ];
}
