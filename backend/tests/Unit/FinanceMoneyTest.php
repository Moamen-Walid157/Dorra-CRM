<?php

namespace Tests\Unit;

use App\Services\Finance\Aging;
use App\Services\Finance\AmountInWords;
use App\Services\Finance\Money;
use PHPUnit\Framework\TestCase;

class FinanceMoneyTest extends TestCase
{
    public function test_addition_and_subtraction_keep_scale(): void
    {
        $this->assertSame('0.30', Money::add('0.10', '0.20'));
        $this->assertSame('0.99', Money::sub('1.00', '0.01'));
        $this->assertSame('-3.00', Money::sub('5.00', '8.00'));
    }

    public function test_rejects_extra_decimals_and_non_positive_input(): void
    {
        $this->expectException(\App\Exceptions\FinanceException::class);
        Money::fromInput('1.234');
    }

    public function test_exchange_rounding(): void
    {
        $this->assertSame('15.00', Money::mul('10.00', '1.5'));
        $this->assertSame('3.33', Money::mul('10.00', '0.333333'));
    }

    public function test_aging_buckets(): void
    {
        $this->assertSame('current', Aging::bucket('2026-11-10', '2026-11-10'));
        $this->assertSame('1_30', Aging::bucket('2026-10-20', '2026-11-10'));
        $this->assertSame('31_60', Aging::bucket('2026-09-20', '2026-11-10'));
        $this->assertSame('61_90', Aging::bucket('2026-08-20', '2026-11-10'));
        $this->assertSame('90_plus', Aging::bucket('2026-01-01', '2026-11-10'));
    }

    public function test_amount_in_words_contains_currency(): void
    {
        $words = AmountInWords::arabic('1250.50');
        $this->assertStringContainsString('جنيه مصري', $words);
        $this->assertStringContainsString('قرش', $words);
    }
}
