<?php

namespace App\Services\Finance;

use App\Models\FinanceSetting;

class FinanceSettings
{
    public const DEFAULTS = [
        'approval_threshold' => '5000.00',
        'pending_transfer_hours' => 24,
        'default_currency' => 'EGP',
        'max_balance_mode' => 'block',
        'credit_limit_mode' => 'block',
    ];

    public static function get(string $key, mixed $default = null): mixed
    {
        $row = FinanceSetting::where('key', $key)->first();
        if (! $row) {
            return $default ?? (self::DEFAULTS[$key] ?? null);
        }
        $value = $row->value;
        if (is_array($value) && array_key_exists('v', $value)) {
            return $value['v'];
        }

        return $value ?? $default;
    }

    public static function put(string $key, mixed $value, ?int $userId): void
    {
        FinanceSetting::updateOrCreate(
            ['key' => $key],
            ['value' => ['v' => $value], 'updated_by' => $userId]
        );
    }

    public static function requiresApproval(\App\Models\User $user, string $amount): bool
    {
        if ($user->role === 'admin') {
            return false;
        }
        $threshold = (string) self::get('approval_threshold', '5000.00');

        return Money::cmp($amount, Money::normalize($threshold)) > 0;
    }
}
