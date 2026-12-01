<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\SafeTransaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class SafeLedger
{
    public function __construct(
        private FinanceAuthorizer $auth,
        private PeriodLock $periods,
        private SequenceGenerator $sequences,
        private AuditLogger $audit,
        private AlertService $alerts,
    ) {}

    public function post(User $user, array $data, bool $bypassApproval = false, bool $bypassLock = false, bool $skipSafeAcl = false): SafeTransaction
    {
        return DB::transaction(function () use ($user, $data, $bypassApproval, $bypassLock, $skipSafeAcl) {
            $safe = Safe::whereKey($data['safe_id'])->lockForUpdate()->first();
            if (! $safe) {
                throw new FinanceException('الخزينة غير موجودة', 404, 'safe_not_found');
            }
            if (! $skipSafeAcl) {
                $this->auth->assertSafe($user, $safe);
            }
            if (! $safe->is_active) {
                throw new FinanceException('الخزينة غير مفعّلة', 422, 'safe_inactive');
            }

            $amount = Money::fromInput($data['amount']);
            $date = $this->date($data['date'] ?? now()->toDateString());
            $this->periods->assertOpen($safe, $date, $bypassLock);

            $direction = $data['direction'] ?? $this->directionFor($data['type']);
            if (! in_array($direction, ['in', 'out'], true)) {
                throw new FinanceException('اتجاه الحركة غير صالح', 422, 'invalid_direction');
            }

            $forced = ! empty($data['force_approval']) && $user->role !== 'admin';
            $byThreshold = $this->approvalApplies($data['type']) && FinanceSettings::requiresApproval($user, $amount);
            $needsApproval = ! $bypassApproval && ($forced || $byThreshold);

            $before = Money::normalize((string) $safe->current_balance);
            $status = $needsApproval ? 'pending_approval' : 'posted';
            $after = $before;
            if (! $needsApproval) {
                $after = $this->move($safe, $direction, $amount, $before);
            }

            $tx = SafeTransaction::create([
                'transaction_no' => $this->sequences->next($this->prefix($data['type'])),
                'safe_id' => $safe->id,
                'type' => $data['type'],
                'direction' => $direction,
                'amount' => $amount,
                'currency' => $data['currency'] ?? $safe->currency,
                'exchange_rate' => $data['exchange_rate'] ?? 1,
                'balance_before' => $before,
                'balance_after' => $after,
                'transaction_date' => $date,
                'description' => $data['description'] ?? null,
                'category_id' => $data['category_id'] ?? null,
                'reference_type' => $data['reference_type'] ?? null,
                'reference_id' => $data['reference_id'] ?? null,
                'payment_method' => $data['payment_method'] ?? null,
                'counterparty_type' => $data['counterparty_type'] ?? null,
                'counterparty_id' => $data['counterparty_id'] ?? null,
                'counterparty_name' => $data['counterparty_name'] ?? null,
                'attachments' => $data['attachments'] ?? null,
                'status' => $status,
                'created_by' => $user->id,
                'approved_by' => $status === 'posted' ? $user->id : null,
                'approved_at' => $status === 'posted' ? now() : null,
                'reversal_of_id' => $data['reversal_of_id'] ?? null,
            ]);

            $this->audit->log($user, $status === 'posted' ? 'ledger.post' : 'ledger.submit', 'safe_transaction', $tx->id, null, [
                'transaction_no' => $tx->transaction_no,
                'safe_id' => $safe->id,
                'amount' => $amount,
                'status' => $status,
            ]);

            if ($status === 'posted') {
                $this->alerts->afterBalanceChange($safe, $before, $after);
            }

            return $tx->fresh();
        });
    }

    public function approve(User $user, SafeTransaction $tx, string $permission, bool $bypassLock = false): SafeTransaction
    {
        return DB::transaction(function () use ($user, $tx, $permission, $bypassLock) {
            $tx = SafeTransaction::whereKey($tx->id)->lockForUpdate()->firstOrFail();
            if ($tx->status !== 'pending_approval') {
                throw new FinanceException('الحركة ليست بانتظار الاعتماد', 422, 'invalid_status');
            }
            $this->auth->assertCanApprove($user, $permission, $tx->created_by);
            $safe = Safe::whereKey($tx->safe_id)->lockForUpdate()->firstOrFail();
            $this->auth->assertSafe($user, $safe);
            $date = $tx->transaction_date->toDateString();
            $this->periods->assertOpen($safe, $date, $bypassLock || $tx->reference_type === 'closing');
            $before = Money::normalize((string) $safe->current_balance);
            $after = $this->move($safe, $tx->direction, Money::normalize((string) $tx->amount), $before);
            $tx->status = 'posted';
            $tx->balance_before = $before;
            $tx->balance_after = $after;
            $tx->approved_by = $user->id;
            $tx->approved_at = now();
            $tx->save();
            $this->audit->log($user, 'ledger.approve', 'safe_transaction', $tx->id, ['status' => 'pending_approval'], ['status' => 'posted', 'balance_after' => $after]);
            $this->alerts->afterBalanceChange($safe, $before, $after);

            return $tx->fresh();
        });
    }

    public function reject(User $user, SafeTransaction $tx, string $permission, string $reason): SafeTransaction
    {
        return DB::transaction(function () use ($user, $tx, $permission, $reason) {
            $tx = SafeTransaction::whereKey($tx->id)->lockForUpdate()->firstOrFail();
            if ($tx->status !== 'pending_approval') {
                throw new FinanceException('الحركة ليست بانتظار الاعتماد', 422, 'invalid_status');
            }
            if (trim($reason) === '') {
                throw new FinanceException('سبب الرفض مطلوب', 422, 'reason_required');
            }
            $this->auth->assertCanApprove($user, $permission, $tx->created_by);
            $tx->status = 'rejected';
            $tx->rejection_reason = $reason;
            $tx->approved_by = $user->id;
            $tx->approved_at = now();
            $tx->save();
            $this->audit->log($user, 'ledger.reject', 'safe_transaction', $tx->id, ['status' => 'pending_approval'], ['status' => 'rejected', 'reason' => $reason]);

            return $tx;
        });
    }

    public function reverse(User $user, SafeTransaction $tx, string $reason, ?string $permission = 'finance.safe_transactions.approve'): SafeTransaction
    {
        if (trim($reason) === '') {
            throw new FinanceException('سبب العكس مطلوب', 422, 'reason_required');
        }

        return DB::transaction(function () use ($user, $tx, $reason, $permission) {
            $tx = SafeTransaction::whereKey($tx->id)->lockForUpdate()->firstOrFail();
            if ($tx->status !== 'posted') {
                throw new FinanceException('يمكن عكس الحركات المرحّلة فقط', 422, 'invalid_status');
            }
            if ($tx->type === 'reversal') {
                throw new FinanceException('لا يمكن عكس قيد عكسي', 422, 'invalid_status');
            }
            if ($permission !== null) {
                $this->auth->assertCanApprove($user, $permission, $tx->created_by);
            }
            $this->auth->assertSafe($user, $tx->safe);
            $reversal = $this->post($user, [
                'safe_id' => $tx->safe_id,
                'type' => 'reversal',
                'direction' => $tx->direction === 'in' ? 'out' : 'in',
                'amount' => (string) $tx->amount,
                'date' => now()->toDateString(),
                'description' => 'عكس '.$tx->transaction_no.' — '.$reason,
                'reference_type' => 'transaction',
                'reference_id' => $tx->id,
                'reversal_of_id' => $tx->id,
                'currency' => $tx->currency,
                'exchange_rate' => (string) $tx->exchange_rate,
                'payment_method' => $tx->payment_method,
                'counterparty_type' => $tx->counterparty_type,
                'counterparty_id' => $tx->counterparty_id,
                'counterparty_name' => $tx->counterparty_name,
            ], true, false);
            $tx->status = 'reversed';
            $tx->reversed_by = $user->id;
            $tx->reversed_at = now();
            $tx->reversal_reason = $reason;
            $tx->save();
            $this->audit->log($user, 'ledger.reverse', 'safe_transaction', $tx->id, ['status' => 'posted'], [
                'status' => 'reversed',
                'reversal_id' => $reversal->id,
                'reason' => $reason,
            ]);

            return $reversal;
        });
    }

    private function move(Safe $safe, string $direction, string $amount, string $before): string
    {
        if ($direction === 'out') {
            if (! $safe->allow_negative && Money::cmp($before, $amount) < 0) {
                throw new FinanceException('رصيد الخزينة غير كافٍ', 422, 'insufficient_balance');
            }
            $after = Money::sub($before, $amount);
        } else {
            $after = Money::add($before, $amount);
            if ($safe->max_balance_limit !== null && Money::cmp($after, (string) $safe->max_balance_limit) > 0) {
                $mode = (string) FinanceSettings::get('max_balance_mode', 'block');
                if ($mode !== 'warn') {
                    throw new FinanceException('الحركة تتجاوز الحد الأعلى للخزينة', 422, 'max_balance_exceeded');
                }
            }
        }

        $version = (int) $safe->balance_version;
        $updated = DB::table('safes')
            ->where('id', $safe->id)
            ->where('balance_version', $version)
            ->update([
                'current_balance' => $after,
                'balance_version' => $version + 1,
                'updated_at' => now(),
            ]);
        if ($updated !== 1) {
            throw new FinanceException('تعارض في تحديث الرصيد، أعد المحاولة', 409, 'concurrency_conflict');
        }
        $safe->current_balance = $after;
        $safe->balance_version = $version + 1;

        return $after;
    }

    private function approvalApplies(string $type): bool
    {
        return in_array($type, ['payment_out', 'adjustment'], true);
    }

    private function directionFor(string $type): string
    {
        return match ($type) {
            'payment_out', 'transfer_out' => 'out',
            'receipt_in', 'transfer_in', 'opening_balance' => 'in',
            default => throw new FinanceException('نوع الحركة يحتاج اتجاهاً', 422, 'invalid_direction'),
        };
    }

    private function prefix(string $type): string
    {
        return match ($type) {
            'receipt_in' => 'RCV',
            'payment_out' => 'PAY',
            'transfer_in' => 'TIN',
            'transfer_out' => 'TOUT',
            'opening_balance' => 'OPN',
            'adjustment' => 'ADJ',
            'reversal' => 'REV',
            default => 'TXN',
        };
    }

    private function date(string $date): string
    {
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            throw new FinanceException('التاريخ غير صالح', 422, 'invalid_date');
        }

        return $date;
    }
}
