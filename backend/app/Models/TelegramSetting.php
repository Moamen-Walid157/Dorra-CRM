<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class TelegramSetting extends Model
{
    protected $fillable = ['key', 'enabled', 'description', 'offer_content'];

    protected $casts = [
        'enabled' => 'boolean',
    ];

    public static function isEnabled(string $key): bool
    {
        if (! Schema::hasTable('telegram_settings')) {
            return false;
        }

        return (bool) (static::query()->where('key', $key)->value('enabled'));
    }
}
