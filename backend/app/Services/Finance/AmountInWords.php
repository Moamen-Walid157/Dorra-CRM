<?php

namespace App\Services\Finance;

class AmountInWords
{
    public static function arabic(string $amount, string $currency = 'EGP'): string
    {
        $amount = Money::normalize($amount);
        $negative = str_starts_with($amount, '-');
        $amount = ltrim($amount, '-');
        [$whole, $fraction] = explode('.', $amount);
        $currencyName = $currency === 'EGP' ? 'جنيه مصري' : $currency;
        $text = self::integer((int) $whole).' '.$currencyName;
        if ((int) $fraction > 0) {
            $text .= ' و '.self::integer((int) $fraction).' قرش';
        }
        if ($negative) {
            $text = 'سالب '.$text;
        }

        return $text.' فقط لا غير';
    }

    public static function integer(int $number): string
    {
        if ($number === 0) {
            return 'صفر';
        }
        if ($number < 0) {
            return 'سالب '.self::integer(abs($number));
        }

        $parts = [];
        $scales = [1000000000 => 'مليار', 1000000 => 'مليون', 1000 => 'ألف'];
        foreach ($scales as $value => $label) {
            if ($number >= $value) {
                $count = intdiv($number, $value);
                $number %= $value;
                $parts[] = trim(self::belowThousand($count).' '.$label);
            }
        }
        if ($number > 0) {
            $parts[] = self::belowThousand($number);
        }

        return implode(' و ', $parts);
    }

    private static function belowThousand(int $number): string
    {
        $ones = [
            0 => '', 1 => 'واحد', 2 => 'اثنان', 3 => 'ثلاثة', 4 => 'أربعة', 5 => 'خمسة',
            6 => 'ستة', 7 => 'سبعة', 8 => 'ثمانية', 9 => 'تسعة', 10 => 'عشرة',
            11 => 'أحد عشر', 12 => 'اثنا عشر', 13 => 'ثلاثة عشر', 14 => 'أربعة عشر',
            15 => 'خمسة عشر', 16 => 'ستة عشر', 17 => 'سبعة عشر', 18 => 'ثمانية عشر', 19 => 'تسعة عشر',
        ];
        $tens = [2 => 'عشرون', 3 => 'ثلاثون', 4 => 'أربعون', 5 => 'خمسون', 6 => 'ستون', 7 => 'سبعون', 8 => 'ثمانون', 9 => 'تسعون'];
        $hundreds = [1 => 'مائة', 2 => 'مائتان', 3 => 'ثلاثمائة', 4 => 'أربعمائة', 5 => 'خمسمائة', 6 => 'ستمائة', 7 => 'سبعمائة', 8 => 'ثمانمائة', 9 => 'تسعمائة'];

        $parts = [];
        if ($number >= 100) {
            $parts[] = $hundreds[intdiv($number, 100)];
            $number %= 100;
        }
        if ($number >= 20) {
            $unit = $number % 10;
            $ten = intdiv($number, 10);
            $parts[] = $unit ? $ones[$unit].' و '.$tens[$ten] : $tens[$ten];
        } elseif ($number > 0) {
            $parts[] = $ones[$number];
        }

        return implode(' و ', $parts);
    }
}
