<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\SafeTransfer;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class TransferService
{
    public function __construct(
        private FinanceAuthorizer $auth,
        private SafeLedger $ledger,
        private SequenceGenerator $sequences,
        private PeriodLock $periods,
        private AuditLogger $audit,
    ) {}

    public function create(User $user, array $data): SafeTransfer
    {
        return DB::transaction(function () use ($user, $data) {
            $fromId = (int) $data['from_safe_id'];
            $toId = (int) $data['to_safe_id'];
            if ($fromId === $toId) {
                throw new FinanceException('لا يمكن التحويل إلى نفس الخزينة', 422, 'same_safe');
            }
            $ids = [$fromId, $toId];
            sort($ids);
            $locked = Safe::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $from = $locked->get($fromId);
            $to = $locked->get($toId);
            if (! $from || ! $to) {
                throw new FinanceException('الخزينة غير موجودة', 404, 'safe_not_found');
            }
            $this->auth->assertSafe($user, $from);
            $this->auth->assertSafe($user, $to);
            if (! $from->is_active || ! $to->is_active) {
                throw new FinanceException('الخزينة غير مفعّلة', 422, 'safe_inactive');
            }

            $amount = Money::fromInput($data['amount']);
            $date = $data['date'] ?? now()->toDateString();
            $rate = '1';
            $destAmount = $amount;
            if ($from->currency !== $to->currency) {
                if (empty($data['exchange_rate'])) {
                    throw new FinanceException('سعر الصرف مطلوب عند اختلاف العملة', 422, 'exchange_rate_required');
                }
                $rate = (string) $data['exchange_rate'];
                $destAmount = Money::mul($amount, $rate);
            }
            $confirm = (bool) ($data['requires_confirmation'] ?? false);
            $this->periods->assertOpen($from, $date);
            if (! $confirm) {
                $this->periods->assertOpen($to, $date);
            }

            $transfer = SafeTransfer::create([
                'transfer_no' => $this->sequences->next('TRF'),
                'from_safe_id' => $from->id,
                'to_safe_id' => $to->id,
                'amount' => $amount,
                'currency' => $from->currency,
                'exchange_rate' => $rate,
                'destination_amount' => $destAmount,
                'destination_currency' => $to->currency,
                'notes' => $data['notes'] ?? null,
                'status' => $confirm ? 'pending' : 'posted',
                'requires_confirmation' => $confirm,
                'created_by' => $user->id,
            ]);

            $out = $this->ledger->post($user, [
                'safe_id' => $from->id,
                'type' => 'transfer_out',
                'amount' => $amount,
                'date' => $date,
                'description' => 'تحويل صادر '.$transfer->transfer_no.' إلى '.$to->name_ar,
                'reference_type' => 'transfer',
                'reference_id' => $transfer->id,
                'currency' => $from->currency,
                'exchange_rate' => $rate,
                'counterparty_type' => 'safe',
                'counterparty_id' => $to->id,
                'counterparty_name' => $to->name_ar,
            ], true);
            $transfer->out_transaction_id = $out->id;

            if (! $confirm) {
                $in = $this->ledger->post($user, [
                    'safe_id' => $to->id,
                    'type' => 'transfer_in',
                    'amount' => $destAmount,
                    'date' => $date,
                    'description' => 'تحويل وارد '.$transfer->transfer_no.' من '.$from->name_ar,
                    'reference_type' => 'transfer',
                    'reference_id' => $transfer->id,
                    'currency' => $to->currency,
                    'exchange_rate' => $rate,
                    'counterparty_type' => 'safe',
                    'counterparty_id' => $from->id,
                    'counterparty_name' => $from->name_ar,
                ], true);
                $transfer->in_transaction_id = $in->id;
                $transfer->status = 'posted';
                $transfer->received_by = $user->id;
                $transfer->received_at = now();
            }
            $transfer->save();
            $this->audit->log($user, 'transfer.create', 'safe_transfer', $transfer->id, null, [
                'transfer_no' => $transfer->transfer_no,
                'amount' => $amount,
                'status' => $transfer->status,
            ]);

            return $transfer->fresh(['fromSafe', 'toSafe']);
        });
    }

    public function confirm(User $user, SafeTransfer $transfer): SafeTransfer
    {
        return DB::transaction(function () use ($user, $transfer) {
            $transfer = SafeTransfer::whereKey($transfer->id)->lockForUpdate()->firstOrFail();
            if ($transfer->status !== 'pending') {
                throw new FinanceException('التحويل ليس بانتظار الاستلام', 422, 'invalid_status');
            }
            $to = Safe::whereKey($transfer->to_safe_id)->firstOrFail();
            $from = Safe::whereKey($transfer->from_safe_id)->firstOrFail();
            $this->auth->assertSafe($user, $to);
            $date = now()->toDateString();
            $this->periods->assertOpen($to, $date);
            $in = $this->ledger->post($user, [
                'safe_id' => $to->id,
                'type' => 'transfer_in',
                'amount' => (string) $transfer->destination_amount,
                'date' => $date,
                'description' => 'استلام تحويل '.$transfer->transfer_no,
                'reference_type' => 'transfer',
                'reference_id' => $transfer->id,
                'currency' => $to->currency,
                'exchange_rate' => (string) $transfer->exchange_rate,
                'counterparty_type' => 'safe',
                'counterparty_id' => $from->id,
                'counterparty_name' => $from->name_ar,
            ], true);
            $transfer->status = 'received';
            $transfer->in_transaction_id = $in->id;
            $transfer->received_by = $user->id;
            $transfer->received_at = now();
            $transfer->save();
            $this->audit->log($user, 'transfer.receive', 'safe_transfer', $transfer->id, ['status' => 'pending'], ['status' => 'received']);

            return $transfer->fresh(['fromSafe', 'toSafe']);
        });
    }

    public function reject(User $user, SafeTransfer $transfer, string $reason): SafeTransfer
    {
        return DB::transaction(function () use ($user, $transfer, $reason) {
            $transfer = SafeTransfer::whereKey($transfer->id)->lockForUpdate()->firstOrFail();
            if ($transfer->status !== 'pending') {
                throw new FinanceException('التحويل ليس بانتظار الاستلام', 422, 'invalid_status');
            }
            if (trim($reason) === '') {
                throw new FinanceException('سبب الرفض مطلوب', 422, 'reason_required');
            }
            $to = Safe::whereKey($transfer->to_safe_id)->firstOrFail();
            $this->auth->assertSafe($user, $to);
            $out = $transfer->outTransaction;
            if ($out && $out->status === 'posted') {
                $this->ledger->reverse($user, $out, $reason, null);
            }
            $transfer->status = 'rejected';
            $transfer->rejected_reason = $reason;
            $transfer->save();
            $this->audit->log($user, 'transfer.reject', 'safe_transfer', $transfer->id, ['status' => 'pending'], ['status' => 'rejected']);

            return $transfer;
        });
    }
}
