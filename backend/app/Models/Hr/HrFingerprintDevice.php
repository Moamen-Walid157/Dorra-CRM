<?php

namespace App\Models\Hr;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class HrFingerprintDevice extends Model
{
    use HasFactory;

    protected $table = 'hr_fingerprint_devices';

    protected $fillable = [
        'device_name', 'device_ip', 'location', 'is_active', 'last_sync',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'last_sync' => 'datetime',
    ];
}
