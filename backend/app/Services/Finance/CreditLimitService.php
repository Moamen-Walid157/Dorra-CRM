<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Client;
use App\Models\FinanceInvoice;
use App\Models\WorkOrder;
use Illuminate\Support\Facades\Schema;

class CreditLimitService
{
    public function outstanding(Client $client): string
    {
        $total = '0.00';
        if (Schema::hasColumn('finance_invoices', 'paid_amount')) {
            $invoices = FinanceInvoice::query()
                ->where('client_id', $client->id)
                ->where('status', '!=', 'cancelled')
                ->get(['total', 'paid_amount']);
            foreach ($invoices as $invoice) {
                $remain = Money::sub(Money::normalize((string) $invoice->total), Money::normalize((string) ($invoice->paid_amount ?? 0)));
                if (Money::cmp($remain, '0.00') > 0) {
                    $total = Money::add($total, $remain);
                }
            }
        }
        if (Schema::hasColumn('work_orders', 'finance_paid_amount')) {
            $orders = WorkOrder::query()
                ->where('client_id', $client->id)
                ->where('status', '!=', 'cancelled')
                ->get(['total', 'finance_paid_amount']);
            foreach ($orders as $order) {
                $remain = Money::sub(Money::normalize((string) $order->total), Money::normalize((string) ($order->finance_paid_amount ?? 0)));
                if (Money::cmp($remain, '0.00') > 0) {
                    $total = Money::add($total, $remain);
                }
            }
        }
        $credit = Money::normalize((string) ($client->finance_credit ?? 0));

        return Money::cmp($total, $credit) > 0 ? Money::sub($total, $credit) : '0.00';
    }

    public function assertCanExtend(Client $client, string $additional): void
    {
        if (! Schema::hasColumn('clients', 'credit_limit') || $client->credit_limit === null || $client->credit_limit === '') {
            return;
        }
        $limit = Money::normalize((string) $client->credit_limit);
        $projected = Money::add($this->outstanding($client), Money::normalize($additional));
        if (Money::cmp($projected, $limit) > 0) {
            $mode = (string) FinanceSettings::get('credit_limit_mode', 'block');
            if ($mode !== 'warn') {
                throw new FinanceException('العملية تتجاوز الحد الائتماني للعميل', 422, 'credit_limit_exceeded');
            }
        }
    }
}
