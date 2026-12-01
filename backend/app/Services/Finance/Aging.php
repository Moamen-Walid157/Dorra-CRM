<?php

namespace App\Services\Finance;

class Aging
{
    public const BUCKETS = ['current', '1_30', '31_60', '61_90', '90_plus'];

    public static function bucket(string $dueDate, string $asOf): string
    {
        $due = strtotime($dueDate.' 00:00:00');
        $as = strtotime($asOf.' 00:00:00');
        if ($due === false || $as === false) {
            return 'current';
        }
        $days = (int) floor(($as - $due) / 86400);
        if ($days <= 0) {
            return 'current';
        }
        if ($days <= 30) {
            return '1_30';
        }
        if ($days <= 60) {
            return '31_60';
        }
        if ($days <= 90) {
            return '61_90';
        }

        return '90_plus';
    }

    public static function emptyBuckets(): array
    {
        return array_fill_keys(self::BUCKETS, '0.00');
    }
}
