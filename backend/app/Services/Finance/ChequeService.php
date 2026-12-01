<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\FinanceCheque;
use App\Models\Notification;
use App\Models\Safe;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ChequeService
{
    public function __construct(
        private SafeLedger $ledger,
        private AuditLogger $audit,
    ) {}

    public function create(User $user, array $data): FinanceCheque
    {
        $cheque = FinanceCheque::create([
            'cheque_no' => $data['cheque_no'],
            'direction' => $data['direction'],
            'bank_name' => $data['bank_name'],
            'bank_branch' => $data['bank_branch'] ?? null,
            'due_date' => $data['due_date'],
            'amount' => Money::fromInput($data['amount']),
            'currency' => strtoupper($data['currency'] ?? 'EGP'),
            'status' => 'pending',
            'safe_id' => $data['safe_id'] ?? null,
            'client_id' => $data['client_id'] ?? null,
            'vendor_id' => $data['vendor_id'] ?? null,
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);
        $this->audit->log($user, 'cheque.create', 'finance_cheque', $cheque->id, null, $cheque->only(['cheque_no', 'amount', 'direction']));

        return $cheque;
    }

    public function transition(User $user, FinanceCheque $cheque, string $status, ?int $safeId = null): FinanceCheque
    {
        return DB::transaction(function () use ($user, $cheque, $status, $safeId) {
            $cheque = FinanceCheque::whereKey($cheque->id)->lockForUpdate()->firstOrFail();
            $allowed = ['pending', 'deposited', 'cleared', 'bounced', 'returned'];
            if (! in_array($status, $allowed, true)) {
                throw new FinanceException('حالة الشيك غير صالحة', 422, 'invalid_status');
            }
            if ($cheque->status === 'cleared' && $status === 'bounced') {
                if ($cheque->transaction && $cheque->transaction->status === 'posted') {
                    $this->ledger->reverse($user, $cheque->transaction, 'شيك مرتد '.$cheque->cheque_no, 'finance.cheques.approve');
                }
                $cheque->status = 'bounced';
                $cheque->save();
                $this->audit->log($user, 'cheque.bounce', 'finance_cheque', $cheque->id, null, ['status' => 'bounced']);

                return $cheque;
            }
            if ($status === 'cleared') {
                if ($cheque->status === 'cleared') {
                    throw new FinanceException('الشيك مقبوض بالفعل', 422, 'invalid_status');
                }
                $safe = Safe::whereKey($safeId ?: $cheque->safe_id)->first();
                if (! $safe) {
                    throw new FinanceException('اختر خزينة البنك لترحيل الشيك', 422, 'safe_required');
                }
                $type = $cheque->direction === 'issued' ? 'payment_out' : 'receipt_in';
                $tx = $this->ledger->post($user, [
                    'safe_id' => $safe->id,
                    'type' => $type,
                    'amount' => (string) $cheque->amount,
                    'date' => now()->toDateString(),
                    'description' => 'تحصيل شيك '.$cheque->cheque_no,
                    'reference_type' => 'cheque',
                    'reference_id' => $cheque->id,
                    'payment_method' => 'cheque',
                    'currency' => $cheque->currency,
                    'counterparty_type' => $cheque->client_id ? 'customer' : ($cheque->vendor_id ? 'supplier' : 'other'),
                    'counterparty_id' => $cheque->client_id ?: $cheque->vendor_id,
                ], true);
                $cheque->transaction_id = $tx->id;
                $cheque->safe_id = $safe->id;
                $cheque->status = 'cleared';
                $cheque->save();
                $this->audit->log($user, 'cheque.clear', 'finance_cheque', $cheque->id, null, ['status' => 'cleared', 'transaction_id' => $tx->id]);

                return $cheque->fresh();
            }
            $cheque->status = $status;
            if ($safeId) {
                $cheque->safe_id = $safeId;
            }
            $cheque->save();
            $this->audit->log($user, 'cheque.update', 'finance_cheque', $cheque->id, null, ['status' => $status]);

            return $cheque;
        });
    }

    public function remindDue(): int
    {
        if (! Schema::hasTable('notifications')) {
            return 0;
        }
        $sent = 0;
        $due = FinanceCheque::query()
            ->where('status', 'pending')
            ->whereNull('reminder_sent_at')
            ->whereDate('due_date', '<=', now()->addDays(7)->toDateString())
            ->get();
        $managers = User::query()->where('role', 'admin')->orWhereHas('roles', fn ($q) => $q->where('slug', 'finance_manager'))->pluck('id');
        foreach ($due as $cheque) {
            foreach ($managers as $userId) {
                Notification::create([
                    'user_id' => $userId,
                    'type' => 'warning',
                    'title' => 'شيك مستحق',
                    'message' => 'الشيك '.$cheque->cheque_no.' يستحق في '.$cheque->due_date->toDateString(),
                    'link' => '/?tab=finance&sub=treasury-cheques',
                ]);
            }
            $cheque->reminder_sent_at = now();
            $cheque->save();
            $sent++;
        }

        return $sent;
    }
}
