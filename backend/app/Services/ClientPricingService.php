<?php

namespace App\Services;

use App\Models\Client;
use Illuminate\Validation\ValidationException;

class ClientPricingService
{
    public function commerceType(Client $client): string
    {
        return ($client->commerce_type ?? 'individual') === 'press' ? 'press' : 'individual';
    }

    public function isPress(Client $client): bool
    {
        return $this->commerceType($client) === 'press';
    }

    public function priceSections(Client $client, array $sections): array
    {
        $type = $this->commerceType($client);
        $discount = $type === 'press'
            ? max(0, min(100, (float) ($client->discount_percentage ?? 0)))
            : 0.0;
        $factor = $type === 'press' ? (1 - ($discount / 100)) : 1.0;

        $priced = [];
        $total = 0.0;
        foreach ($sections as $section) {
            $parts = [];
            foreach (($section['parts'] ?? []) as $part) {
                $qty = (float) ($part['quantity'] ?? 1);
                $unit = (float) ($part['unitPrice'] ?? 0);
                if ($type === 'press' && array_key_exists('pressUnitPrice', $part) && $part['pressUnitPrice'] !== null) {
                    $unit = (float) $part['pressUnitPrice'];
                } elseif ($factor < 1) {
                    $unit = round($unit * $factor, 2);
                }
                $line = round($unit * max(0, $qty), 2);
                $parts[] = array_merge($part, [
                    'unitPrice' => $unit,
                    'total' => $line,
                ]);
                $total += $line;
            }
            $priced[] = array_merge($section, ['parts' => $parts]);
        }

        $profile = $type === 'press'
            ? ('wholesale'.($discount > 0 ? ' -'.$discount.'%' : ''))
            : 'retail';

        return [
            'sections' => $priced,
            'total' => round($total, 2),
            'price_profile' => $profile,
            'discount_percent' => $discount,
        ];
    }

    public function assertBalanceAllowsCharge(Client $client, float $amount): void
    {
        $shortfall = $this->shortfallBeyondAllowance($client, $amount);
        if ($shortfall <= 0.001) {
            return;
        }

        $amount = round($amount, 2);
        $balance = round((float) $client->balance, 2);
        $type = $this->commerceType($client);

        if ($type === 'individual') {
            throw ValidationException::withMessages([
                'balance' => "الرصيد غير كافٍ للعميل الفردي. الرصيد الحالي {$this->fmt($balance)}، المطلوب {$this->fmt($amount)}.",
            ]);
        }

        $limit = round((float) ($client->balance_credit_limit ?? 0), 2);
        $floor = -abs($limit);
        throw ValidationException::withMessages([
            'balance' => "تجاوز حد الائتمان للمطبعة. الرصيد {$this->fmt($balance)}، المطلوب {$this->fmt($amount)}، الحد المسموح {$this->fmt($floor)}.",
        ]);
    }

    /**
     * How much the charge exceeds the allowed floor (0 = allowed).
     * Individual floor is 0; press floor is -balance_credit_limit.
     */
    public function shortfallBeyondAllowance(Client $client, float $amount): float
    {
        $amount = round($amount, 2);
        if ($amount <= 0) {
            return 0.0;
        }

        $balance = round((float) $client->balance, 2);
        $projected = round($balance - $amount, 2);
        $type = $this->commerceType($client);
        $floor = $type === 'press'
            ? -abs(round((float) ($client->balance_credit_limit ?? 0), 2))
            : 0.0;

        if ($projected >= $floor - 0.001) {
            return 0.0;
        }

        return round($floor - $projected, 2);
    }

    private function fmt(float $n): string
    {
        return number_format($n, 2, '.', '');
    }
}
