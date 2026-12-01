<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Client;
use App\Models\FinancePayment;
use App\Models\FinanceSupplierBill;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        private SafeLedger $ledger,
        private SettlementService $settlement,
        private SequenceGenerator $sequences,
        private AuditLogger $audit,
        private FinanceAuthorizer $auth,
    ) {}

    public function createBill(User $user, array $data): FinanceSupplierBill
    {
        $total = Money::fromInput($data['total']);
        $bill = FinanceSupplierBill::create([
            'vendor_id' => $data['vendor_id'] ?? null,
            'bill_number' => $data['bill_number'],
            'bill_date' => $data['bill_date'] ?? now()->toDateString(),
            'due_date' => $data['due_date'] ?? null,
            'total' => $total,
            'paid_amount' => '0.00',
            'currency' => strtoupper($data['currency'] ?? 'EGP'),
            'status' => 'unpaid',
            'notes' => $data['notes'] ?? null,
        ]);
        $this->audit->log($user, 'supplier_bill.create', 'finance_supplier_bill', $bill->id, null, $bill->toArray());

        return $bill;
    }

    public function create(User $user, array $data): FinancePayment
    {
        return DB::transaction(function () use ($user, $data) {
            $amount = Money::fromInput($data['amount']);
            $funding = $data['funding'] ?? 'cash';
            $date = $data['date'] ?? now()->toDateString();
            $needs = $funding === 'cash' && FinanceSettings::requiresApproval($user, $amount);

            if ($funding === 'credit') {
                if (($data['payee_type'] ?? '') !== 'customer' || empty($data['client_id'])) {
                    throw new FinanceException('الصرف من الرصيد الدائن يكون للعميل فقط', 422, 'client_required');
                }
                $client = Client::whereKey($data['client_id'])->lockForUpdate()->firstOrFail();
                if (Money::cmp((string) ($client->finance_credit ?? 0), $amount) < 0) {
                    throw new FinanceException('الرصيد الدائن غير كافٍ', 422, 'insufficient_credit');
                }
                $client->finance_credit = Money::sub((string) $client->finance_credit, $amount);
                $client->save();
                $needs = false;
            }

            $payment = FinancePayment::create([
                'payment_no' => $this->sequences->next('PV'),
                'safe_id' => $funding === 'cash' ? $data['safe_id'] : null,
                'payee_type' => $data['payee_type'],
                'payee_id' => $data['payee_id'] ?? $data['vendor_id'] ?? $data['client_id'] ?? $data['employee_id'] ?? null,
                'payee_name' => $data['payee_name'] ?? null,
                'vendor_id' => $data['vendor_id'] ?? null,
                'employee_id' => $data['employee_id'] ?? null,
                'client_id' => $data['client_id'] ?? null,
                'work_order_id' => $data['work_order_id'] ?? null,
                'supplier_bill_id' => $data['supplier_bill_id'] ?? null,
                'category_id' => $data['category_id'] ?? null,
                'amount' => $amount,
                'currency' => strtoupper($data['currency'] ?? 'EGP'),
                'exchange_rate' => $data['exchange_rate'] ?? 1,
                'payment_date' => $date,
                'payment_method' => $data['payment_method'] ?? 'cash',
                'description' => $data['description'] ?? null,
                'status' => $needs ? 'pending_approval' : 'posted',
                'attachments' => $data['attachments'] ?? null,
                'created_by' => $user->id,
                'approved_by' => $needs ? null : $user->id,
                'approved_at' => $needs ? null : now(),
            ]);

            if (! $needs && $funding === 'cash') {
                $tx = $this->ledger->post($user, $this->ledgerPayload($payment, $amount, $date), true);
                $payment->transaction_id = $tx->id;
                $payment->status = $tx->status;
                $payment->save();
            }
            if ($payment->status === 'posted' && $payment->supplier_bill_id) {
                $this->settlement->applyBillPayment(FinanceSupplierBill::findOrFail($payment->supplier_bill_id), $amount);
            }
            $this->audit->log($user, 'payment.create', 'finance_payment', $payment->id, null, [
                'payment_no' => $payment->payment_no,
                'amount' => $amount,
                'status' => $payment->status,
            ]);

            return $payment->fresh(['safe', 'bill']);
        });
    }

    public function approve(User $user, FinancePayment $payment): FinancePayment
    {
        return DB::transaction(function () use ($user, $payment) {
            $payment = FinancePayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($payment->status !== 'pending_approval') {
                throw new FinanceException('السند ليس بانتظار الاعتماد', 422, 'invalid_status');
            }
            $this->auth->assertCanApprove($user, 'finance.payments.approve', $payment->created_by);
            $tx = $this->ledger->post($user, $this->ledgerPayload($payment, (string) $payment->amount, $payment->payment_date->toDateString()), true);
            $payment->transaction_id = $tx->id;
            $payment->status = 'posted';
            $payment->approved_by = $user->id;
            $payment->approved_at = now();
            $payment->save();
            if ($payment->supplier_bill_id) {
                $this->settlement->applyBillPayment(FinanceSupplierBill::findOrFail($payment->supplier_bill_id), (string) $payment->amount);
            }
            $this->audit->log($user, 'payment.approve', 'finance_payment', $payment->id, ['status' => 'pending_approval'], ['status' => 'posted']);

            return $payment;
        });
    }

    public function reject(User $user, FinancePayment $payment, string $reason): FinancePayment
    {
        $payment = FinancePayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
        if ($payment->status !== 'pending_approval') {
            throw new FinanceException('السند ليس بانتظار الاعتماد', 422, 'invalid_status');
        }
        $this->auth->assertCanApprove($user, 'finance.payments.approve', $payment->created_by);
        $payment->status = 'rejected';
        $payment->rejection_reason = $reason;
        $payment->save();
        $this->audit->log($user, 'payment.reject', 'finance_payment', $payment->id, null, ['status' => 'rejected', 'reason' => $reason]);

        return $payment;
    }

    private function ledgerPayload(FinancePayment $payment, string $amount, string $date): array
    {
        return [
            'safe_id' => $payment->safe_id,
            'type' => 'payment_out',
            'amount' => $amount,
            'date' => $date,
            'description' => $payment->description ?: ('سند صرف '.$payment->payment_no),
            'reference_type' => 'payment',
            'reference_id' => $payment->id,
            'payment_method' => $payment->payment_method,
            'category_id' => $payment->category_id,
            'counterparty_type' => $payment->payee_type === 'supplier' ? 'supplier' : $payment->payee_type,
            'counterparty_id' => $payment->payee_id,
            'counterparty_name' => $payment->payee_name,
            'currency' => $payment->currency,
        ];
    }
}
