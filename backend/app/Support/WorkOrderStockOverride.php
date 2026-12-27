<?php

namespace App\Support;

use App\Exceptions\InsufficientStockException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WorkOrderStockOverride
{
    private static bool $collecting = false;

    private static bool $automatic = false;

    private static array $shortages = [];

    public static function confirmed(): bool
    {
        if (self::$automatic) {
            return true;
        }
        if (! app()->bound('request')) {
            return false;
        }
        $request = request();
        if (! preg_match('#(^|/)work-orders(/|$)#', $request->path()) || ! Auth::check()) {
            return false;
        }

        $truthy = fn ($v) => in_array($v, [true, 1, '1', 'true'], true);
        if ($truthy($request->query('allow_insufficient_stock')) || $truthy($request->input('allow_insufficient_stock'))) {
            return true;
        }
        $data = $request->input('data');
        if (is_string($data)) {
            $decoded = json_decode($data, true);

            return is_array($decoded) && $truthy($decoded['allow_insufficient_stock'] ?? false);
        }

        return false;
    }

    /**
     * Decide whether a work-order deduction may leave a negative balance.
     * Before confirmation, shortages are collected and the whole operation is rolled back.
     */
    public static function permit(string $label, int $available, int $required, ?int $workOrderId): bool
    {
        if (! $workOrderId) {
            return false;
        }
        if (self::confirmed()) {
            return true;
        }
        if (self::$collecting) {
            self::$shortages[] = [
                'item' => $label,
                'available' => $available,
                'required' => $required,
            ];

            return true;
        }

        return false;
    }

    public static function run(callable $callback)
    {
        if (self::$collecting || self::confirmed()) {
            return $callback();
        }

        self::$collecting = true;
        self::$shortages = [];
        try {
            return DB::transaction(function () use ($callback) {
                $result = $callback();
                if (self::$shortages !== []) {
                    $first = self::$shortages[0];
                    throw new InsufficientStockException(
                        $first['item'],
                        $first['available'],
                        $first['required'],
                        self::$shortages
                    );
                }

                return $result;
            });
        } finally {
            self::$collecting = false;
            self::$shortages = [];
        }
    }

    public static function slotsAllowed(): bool
    {
        if (! app()->bound('request') || ! Auth::check()) {
            return false;
        }
        $request = request();

        return preg_match('#(^|/)work-orders(/|$)#', $request->path())
            && in_array($request->query('allow_missing_inventory_slots'), [1, '1', 'true'], true);
    }

    public static function collecting(): bool
    {
        return self::$collecting;
    }

    public static function canProceed(): bool
    {
        return self::$collecting || self::confirmed();
    }

    public static function automatic(callable $callback)
    {
        $previous = self::$automatic;
        self::$automatic = true;
        try {
            return $callback();
        } finally {
            self::$automatic = $previous;
        }
    }

    public static function reason(string $reason, int $before, int $after): string
    {
        if ($after < 0 && $after < $before) {
            return mb_substr($reason, 0, 440).' — تم إتمام أمر الشغل رغم نقص المخزون';
        }

        return $reason;
    }
}
