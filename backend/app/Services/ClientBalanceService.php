<?php

namespace App\Services;

use App\Models\Client;
use App\Models\ClientBalanceLog;
use App\Models\User;
use App\Models\WorkOrder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Work-order money. The client row is locked inside the same transaction
 * as the balance write. One reversal row points at the original debit.
 */
class ClientBalanceService
{
    public function __construct(private readonly WorkOrderStockService $stock)
    {
    }

    public function debitOrder(WorkOrder $order, float $amount, ?int $userId, string $notes): void
    {
        $amount = round($amount, 2);
        if ($amount <= 0 || $order->stock_consumed_legacy) {
            return;
        }

        DB::transaction(function () use ($order, $amount, $userId, $notes) {
            $existing = $this->originalDebit($order->id);
            if ($existing) {
                return;
            }

            $client = Client::where('id', $order->client_id)->lockForUpdate()->firstOrFail();
            $newBalance = round((float) $client->balance - $amount, 2);
            $client->balance = $newBalance;
            $client->save();

            ClientBalanceLog::create([
                'client_id' => $client->id,
                'amount_delta' => -$amount,
                'balance_after' => $newBalance,
                'reason' => 'work_order',
                'reference_type' => 'work_order',
                'reference_id' => $order->id,
                'notes' => $notes,
                'created_by' => $userId,
            ]);
        });
    }

    public function chargeOnConfirm(WorkOrder $order, ?int $userId): void
    {
        $order->loadMissing('client');
        if ($order->stock_consumed_legacy) {
            return;
        }
        $note = 'خصم من رصيد العميل بفاتورة رقم '.($order->invoice_number ?? $order->id);
        $this->debitOrder($order, (float) $order->total, $userId, $note);
    }

    /**
     * Credit the net still charged for this order. Linked to the original
     * debit so a second reversal cannot be inserted.
     */
    public function reverseOpenCharge(WorkOrder $order, ?int $userId): bool
    {
        return DB::transaction(function () use ($order, $userId) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($locked->stock_consumed_legacy || $this->stock->productionStarted($locked)) {
                return false;
            }

            $debit = $this->originalDebit($locked->id);
            if (! $debit) {
                return false;
            }
            if (ClientBalanceLog::where('reverses_log_id', $debit->id)->lockForUpdate()->exists()) {
                return false;
            }

            $adjustments = (float) ClientBalanceLog::where('reference_type', 'work_order')
                ->where('reference_id', $locked->id)
                ->where('reason', 'work_order_adjustment')
                ->sum('amount_delta');
            $net = round((float) $debit->amount_delta + $adjustments, 2);
            if ($net >= -0.001) {
                return false;
            }

            $credit = round(-$net, 2);
            $client = Client::where('id', $locked->client_id)->lockForUpdate()->firstOrFail();
            $newBalance = round((float) $client->balance + $credit, 2);
            $client->balance = $newBalance;
            $client->save();

            ClientBalanceLog::create([
                'client_id' => $client->id,
                'amount_delta' => $credit,
                'balance_after' => $newBalance,
                'reason' => 'work_order_reversal',
                'reference_type' => 'work_order',
                'reference_id' => $locked->id,
                'reverses_log_id' => $debit->id,
                'notes' => 'إرجاع رصيد أمر الشغل '.($locked->invoice_number ?? $locked->id),
                'created_by' => $userId,
            ]);

            return true;
        });
    }

    public function applyTotalDifference(WorkOrder $order, float $oldTotal, float $newTotal, ?int $userId): void
    {
        $delta = round($newTotal - $oldTotal, 2);
        if (abs($delta) < 0.009) {
            return;
        }
        if ($order->stock_consumed_legacy) {
            throw ValidationException::withMessages([
                'total' => 'لا يمكن تعديل إجمالي أمر قديم تلقائياً. استخدم إضافة رصيد يدوية بسبب.',
            ]);
        }
        if ($this->stock->productionStarted($order)) {
            throw ValidationException::withMessages([
                'total' => 'لا يمكن تعديل الإجمالي بعد بدء الإنتاج.',
            ]);
        }

        DB::transaction(function () use ($order, $delta, $oldTotal, $newTotal, $userId) {
            $debit = $this->originalDebit($order->id);
            if (! $debit || ClientBalanceLog::where('reverses_log_id', $debit->id)->exists()) {
                return;
            }

            $client = Client::where('id', $order->client_id)->lockForUpdate()->firstOrFail();
            $newBalance = round((float) $client->balance - $delta, 2);
            $client->balance = $newBalance;
            $client->save();

            ClientBalanceLog::create([
                'client_id' => $client->id,
                'amount_delta' => round(-$delta, 2),
                'balance_after' => $newBalance,
                'reason' => 'work_order_adjustment',
                'reference_type' => 'work_order',
                'reference_id' => $order->id,
                'notes' => 'تعديل الإجمالي من '.round($oldTotal, 2).' إلى '.round($newTotal, 2),
                'created_by' => $userId,
            ]);
        });
    }

    public function manualCredit(WorkOrder $order, float $amount, string $reason, User $user): ClientBalanceLog
    {
        $amount = round($amount, 2);
        $reason = trim($reason);
        if ($user->role !== 'admin') {
            throw ValidationException::withMessages([
                'status' => 'إضافة الرصيد اليدوية مسموحة للمدير فقط.',
            ]);
        }
        if ($reason === '') {
            throw ValidationException::withMessages([
                'reason' => 'سبب إضافة الرصيد مطلوب.',
            ]);
        }
        if ($amount < 0.01) {
            throw ValidationException::withMessages([
                'amount' => 'المبلغ يجب أن يكون أكبر من صفر.',
            ]);
        }
        if (! $order->stock_consumed_legacy && ! $this->stock->productionStarted($order)) {
            throw ValidationException::withMessages([
                'status' => 'قبل بدء الإنتاج يُرجَع الرصيد تلقائياً عند الإلغاء أو الحذف.',
            ]);
        }

        return DB::transaction(function () use ($order, $amount, $reason, $user) {
            $remaining = $this->remainingCharge($order);
            if ($amount - $remaining > 0.009) {
                throw ValidationException::withMessages([
                    'amount' => 'لا يمكن إرجاع أكثر من المتبقي على الأمر ('.$remaining.').',
                ]);
            }

            $client = Client::where('id', $order->client_id)->lockForUpdate()->firstOrFail();
            $newBalance = round((float) $client->balance + $amount, 2);
            $client->balance = $newBalance;
            $client->save();

            return ClientBalanceLog::create([
                'client_id' => $client->id,
                'amount_delta' => $amount,
                'balance_after' => $newBalance,
                'reason' => 'work_order_manual_credit',
                'reference_type' => 'work_order',
                'reference_id' => $order->id,
                'notes' => $reason,
                'created_by' => $user->id,
            ]);
        });
    }

    private function originalDebit(int $workOrderId): ?ClientBalanceLog
    {
        return ClientBalanceLog::where('reference_type', 'work_order')
            ->where('reference_id', $workOrderId)
            ->where('reason', 'work_order')
            ->where('amount_delta', '<', 0)
            ->orderBy('id')
            ->lockForUpdate()
            ->first();
    }

    private function remainingCharge(WorkOrder $order): float
    {
        $sum = (float) ClientBalanceLog::where('reference_type', 'work_order')
            ->where('reference_id', $order->id)
            ->sum('amount_delta');
        $remaining = round(-$sum, 2);
        if ($remaining < 0.01 && $order->stock_consumed_legacy && $sum > -0.001 && $sum < 0.001) {
            $remaining = round((float) $order->total, 2);
        }

        return max(0, $remaining);
    }
}
