<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Client;
use App\Models\FinanceReceipt;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ReceiptService
{
    public function __construct(
        private SafeLedger $ledger,
        private SettlementService $settlement,
        private SequenceGenerator $sequences,
        private AuditLogger $audit,
    ) {}

    public function create(User $user, array $data): FinanceReceipt
    {
        return DB::transaction(function () use ($user, $data) {
            $amount = Money::fromInput($data['amount']);
            $funding = $data['funding'] ?? 'cash';
            $date = $data['date'] ?? now()->toDateString();
            $client = null;
            if (! empty($data['client_id'])) {
                $client = Client::whereKey($data['client_id'])->lockForUpdate()->first();
                if (! $client) {
                    throw new FinanceException('العميل غير موجود', 404, 'client_not_found');
                }
            }

            if ($funding === 'credit') {
                if (! $client) {
                    throw new FinanceException('استخدام الرصيد الدائن يتطلب عميلاً', 422, 'client_required');
                }
                $available = Money::normalize((string) ($client->finance_credit ?? 0));
                if (Money::cmp($available, $amount) < 0) {
                    throw new FinanceException('الرصيد الدائن غير كافٍ', 422, 'insufficient_credit');
                }
            }

            $receipt = FinanceReceipt::create([
                'receipt_no' => $this->sequences->next('RCT'),
                'safe_id' => $funding === 'cash' ? $data['safe_id'] : null,
                'client_id' => $client?->id,
                'amount' => $amount,
                'credit_amount' => '0.00',
                'funding' => $funding,
                'currency' => strtoupper($data['currency'] ?? (string) FinanceSettings::get('default_currency', 'EGP')),
                'exchange_rate' => $data['exchange_rate'] ?? 1,
                'receipt_date' => $date,
                'payment_method' => $data['payment_method'] ?? ($funding === 'credit' ? 'wallet' : 'cash'),
                'description' => $data['description'] ?? null,
                'status' => 'draft',
                'attachments' => $data['attachments'] ?? null,
                'created_by' => $user->id,
            ]);

            $credit = $this->settlement->allocate($receipt, $data['allocations'] ?? []);
            if ($funding === 'credit' && ! Money::isZero($credit)) {
                throw new FinanceException('مبلغ الرصيد الدائن يجب أن يوزَّع بالكامل', 422, 'credit_must_allocate');
            }
            $customerCredit = '0.00';
            if ($receipt->client_id && Money::cmp($credit, '0.00') > 0) {
                $client = Client::whereKey($receipt->client_id)->lockForUpdate()->firstOrFail();
                $client->finance_credit = Money::add((string) ($client->finance_credit ?? 0), $credit);
                $client->save();
                $customerCredit = $credit;
            }

            if ($funding === 'credit') {
                $client = Client::whereKey($receipt->client_id)->lockForUpdate()->firstOrFail();
                $client->finance_credit = Money::sub((string) $client->finance_credit, $amount);
                $client->save();
            } else {
                $tx = $this->ledger->post($user, [
                    'safe_id' => $data['safe_id'],
                    'type' => 'receipt_in',
                    'amount' => $amount,
                    'date' => $date,
                    'description' => $data['description'] ?? ('سند قبض '.$receipt->receipt_no),
                    'reference_type' => 'receipt',
                    'reference_id' => $receipt->id,
                    'payment_method' => $receipt->payment_method,
                    'counterparty_type' => $receipt->client_id ? 'customer' : 'other',
                    'counterparty_id' => $receipt->client_id,
                    'counterparty_name' => $client?->name,
                    'currency' => $receipt->currency,
                    'attachments' => $data['attachments'] ?? null,
                ], true);
                $receipt->transaction_id = $tx->id;
                if ($tx->status !== 'posted') {
                    throw new FinanceException('تعذر ترحيل سند القبض', 422, 'post_failed');
                }
            }

            $receipt->credit_amount = $customerCredit;
            $receipt->status = 'posted';
            $receipt->approved_by = $user->id;
            $receipt->approved_at = now();
            $receipt->save();
            $this->audit->log($user, 'receipt.create', 'finance_receipt', $receipt->id, null, [
                'receipt_no' => $receipt->receipt_no,
                'amount' => $amount,
                'credit_amount' => $customerCredit,
            ]);

            return $receipt->fresh(['allocations', 'client', 'safe']);
        });
    }

    public function reverse(User $user, FinanceReceipt $receipt, string $reason): FinanceReceipt
    {
        return DB::transaction(function () use ($user, $receipt, $reason) {
            $receipt = FinanceReceipt::whereKey($receipt->id)->lockForUpdate()->firstOrFail();
            if ($receipt->status !== 'posted') {
                throw new FinanceException('يمكن عكس السندات المرحّلة فقط', 422, 'invalid_status');
            }
            $this->settlement->undoReceipt($receipt);
            if ($receipt->transaction_id) {
                $this->ledger->reverse($user, $receipt->transaction, $reason, 'finance.receipts.approve');
            } elseif ($receipt->funding === 'credit' && $receipt->client_id) {
                $client = Client::whereKey($receipt->client_id)->lockForUpdate()->first();
                if ($client) {
                    $client->finance_credit = Money::add((string) ($client->finance_credit ?? 0), (string) $receipt->amount);
                    $client->save();
                }
            }
            $receipt->status = 'reversed';
            $receipt->save();
            $this->audit->log($user, 'receipt.reverse', 'finance_receipt', $receipt->id, ['status' => 'posted'], ['status' => 'reversed', 'reason' => $reason]);

            return $receipt->fresh();
        });
    }
}
