<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\SafeClosing;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ClosingService
{
    public function __construct(
        private SafeLedger $ledger,
        private SequenceGenerator $sequences,
        private PeriodLock $periods,
        private AuditLogger $audit,
        private FinanceAuthorizer $auth,
    ) {}

    public function close(User $user, array $data): SafeClosing
    {
        return DB::transaction(function () use ($user, $data) {
            $safe = Safe::whereKey($data['safe_id'])->lockForUpdate()->firstOrFail();
            $this->auth->assertSafe($user, $safe);
            $date = $data['business_date'];
            $shift = (string) ($data['shift_label'] ?? '');
            $exists = SafeClosing::query()
                ->where('safe_id', $safe->id)
                ->whereDate('business_date', $date)
                ->where('shift_label', $shift)
                ->whereIn('status', ['closed', 'pending_approval'])
                ->exists();
            if ($exists) {
                throw new FinanceException('هذا اليوم مقفل بالفعل', 422, 'already_closed');
            }
            $expected = Money::normalize((string) $safe->current_balance);
            $actual = Money::normalize((string) $data['actual_balance']);
            if (Money::cmp($actual, '0.00') < 0) {
                throw new FinanceException('الجرد الفعلي لا يكون سالباً', 422, 'invalid_amount');
            }
            if (! empty($data['denominations'])) {
                $counted = '0.00';
                foreach ($data['denominations'] as $row) {
                    $line = Money::mul(Money::normalize((string) $row['value']), (string) ((int) $row['count']));
                    $counted = Money::add($counted, $line);
                }
                if (Money::cmp($counted, $actual) !== 0) {
                    throw new FinanceException('مجموع الفئات لا يساوي المبلغ المعدود', 422, 'denomination_mismatch');
                }
            }
            $difference = Money::sub($actual, $expected);
            $closing = SafeClosing::create([
                'closing_no' => $this->sequences->next('CLS'),
                'safe_id' => $safe->id,
                'business_date' => $date,
                'shift_label' => $shift,
                'expected_balance' => $expected,
                'actual_balance' => $actual,
                'difference' => $difference,
                'reason' => $data['reason'] ?? null,
                'denominations' => $data['denominations'] ?? null,
                'status' => Money::isZero($difference) ? 'closed' : 'draft',
                'closed_by' => $user->id,
            ]);

            if (! Money::isZero($difference)) {
                $direction = Money::cmp($difference, '0.00') > 0 ? 'in' : 'out';
                $amount = str_starts_with($difference, '-') ? substr($difference, 1) : $difference;
                if (trim((string) ($data['reason'] ?? '')) === '' && $user->role !== 'admin') {
                    throw new FinanceException('سبب العجز أو الزيادة مطلوب', 422, 'reason_required');
                }
                $tx = $this->ledger->post($user, [
                    'safe_id' => $safe->id,
                    'type' => 'adjustment',
                    'direction' => $direction,
                    'amount' => $amount,
                    'date' => $date,
                    'description' => 'تسوية إقفال '.$closing->closing_no,
                    'reference_type' => 'closing',
                    'reference_id' => $closing->id,
                    'force_approval' => true,
                    'currency' => $safe->currency,
                ]);
                $closing->adjustment_transaction_id = $tx->id;
                if ($tx->status === 'posted') {
                    $closing->status = 'closed';
                    $closing->approved_by = $user->id;
                    $closing->approved_at = now();
                } else {
                    $closing->status = 'pending_approval';
                }
                $closing->save();
            }

            $this->audit->log($user, 'closing.create', 'safe_closing', $closing->id, null, [
                'expected' => $expected,
                'actual' => $actual,
                'difference' => $difference,
                'status' => $closing->status,
            ]);

            return $closing->fresh('adjustment');
        });
    }

    public function approve(User $user, SafeClosing $closing): SafeClosing
    {
        return DB::transaction(function () use ($user, $closing) {
            $closing = SafeClosing::whereKey($closing->id)->lockForUpdate()->firstOrFail();
            if ($closing->status !== 'pending_approval' || ! $closing->adjustment) {
                throw new FinanceException('الإقفال ليس بانتظار الاعتماد', 422, 'invalid_status');
            }
            $this->ledger->approve($user, $closing->adjustment, 'finance.safe_closing.approve', true);
            $closing->status = 'closed';
            $closing->approved_by = $user->id;
            $closing->approved_at = now();
            $closing->save();
            $this->audit->log($user, 'closing.approve', 'safe_closing', $closing->id, ['status' => 'pending_approval'], ['status' => 'closed']);

            return $closing;
        });
    }

    public function reopen(User $user, SafeClosing $closing, string $reason): SafeClosing
    {
        return DB::transaction(function () use ($user, $closing, $reason) {
            if (trim($reason) === '') {
                throw new FinanceException('سبب إعادة الفتح مطلوب', 422, 'reason_required');
            }
            $this->auth->assert($user, 'finance.safe_closing.approve');
            $closing = SafeClosing::whereKey($closing->id)->lockForUpdate()->firstOrFail();
            if (! in_array($closing->status, ['closed', 'pending_approval'], true)) {
                throw new FinanceException('لا يمكن إعادة فتح هذا الإقفال', 422, 'invalid_status');
            }
            if ($closing->adjustment && $closing->adjustment->status === 'pending_approval') {
                $this->ledger->reject($user, $closing->adjustment, 'finance.safe_closing.approve', $reason);
            }
            $previous = $closing->status;
            $closing->status = 'reopened';
            $closing->shift_label = 'reopened-'.$closing->id;
            $closing->reopened_by = $user->id;
            $closing->reopened_at = now();
            $closing->reopen_reason = $reason;
            $closing->save();
            $this->audit->log($user, 'closing.reopen', 'safe_closing', $closing->id, ['status' => $previous], ['status' => 'reopened', 'reason' => $reason]);

            return $closing;
        });
    }
}
