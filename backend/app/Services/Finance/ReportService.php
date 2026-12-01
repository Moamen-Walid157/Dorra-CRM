<?php

namespace App\Services\Finance;

use App\Models\Client;
use App\Models\FinanceExpense;
use App\Models\FinanceInvoice;
use App\Models\FinancePayment;
use App\Models\FinanceReceipt;
use App\Models\FinanceSupplierBill;
use App\Models\FinanceVendor;
use App\Models\Safe;
use App\Models\SafeTransaction;
use App\Models\SafeTransfer;
use App\Models\WorkOrder;
use Illuminate\Support\Facades\DB;

class ReportService
{
    public function __construct(private ChequeService $cheques) {}

    public function safeStatement(Safe $safe, ?string $from, ?string $to): array
    {
        $query = SafeTransaction::query()
            ->where('safe_id', $safe->id)
            ->whereIn('status', ['posted', 'reversed'])
            ->orderBy('transaction_date')
            ->orderBy('id');
        $opening = '0.00';
        if ($from) {
            $prior = (clone $query)->whereDate('transaction_date', '<', $from)->get();
            if ($prior->isNotEmpty()) {
                $opening = Money::normalize((string) $prior->last()->balance_after);
            }
            $query->whereDate('transaction_date', '>=', $from);
        }
        if ($to) {
            $query->whereDate('transaction_date', '<=', $to);
        }
        $lines = $query->get();
        $closing = $opening;
        $rows = [];
        foreach ($lines as $line) {
            $closing = Money::normalize((string) $line->balance_after);
            $rows[] = [
                'id' => $line->id,
                'transaction_no' => $line->transaction_no,
                'date' => $line->transaction_date->toDateString(),
                'type' => $line->type,
                'direction' => $line->direction,
                'description' => $line->description,
                'amount' => (string) $line->amount,
                'balance_after' => $closing,
                'status' => $line->status,
            ];
        }

        return [
            'safe' => ['id' => $safe->id, 'code' => $safe->code, 'name_ar' => $safe->name_ar, 'currency' => $safe->currency],
            'from' => $from,
            'to' => $to,
            'opening_balance' => $opening,
            'closing_balance' => $closing,
            'lines' => $rows,
        ];
    }

    public function customerStatement(Client $client, ?string $from, ?string $to): array
    {
        $lines = [];
        $invoices = FinanceInvoice::query()->where('client_id', $client->id)->where('status', '!=', 'cancelled')->get();
        foreach ($invoices as $invoice) {
            $lines[] = $this->line((string) $invoice->date, 'فاتورة '.$invoice->invoice_number, (string) $invoice->total, '0.00', 'finance_invoice', $invoice->id);
        }
        $orders = WorkOrder::query()->where('client_id', $client->id)->where('status', '!=', 'cancelled')->get();
        foreach ($orders as $order) {
            $date = optional($order->delivery_date)->toDateString() ?? $order->created_at->toDateString();
            $lines[] = $this->line($date, 'أمر شغل '.$order->invoice_number, (string) $order->total, '0.00', 'work_order', $order->id);
        }
        $receipts = FinanceReceipt::query()->where('client_id', $client->id)->where('status', 'posted')->get();
        foreach ($receipts as $receipt) {
            $lines[] = $this->line($receipt->receipt_date->toDateString(), 'سند قبض '.$receipt->receipt_no, '0.00', (string) $receipt->amount, 'receipt', $receipt->id);
        }
        return $this->running($lines, $from, $to, [
            'client_id' => $client->id,
            'name' => $client->name,
            'finance_credit' => Money::normalize((string) ($client->finance_credit ?? 0)),
            'credit_limit' => $client->credit_limit !== null ? Money::normalize((string) $client->credit_limit) : null,
        ]);
    }

    public function customerAging(Client $client, ?string $asOf = null): array
    {
        $asOf = $asOf ?: now()->toDateString();
        $buckets = Aging::emptyBuckets();
        $rows = [];
        $push = function (string $due, string $remain, array $row) use (&$buckets, &$rows, $asOf) {
            if (Money::cmp($remain, '0.00') <= 0) {
                return;
            }
            $bucket = Aging::bucket($due, $asOf);
            $buckets[$bucket] = Money::add($buckets[$bucket], $remain);
            $row['remaining'] = $remain;
            $row['bucket'] = $bucket;
            $rows[] = $row;
        };
        foreach (FinanceInvoice::query()->where('client_id', $client->id)->where('status', '!=', 'cancelled')->get() as $invoice) {
            $remain = Money::sub(Money::normalize((string) $invoice->total), Money::normalize((string) ($invoice->paid_amount ?? 0)));
            $due = $invoice->due_date ? $invoice->due_date->toDateString() : (string) $invoice->date;
            $push($due, $remain, ['type' => 'finance_invoice', 'number' => $invoice->invoice_number, 'due' => $due]);
        }
        foreach (WorkOrder::query()->where('client_id', $client->id)->where('status', '!=', 'cancelled')->get() as $order) {
            $remain = Money::sub(Money::normalize((string) $order->total), Money::normalize((string) ($order->finance_paid_amount ?? 0)));
            $due = optional($order->delivery_date)->toDateString() ?? $order->created_at->toDateString();
            $push($due, $remain, ['type' => 'work_order', 'number' => $order->invoice_number, 'due' => $due]);
        }

        return ['as_of' => $asOf, 'buckets' => $buckets, 'rows' => $rows, 'total' => array_reduce($buckets, fn ($c, $v) => Money::add($c, $v), '0.00')];
    }

    public function supplierStatement(int $vendorId, ?string $from, ?string $to): array
    {
        $vendor = FinanceVendor::find($vendorId);
        $lines = [];
        foreach (FinanceSupplierBill::query()->where('vendor_id', $vendorId)->get() as $bill) {
            $lines[] = $this->line($bill->bill_date->toDateString(), 'فاتورة مورد '.$bill->bill_number, (string) $bill->total, '0.00', 'supplier_bill', $bill->id);
        }
        foreach (FinancePayment::query()->where('vendor_id', $vendorId)->where('status', 'posted')->get() as $payment) {
            $lines[] = $this->line($payment->payment_date->toDateString(), 'سند صرف '.$payment->payment_no, '0.00', (string) $payment->amount, 'payment', $payment->id);
        }

        return $this->running($lines, $from, $to, ['vendor_id' => $vendorId, 'name' => $vendor?->name]);
    }

    public function supplierAging(int $vendorId, ?string $asOf = null): array
    {
        $asOf = $asOf ?: now()->toDateString();
        $buckets = Aging::emptyBuckets();
        $rows = [];
        foreach (FinanceSupplierBill::query()->where('vendor_id', $vendorId)->get() as $bill) {
            $remain = Money::sub(Money::normalize((string) $bill->total), Money::normalize((string) $bill->paid_amount));
            if (Money::cmp($remain, '0.00') <= 0) {
                continue;
            }
            $due = $bill->due_date ? $bill->due_date->toDateString() : $bill->bill_date->toDateString();
            $bucket = Aging::bucket($due, $asOf);
            $buckets[$bucket] = Money::add($buckets[$bucket], $remain);
            $rows[] = ['number' => $bill->bill_number, 'due' => $due, 'remaining' => $remain, 'bucket' => $bucket];
        }

        return ['as_of' => $asOf, 'buckets' => $buckets, 'rows' => $rows, 'total' => array_reduce($buckets, fn ($c, $v) => Money::add($c, $v), '0.00')];
    }

    public function jobProfitability(?string $from, ?string $to, ?int $clientId = null): array
    {
        $query = WorkOrder::query()->with('client')->where('status', '!=', 'cancelled');
        if ($clientId) {
            $query->where('client_id', $clientId);
        }
        if ($from) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to) {
            $query->whereDate('created_at', '<=', $to);
        }
        $rows = [];
        $totals = ['revenue' => '0.00', 'cost' => '0.00', 'profit' => '0.00'];
        foreach ($query->orderByDesc('id')->limit(500)->get() as $order) {
            $cost = '0.00';
            foreach (FinanceExpense::query()->where('work_order_id', $order->id)->where('status', 'posted')->pluck('amount') as $amount) {
                $cost = Money::add($cost, (string) $amount);
            }
            foreach (FinancePayment::query()->where('work_order_id', $order->id)->where('status', 'posted')->pluck('amount') as $amount) {
                $cost = Money::add($cost, (string) $amount);
            }
            $revenue = Money::normalize((string) $order->total);
            $profit = Money::sub($revenue, $cost);
            $margin = Money::isZero($revenue) ? '0.00' : $this->margin($profit, $revenue);
            $totals['revenue'] = Money::add($totals['revenue'], $revenue);
            $totals['cost'] = Money::add($totals['cost'], $cost);
            $totals['profit'] = Money::add($totals['profit'], $profit);
            $rows[] = [
                'work_order_id' => $order->id,
                'number' => $order->invoice_number,
                'client' => $order->client?->name,
                'product_type' => $order->print_option ?: $order->service_option,
                'revenue' => $revenue,
                'direct_cost' => $cost,
                'gross_profit' => $profit,
                'margin_percent' => $margin,
            ];
        }
        $totals['margin_percent'] = Money::isZero($totals['revenue']) ? '0.00' : $this->margin($totals['profit'], $totals['revenue']);

        return ['rows' => $rows, 'totals' => $totals];
    }

    public function profitAndLoss(?string $from, ?string $to): array
    {
        $revenue = $this->sumDates(FinanceReceipt::query()->where('status', 'posted')->where('funding', 'cash'), 'receipt_date', 'amount', $from, $to);
        $expenses = $this->sumDates(FinanceExpense::query()->where('status', 'posted'), 'expense_date', 'amount', $from, $to);
        $suppliers = $this->sumDates(FinancePayment::query()->where('status', 'posted')->where('payee_type', 'supplier'), 'payment_date', 'amount', $from, $to);
        $profit = Money::sub(Money::sub($revenue, $expenses), $suppliers);

        return compact('revenue', 'expenses', 'suppliers') + ['profit' => $profit, 'from' => $from, 'to' => $to];
    }

    public function cashFlow(?string $from, ?string $to, ?int $safeId = null): array
    {
        $query = SafeTransaction::query()->where('status', 'posted')->whereNotIn('type', ['transfer_in', 'transfer_out']);
        if ($safeId) {
            $query->where('safe_id', $safeId);
        }
        if ($from) {
            $query->whereDate('transaction_date', '>=', $from);
        }
        if ($to) {
            $query->whereDate('transaction_date', '<=', $to);
        }
        $in = '0.00';
        $out = '0.00';
        foreach ($query->get(['direction', 'amount']) as $tx) {
            if ($tx->direction === 'in') {
                $in = Money::add($in, (string) $tx->amount);
            } else {
                $out = Money::add($out, (string) $tx->amount);
            }
        }

        return ['in' => $in, 'out' => $out, 'net' => Money::sub($in, $out), 'from' => $from, 'to' => $to];
    }

    public function dashboard(?array $safeIds, ?int $safeId = null, ?string $currency = null): array
    {
        $this->cheques->remindDue();
        $safeQuery = Safe::query()->where('is_active', true);
        if ($safeIds !== null) {
            $safeQuery->whereIn('id', $safeIds === [] ? [0] : $safeIds);
        }
        if ($safeId) {
            $safeQuery->where('id', $safeId);
        }
        if ($currency) {
            $safeQuery->where('currency', $currency);
        }
        $safes = $safeQuery->get();
        $cash = '0.00';
        $cards = [];
        foreach ($safes as $safe) {
            if ($currency && $safe->currency !== $currency) {
                continue;
            }
            $own = Money::normalize((string) $safe->current_balance);
            $cash = Money::add($cash, $own);
            $cards[] = ['id' => $safe->id, 'name' => $safe->name_ar, 'code' => $safe->code, 'balance' => $own, 'currency' => $safe->currency, 'type' => $safe->type];
        }
        $today = now()->toDateString();
        $monthStart = now()->startOfMonth()->toDateString();
        $safeIds = $safes->pluck('id')->all();
        $incomeToday = $this->sumReceipts($today, $today, $safeIds);
        $expenseToday = $this->sumExpenses($today, $today, $safeIds);
        $incomeMonth = $this->sumReceipts($monthStart, $today, $safeIds);
        $expenseMonth = $this->sumExpenses($monthStart, $today, $safeIds);
        $receivable = $this->totalReceivable();
        $payable = $this->totalPayable();
        $overdue = FinanceInvoice::query()->where('status', '!=', 'cancelled')->where('payment_status', '!=', 'paid')->whereDate('due_date', '<', $today)->count();
        $chequesDue = \App\Models\FinanceCheque::query()->where('status', 'pending')->whereDate('due_date', '<=', now()->addDays(7)->toDateString())->count();
        $pending = SafeTransaction::query()->where('status', 'pending_approval')->whereIn('safe_id', $safeIds === [] ? [0] : $safeIds)->count()
            + FinancePayment::query()->where('status', 'pending_approval')->count()
            + FinanceExpense::query()->where('status', 'pending_approval')->count();
        $inTransit = '0.00';
        $transit = SafeTransfer::query()->where('status', 'pending');
        if ($safeIds) {
            $transit->where(function ($q) use ($safeIds) {
                $q->whereIn('from_safe_id', $safeIds)->orWhereIn('to_safe_id', $safeIds);
            });
        }
        foreach ($transit->pluck('amount') as $amount) {
            $inTransit = Money::add($inTransit, (string) $amount);
        }
        $hours = (int) FinanceSettings::get('pending_transfer_hours', 24);
        $stale = (clone $transit)->where('created_at', '<', now()->subHours($hours))->count();

        return [
            'cash_total' => $cash,
            'safes' => $cards,
            'today_income' => $incomeToday,
            'today_expense' => $expenseToday,
            'month_profit' => Money::sub($incomeMonth, $expenseMonth),
            'receivables' => $receivable,
            'payables' => $payable,
            'overdue_invoices' => $overdue,
            'cheques_due_week' => $chequesDue,
            'pending_approvals' => $pending,
            'in_transit' => $inTransit,
            'stale_transfers' => $stale,
            'alerts' => $this->alerts($safes, $stale),
            'charts' => [
                'income_expense' => $this->monthlyTrend($safeIds),
                'expense_by_category' => $this->expenseByCategory($monthStart, $today),
                'top_debtors' => $this->topDebtors(),
                'cash_by_safe' => $cards,
            ],
        ];
    }

    private function alerts($safes, int $stale): array
    {
        $alerts = [];
        foreach ($safes as $safe) {
            if ($safe->min_balance_alert !== null && Money::cmp((string) $safe->current_balance, (string) $safe->min_balance_alert) <= 0) {
                $alerts[] = ['type' => 'low_balance', 'message' => 'رصيد منخفض: '.$safe->name_ar];
            }
            if ($safe->max_balance_limit !== null && Money::cmp((string) $safe->current_balance, (string) $safe->max_balance_limit) > 0) {
                $alerts[] = ['type' => 'over_limit', 'message' => 'تجاوز السقف: '.$safe->name_ar];
            }
            $yesterday = now()->subDay()->toDateString();
            $hadTx = SafeTransaction::query()->where('safe_id', $safe->id)->whereDate('transaction_date', $yesterday)->where('status', 'posted')->exists();
            $closed = \App\Models\SafeClosing::query()->where('safe_id', $safe->id)->whereDate('business_date', $yesterday)->where('status', 'closed')->exists();
            if ($hadTx && ! $closed) {
                $alerts[] = ['type' => 'unclosed', 'message' => 'يوم غير مقفل: '.$safe->name_ar.' '.$yesterday];
            }
        }
        if ($stale > 0) {
            $alerts[] = ['type' => 'in_transit', 'message' => 'تحويلات لم تُستلم: '.$stale];
        }

        return $alerts;
    }

    private function sumReceipts(string $from, string $to, array $safeIds): string
    {
        $q = FinanceReceipt::query()->where('status', 'posted')->where('funding', 'cash')->whereDate('receipt_date', '>=', $from)->whereDate('receipt_date', '<=', $to);
        $q->whereIn('safe_id', $safeIds === [] ? [0] : $safeIds);
        return $this->fold($q->pluck('amount'));
    }

    private function sumExpenses(string $from, string $to, array $safeIds): string
    {
        $q = FinanceExpense::query()->where('status', 'posted')->whereDate('expense_date', '>=', $from)->whereDate('expense_date', '<=', $to);
        $q->whereIn('safe_id', $safeIds === [] ? [0] : $safeIds);
        return $this->fold($q->pluck('amount'));
    }

    private function totalReceivable(): string
    {
        $sum = '0.00';
        foreach (FinanceInvoice::query()->where('status', '!=', 'cancelled')->get(['total', 'paid_amount']) as $row) {
            $remain = Money::sub(Money::normalize((string) $row->total), Money::normalize((string) ($row->paid_amount ?? 0)));
            if (Money::cmp($remain, '0') > 0) {
                $sum = Money::add($sum, $remain);
            }
        }
        foreach (WorkOrder::query()->where('status', '!=', 'cancelled')->get(['total', 'finance_paid_amount']) as $row) {
            $remain = Money::sub(Money::normalize((string) $row->total), Money::normalize((string) ($row->finance_paid_amount ?? 0)));
            if (Money::cmp($remain, '0') > 0) {
                $sum = Money::add($sum, $remain);
            }
        }

        return $sum;
    }

    private function totalPayable(): string
    {
        $sum = '0.00';
        foreach (FinanceSupplierBill::query()->get(['total', 'paid_amount']) as $row) {
            $remain = Money::sub(Money::normalize((string) $row->total), Money::normalize((string) $row->paid_amount));
            if (Money::cmp($remain, '0') > 0) {
                $sum = Money::add($sum, $remain);
            }
        }

        return $sum;
    }

    private function monthlyTrend(array $safeIds): array
    {
        $rows = [];
        for ($i = 11; $i >= 0; $i--) {
            $start = now()->startOfMonth()->subMonths($i);
            $from = $start->toDateString();
            $to = $start->copy()->endOfMonth()->toDateString();
            $rows[] = [
                'month' => $start->format('Y-m'),
                'income' => $this->sumReceipts($from, $to, $safeIds),
                'expense' => $this->sumExpenses($from, $to, $safeIds),
            ];
        }

        return $rows;
    }

    private function expenseByCategory(string $from, string $to): array
    {
        $grouped = [];
        $rows = FinanceExpense::query()->with('category')->where('status', 'posted')->whereDate('expense_date', '>=', $from)->whereDate('expense_date', '<=', $to)->get();
        foreach ($rows as $row) {
            $name = $row->category?->name_ar ?? 'أخرى';
            $grouped[$name] = Money::add($grouped[$name] ?? '0.00', (string) $row->amount);
        }
        $out = [];
        foreach ($grouped as $name => $amount) {
            $out[] = ['name' => $name, 'amount' => $amount];
        }

        return $out;
    }

    private function topDebtors(): array
    {
        $map = [];
        foreach (FinanceInvoice::query()->where('status', '!=', 'cancelled')->whereNotNull('client_id')->get() as $invoice) {
            $remain = Money::sub(Money::normalize((string) $invoice->total), Money::normalize((string) ($invoice->paid_amount ?? 0)));
            if (Money::cmp($remain, '0') > 0) {
                $map[$invoice->client_id] = Money::add($map[$invoice->client_id] ?? '0.00', $remain);
            }
        }
        uksort($map, function ($a, $b) use ($map) {
            return Money::cmp($map[$b], $map[$a]);
        });
        $top = array_slice($map, 0, 5, true);
        $names = Client::whereIn('id', array_keys($top) ?: [0])->pluck('name', 'id');
        $rows = [];
        foreach ($top as $id => $amount) {
            $rows[] = ['name' => $names[$id] ?? ('#'.$id), 'amount' => $amount];
        }

        return $rows;
    }

    private function line(string $date, string $label, string $debit, string $credit, string $type, int $id): array
    {
        return compact('date', 'label', 'debit', 'credit') + ['type' => $type, 'id' => $id];
    }

    private function running(array $lines, ?string $from, ?string $to, array $party): array
    {
        usort($lines, fn ($a, $b) => [$a['date'], $a['id']] <=> [$b['date'], $b['id']]);
        $balance = '0.00';
        $out = [];
        foreach ($lines as $line) {
            if ($from && $line['date'] < $from) {
                $balance = Money::sub(Money::add($balance, $line['debit']), $line['credit']);
                continue;
            }
            if ($to && $line['date'] > $to) {
                continue;
            }
            $balance = Money::sub(Money::add($balance, $line['debit']), $line['credit']);
            $line['balance'] = $balance;
            $out[] = $line;
        }
        $party['closing_balance'] = $balance;

        return ['party' => $party, 'lines' => $out, 'from' => $from, 'to' => $to];
    }

    private function sumDates($query, string $column, string $amount, ?string $from, ?string $to): string
    {
        if ($from) {
            $query->whereDate($column, '>=', $from);
        }
        if ($to) {
            $query->whereDate($column, '<=', $to);
        }

        return $this->fold($query->pluck($amount));
    }

    private function fold($amounts): string
    {
        $sum = '0.00';
        foreach ($amounts as $amount) {
            $sum = Money::add($sum, (string) $amount);
        }

        return $sum;
    }

    private function margin(string $profit, string $revenue): string
    {
        $profit = Money::normalize($profit);
        $revenue = Money::normalize($revenue);
        if (Money::isZero($revenue)) {
            return '0.00';
        }
        $negative = str_starts_with($profit, '-') !== str_starts_with($revenue, '-');
        $p = (int) str_replace('.', '', ltrim($profit, '-'));
        $r = (int) str_replace('.', '', ltrim($revenue, '-'));
        if ($r === 0) {
            return '0.00';
        }
        $scaled = intdiv($p * 10000, $r);
        $whole = intdiv($scaled, 100);
        $fraction = str_pad((string) ($scaled % 100), 2, '0', STR_PAD_LEFT);

        return ($negative ? '-' : '').$whole.'.'.$fraction;
    }
}
