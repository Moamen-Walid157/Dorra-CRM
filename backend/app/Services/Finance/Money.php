<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;

/**
 * Decimal money helper. Never uses floats.
 * Prefers bcmath and falls back to integer-string arithmetic.
 */
class Money
{
    public static function normalize(string $amount): string
    {
        $amount = trim($amount);
        if (! preg_match('/^-?\d+(\.\d+)?$/', $amount)) {
            throw new FinanceException('المبلغ غير صالح', 422, 'invalid_amount');
        }

        $negative = str_starts_with($amount, '-');
        $amount = ltrim($amount, '-');
        if (! str_contains($amount, '.')) {
            $amount .= '.00';
        }
        [$whole, $fraction] = explode('.', $amount, 2);
        if (strlen($fraction) > 2) {
            throw new FinanceException('المبلغ يدعم منزلتين عشريتين فقط', 422, 'invalid_amount');
        }
        $fraction = str_pad($fraction, 2, '0');
        $whole = ltrim($whole, '0');
        if ($whole === '') {
            $whole = '0';
        }
        $normalized = $whole.'.'.$fraction;
        if ($negative && $normalized !== '0.00') {
            return '-'.$normalized;
        }

        return $normalized;
    }

    public static function fromInput(mixed $value): string
    {
        if (is_int($value)) {
            $value = (string) $value;
        } elseif (is_float($value)) {
            $value = sprintf('%.2f', $value);
        }
        if (! is_string($value)) {
            throw new FinanceException('المبلغ يجب أن يكون رقماً', 422, 'invalid_amount');
        }
        $normalized = self::normalize($value);
        if (str_starts_with($normalized, '-') || self::cmp($normalized, '0.00') <= 0) {
            throw new FinanceException('المبلغ يجب أن يكون أكبر من صفر', 422, 'invalid_amount');
        }

        return $normalized;
    }

    public static function add(string $a, string $b): string
    {
        $a = self::normalize($a);
        $b = self::normalize($b);
        if (function_exists('bcadd')) {
            return self::normalize(bcadd($a, $b, 2));
        }

        $negativeA = str_starts_with($a, '-');
        $negativeB = str_starts_with($b, '-');
        $centsA = self::toCents(ltrim($a, '-'));
        $centsB = self::toCents(ltrim($b, '-'));
        if ($negativeA === $negativeB) {
            return self::formatCents(self::intAdd($centsA, $centsB), $negativeA);
        }
        $cmp = self::intCmp($centsA, $centsB);
        if ($cmp === 0) {
            return '0.00';
        }
        if ($cmp > 0) {
            return self::formatCents(self::intSub($centsA, $centsB), $negativeA);
        }

        return self::formatCents(self::intSub($centsB, $centsA), $negativeB);
    }

    public static function sub(string $a, string $b): string
    {
        $b = self::normalize($b);
        $inverted = str_starts_with($b, '-') ? ltrim($b, '-') : '-'.$b;
        if ($inverted === '-0.00') {
            $inverted = '0.00';
        }

        return self::add($a, $inverted);
    }

    public static function cmp(string $a, string $b): int
    {
        $a = self::normalize($a);
        $b = self::normalize($b);
        if (function_exists('bccomp')) {
            return bccomp($a, $b, 2);
        }
        $negativeA = str_starts_with($a, '-');
        $negativeB = str_starts_with($b, '-');
        if ($negativeA !== $negativeB) {
            return $negativeA ? -1 : 1;
        }
        $cmp = self::intCmp(self::toCents(ltrim($a, '-')), self::toCents(ltrim($b, '-')));

        return $negativeA ? -$cmp : $cmp;
    }

    public static function mul(string $amount, string $rate): string
    {
        $amount = self::normalize($amount);
        if (! preg_match('/^\d+(\.\d{1,6})?$/', trim($rate))) {
            throw new FinanceException('سعر الصرف غير صالح', 422, 'invalid_rate');
        }
        $rate = trim($rate);
        if (! str_contains($rate, '.')) {
            $rate .= '.000000';
        }
        [$rw, $rf] = explode('.', $rate, 2);
        $rf = substr(str_pad($rf, 6, '0'), 0, 6);
        $rateScaled = ltrim($rw.$rf, '0');
        if ($rateScaled === '') {
            return '0.00';
        }
        $negative = str_starts_with($amount, '-');
        $product = self::intMul(self::toCents(ltrim($amount, '-')), $rateScaled);
        $rounded = self::divRound($product, '1000000');

        return self::formatCents($rounded, $negative);
    }

    public static function min(string $a, string $b): string
    {
        return self::cmp($a, $b) <= 0 ? self::normalize($a) : self::normalize($b);
    }

    public static function isPositive(string $amount): bool
    {
        return self::cmp($amount, '0.00') > 0;
    }

    public static function isZero(string $amount): bool
    {
        return self::cmp($amount, '0.00') === 0;
    }

    private static function toCents(string $normalizedPositive): string
    {
        [$whole, $fraction] = explode('.', self::normalize($normalizedPositive));

        return ltrim($whole.$fraction, '0') === '' ? '0' : ltrim($whole.$fraction, '0');
    }

    private static function formatCents(string $cents, bool $negative = false): string
    {
        $cents = ltrim($cents, '0');
        if ($cents === '') {
            $cents = '0';
        }
        $cents = str_pad($cents, 3, '0', STR_PAD_LEFT);
        $out = substr($cents, 0, -2).'.'.substr($cents, -2);
        $out = ltrim($out, '0');
        if (str_starts_with($out, '.')) {
            $out = '0'.$out;
        }
        if ($negative && $out !== '0.00') {
            return '-'.$out;
        }

        return $out;
    }

    private static function intCmp(string $a, string $b): int
    {
        $a = ltrim($a, '0') ?: '0';
        $b = ltrim($b, '0') ?: '0';
        if (strlen($a) !== strlen($b)) {
            return strlen($a) <=> strlen($b);
        }

        return $a <=> $b;
    }

    private static function intAdd(string $a, string $b): string
    {
        $a = ltrim($a, '0') ?: '0';
        $b = ltrim($b, '0') ?: '0';
        $carry = 0;
        $result = '';
        $i = strlen($a) - 1;
        $j = strlen($b) - 1;
        while ($i >= 0 || $j >= 0 || $carry) {
            $sum = $carry;
            if ($i >= 0) {
                $sum += (int) $a[$i];
                $i--;
            }
            if ($j >= 0) {
                $sum += (int) $b[$j];
                $j--;
            }
            $result = ($sum % 10).$result;
            $carry = intdiv($sum, 10);
        }

        return ltrim($result, '0') ?: '0';
    }

    private static function intSub(string $a, string $b): string
    {
        $a = ltrim($a, '0') ?: '0';
        $b = ltrim($b, '0') ?: '0';
        $borrow = 0;
        $result = '';
        $i = strlen($a) - 1;
        $j = strlen($b) - 1;
        while ($i >= 0) {
            $digit = (int) $a[$i] - $borrow;
            $sub = $j >= 0 ? (int) $b[$j] : 0;
            if ($digit < $sub) {
                $digit += 10;
                $borrow = 1;
            } else {
                $borrow = 0;
            }
            $result = ($digit - $sub).$result;
            $i--;
            $j--;
        }

        return ltrim($result, '0') ?: '0';
    }

    private static function intMul(string $a, string $b): string
    {
        $a = ltrim($a, '0') ?: '0';
        $b = ltrim($b, '0') ?: '0';
        $result = '0';
        for ($i = strlen($b) - 1, $zeros = ''; $i >= 0; $i--, $zeros .= '0') {
            $digit = (int) $b[$i];
            if ($digit === 0) {
                continue;
            }
            $carry = 0;
            $partial = '';
            for ($j = strlen($a) - 1; $j >= 0; $j--) {
                $product = ((int) $a[$j]) * $digit + $carry;
                $partial = ($product % 10).$partial;
                $carry = intdiv($product, 10);
            }
            if ($carry) {
                $partial = $carry.$partial;
            }
            $result = self::intAdd($result, $partial.$zeros);
        }

        return $result;
    }

    private static function divRound(string $value, string $divisor): string
    {
        $value = ltrim($value, '0') ?: '0';
        $divisor = ltrim($divisor, '0') ?: '1';
        $quotient = '0';
        $remainder = '0';
        $length = strlen($value);
        for ($i = 0; $i < $length; $i++) {
            $remainder = self::intAdd(self::intMul($remainder, '10'), $value[$i]);
            $digit = 0;
            while (self::intCmp($remainder, $divisor) >= 0) {
                $remainder = self::intSub($remainder, $divisor);
                $digit++;
            }
            $quotient .= (string) $digit;
        }
        $quotient = ltrim($quotient, '0') ?: '0';
        $doubleRemainder = self::intMul($remainder, '2');
        if (self::intCmp($doubleRemainder, $divisor) >= 0) {
            $quotient = self::intAdd($quotient, '1');
        }

        return $quotient;
    }
}
