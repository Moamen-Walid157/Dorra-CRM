<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Client;
use App\Models\FinanceInvoice;
use App\Models\FinanceReceipt;
use App\Models\FinanceReceiptAllocation;
use App\Models\FinanceSupplierBill;
use App\Models\User;
use App\Models\WorkOrder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class SettlementService
{
    public function allocate(FinanceReceipt $receipt, array $rows): string
    {
        $sum = '0.00';
        foreach ($rows as $row) {
            $type = $row['type'] ?? $row['allocatable_type'] ?? null;
            $id = (int) ($row['id'] ?? $row['allocatable_id'] ?? 0);
            $amount = Money::fromInput($row['amount']);
            $doc = $this->lockDocument($type, $id);
            $this->assertAcceptsPayment($doc);
            $clientId = $this->clientId($doc);
            if ($receipt->client_id && $clientId && (int) $receipt->client_id !== (int) $clientId) {
                throw new FinanceException('المستند لا يخص هذا العميل', 422, 'client_mismatch');
            }
            if (! $receipt->client_id && $clientId) {
                $receipt->client_id = $clientId;
                $receipt->save();
            }
            $remaining = $this->remaining($doc);
            if (Money::cmp($amount, $remaining) > 0) {
                throw new FinanceException('مبلغ التوزيع أكبر من المتبقي', 422, 'over_allocation');
            }
            $this->changePaid($doc, $amount, false);
            FinanceReceiptAllocation::create([
                'receipt_id' => $receipt->id,
                'allocatable_type' => $type,
                'allocatable_id' => $id,
                'amount' => $amount,
            ]);
            $sum = Money::add($sum, $amount);
        }
        if (Money::cmp($sum, (string) $receipt->amount) > 0) {
            throw new FinanceException('مجموع التوزيع أكبر من مبلغ القبض', 422, 'over_allocation');
        }

        return Money::sub((string) $receipt->amount, $sum);
    }

    public function undoReceipt(FinanceReceipt $receipt): void
    {
        $rows = FinanceReceiptAllocation::query()
            ->where('receipt_id', $receipt->id)
            ->whereNull('reversed_at')
            ->lockForUpdate()
            ->get();
        foreach ($rows as $row) {
            $doc = $this->lockDocument($row->allocatable_type, (int) $row->allocatable_id);
            $this->changePaid($doc, (string) $row->amount, true);
            $row->reversed_at = now();
            $row->save();
        }
        if ($receipt->client_id && Money::cmp((string) $receipt->credit_amount, '0.00') > 0) {
            $client = Client::whereKey($receipt->client_id)->lockForUpdate()->first();
            if ($client && Money::cmp((string) ($client->finance_credit ?? 0), (string) $receipt->credit_amount) < 0) {
                throw new FinanceException('الرصيد الدائن استُخدم ولا يمكن عكس القبض', 422, 'credit_consumed');
            }
            if ($client) {
                $client->finance_credit = Money::sub((string) $client->finance_credit, (string) $receipt->credit_amount);
                $client->save();
            }
        }
    }

    public function releaseDocument(string $type, int $id): void
    {
        DB::transaction(function () use ($type, $id) {
            $rows = FinanceReceiptAllocation::query()
                ->where('allocatable_type', $type)
                ->where('allocatable_id', $id)
                ->whereNull('reversed_at')
                ->lockForUpdate()
                ->get();
            if ($rows->isEmpty()) {
                $doc = $this->findDocument($type, $id);
                if ($doc) {
                    $this->syncStatus($doc, '0.00');
                }

                return;
            }
            foreach ($rows as $row) {
                $doc = $this->lockDocument($type, $id);
                $this->changePaid($doc, (string) $row->amount, true);
                $row->reversed_at = now();
                $row->save();
                $receipt = FinanceReceipt::whereKey($row->receipt_id)->first();
                if ($receipt?->client_id) {
                    $client = Client::whereKey($receipt->client_id)->lockForUpdate()->first();
                    if ($client) {
                        $client->finance_credit = Money::add((string) ($client->finance_credit ?? 0), (string) $row->amount);
                        $client->save();
                    }
                }
            }
        });
    }

    public function applyBillPayment(FinanceSupplierBill $bill, string $amount, bool $subtract = false): void
    {
        $bill = FinanceSupplierBill::whereKey($bill->id)->lockForUpdate()->firstOrFail();
        $paid = Money::normalize((string) $bill->paid_amount);
        $paid = $subtract ? Money::sub($paid, $amount) : Money::add($paid, $amount);
        if (Money::cmp($paid, '0.00') < 0) {
            throw new FinanceException('المدفوع لا يمكن أن يكون سالباً', 422, 'invalid_amount');
        }
        if (Money::cmp($paid, (string) $bill->total) > 0) {
            throw new FinanceException('الدفعة أكبر من المتبقي على فاتورة المورد', 422, 'over_allocation');
        }
        $bill->paid_amount = $paid;
        $bill->status = $this->paymentStatus($paid, (string) $bill->total);
        $bill->save();
    }

    private function lockDocument(?string $type, int $id): Model
    {
        $doc = $this->findDocument($type, $id, true);
        if (! $doc) {
            throw new FinanceException('المستند غير موجود', 404, 'document_not_found');
        }

        return $doc;
    }

    private function findDocument(?string $type, int $id, bool $lock = false): ?Model
    {
        $query = match ($type) {
            'finance_invoice' => FinanceInvoice::query(),
            'work_order' => WorkOrder::query(),
            'supplier_bill' => FinanceSupplierBill::query(),
            default => throw new FinanceException('نوع المستند غير مدعوم', 422, 'invalid_reference'),
        };
        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->find($id);
    }

    private function assertAcceptsPayment(Model $doc): void
    {
        $status = (string) ($doc->status ?? '');
        if ($status === 'cancelled') {
            throw new FinanceException('لا يمكن التحصيل على مستند ملغى', 422, 'document_cancelled');
        }
    }

    private function clientId(Model $doc): ?int
    {
        if ($doc instanceof FinanceInvoice || $doc instanceof WorkOrder) {
            return $doc->client_id ? (int) $doc->client_id : null;
        }

        return null;
    }

    private function remaining(Model $doc): string
    {
        [$total, $paid] = $this->totals($doc);

        return Money::sub($total, $paid);
    }

    private function changePaid(Model $doc, string $amount, bool $subtract): void
    {
        [$total, $paid] = $this->totals($doc);
        $paid = $subtract ? Money::sub($paid, $amount) : Money::add($paid, $amount);
        if (Money::cmp($paid, '0.00') < 0) {
            $paid = '0.00';
        }
        if ($doc instanceof FinanceInvoice) {
            $doc->paid_amount = $paid;
            $doc->payment_status = $this->paymentStatus($paid, $total);
            if ($doc->payment_status === 'paid' && $doc->status !== 'cancelled') {
                $doc->status = 'paid';
            }
            if ($doc->payment_status !== 'paid' && $doc->status === 'paid') {
                $doc->status = 'sent';
            }
        } elseif ($doc instanceof WorkOrder) {
            $doc->finance_paid_amount = $paid;
            $doc->finance_payment_status = $this->paymentStatus($paid, $total);
        } else {
            $doc->paid_amount = $paid;
            $doc->status = $this->paymentStatus($paid, $total);
        }
        $doc->save();
    }

    private function syncStatus(Model $doc, string $paid): void
    {
        $this->changePaid($doc, '0.00', false);
    }

    private function totals(Model $doc): array
    {
        if ($doc instanceof FinanceInvoice) {
            return [Money::normalize((string) $doc->total), Money::normalize((string) ($doc->paid_amount ?? 0))];
        }
        if ($doc instanceof WorkOrder) {
            return [Money::normalize((string) $doc->total), Money::normalize((string) ($doc->finance_paid_amount ?? 0))];
        }

        return [Money::normalize((string) $doc->total), Money::normalize((string) ($doc->paid_amount ?? 0))];
    }

    private function paymentStatus(string $paid, string $total): string
    {
        if (Money::cmp($paid, '0.00') <= 0) {
            return 'unpaid';
        }
        if (Money::cmp($paid, $total) >= 0) {
            return 'paid';
        }

        return 'partial';
    }
}
