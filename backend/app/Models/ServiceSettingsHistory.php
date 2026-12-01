<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceSettingsHistory extends Model
{
    protected $table = 'service_settings_history';

    protected $fillable = ['entity_type', 'entity_id', 'action', 'old_data', 'new_data', 'user_id'];

    protected $casts = [
        'old_data' => 'array',
        'new_data' => 'array',
    ];
}
