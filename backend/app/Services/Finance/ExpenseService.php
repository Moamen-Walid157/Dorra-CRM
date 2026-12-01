<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\FinanceCategory;
use App\Models\FinanceExpense;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ExpenseService
{
    public function __construct(
        private SafeLedger $ledger,
        private SequenceGenerator $sequences,
        private AuditLogger $audit,
        private FinanceAuthorizer $auth,
    ) {}

    public function create(User $user, array $data): FinanceExpense
    {
        return DB::transaction(function () use ($user, $data) {
            $category = FinanceCategory::whereKey($data['category_id'])->first();
            if (! $category || ! $category->is_active) {
                throw new FinanceException('بند المصروف غير صالح', 422, 'invalid_category');
            }
            $amount = Money::fromInput($data['amount']);
            $date = $data['date'] ?? now()->toDateString();
            $needs = FinanceSettings::requiresApproval($user, $amount);
            $expense = FinanceExpense::create([
                'expense_no' => $this->sequences->next('EXP'),
                'safe_id' => $data['safe_id'],
                'category_id' => $category->id,
                'amount' => $amount,
                'currency' => strtoupper($data['currency'] ?? 'EGP'),
                'expense_date' => $date,
                'description' => $data['description'] ?? null,
                'attachments' => $data['attachments'] ?? null,
                'cost_center_type' => $data['cost_center_type'] ?? null,
                'cost_center_id' => $data['cost_center_id'] ?? $data['work_order_id'] ?? $data['department_id'] ?? null,
                'department_id' => $data['department_id'] ?? null,
                'work_order_id' => $data['work_order_id'] ?? null,
                'is_recurring' => (bool) ($data['is_recurring'] ?? false),
                'recurrence_rule' => $data['recurrence_rule'] ?? null,
                'status' => $needs ? 'pending_approval' : 'posted',
                'created_by' => $user->id,
                'approved_by' => $needs ? null : $user->id,
                'approved_at' => $needs ? null : now(),
            ]);
            if (! $needs) {
                $tx = $this->postLedger($user, $expense);
                $expense->transaction_id = $tx->id;
                $expense->status = $tx->status;
                $expense->save();
            }
            $this->audit->log($user, 'expense.create', 'finance_expense', $expense->id, null, [
                'expense_no' => $expense->expense_no,
                'amount' => $amount,
                'status' => $expense->status,
                'recurring' => $expense->is_recurring,
            ]);

            return $expense->fresh(['category', 'safe']);
        });
    }

    public function approve(User $user, FinanceExpense $expense): FinanceExpense
    {
        return DB::transaction(function () use ($user, $expense) {
            $expense = FinanceExpense::whereKey($expense->id)->lockForUpdate()->firstOrFail();
            if ($expense->status !== 'pending_approval') {
                throw new FinanceException('المصروف ليس بانتظار الاعتماد', 422, 'invalid_status');
            }
            $this->auth->assertCanApprove($user, 'finance.expenses.approve', $expense->created_by);
            $tx = $this->postLedger($user, $expense);
            $expense->transaction_id = $tx->id;
            $expense->status = 'posted';
            $expense->approved_by = $user->id;
            $expense->approved_at = now();
            $expense->save();
            $this->audit->log($user, 'expense.approve', 'finance_expense', $expense->id, ['status' => 'pending_approval'], ['status' => 'posted']);

            return $expense;
        });
    }

    public function reject(User $user, FinanceExpense $expense, string $reason): FinanceExpense
    {
        $expense = FinanceExpense::whereKey($expense->id)->firstOrFail();
        if ($expense->status !== 'pending_approval') {
            throw new FinanceException('المصروف ليس بانتظار الاعتماد', 422, 'invalid_status');
        }
        $this->auth->assertCanApprove($user, 'finance.expenses.approve', $expense->created_by);
        $expense->status = 'rejected';
        $expense->rejection_reason = $reason;
        $expense->save();
        $this->audit->log($user, 'expense.reject', 'finance_expense', $expense->id, null, ['reason' => $reason]);

        return $expense;
    }

    private function postLedger(User $user, FinanceExpense $expense)
    {
        return $this->ledger->post($user, [
            'safe_id' => $expense->safe_id,
            'type' => 'payment_out',
            'amount' => (string) $expense->amount,
            'date' => $expense->expense_date->toDateString(),
            'description' => $expense->description ?: ('مصروف '.$expense->expense_no),
            'reference_type' => 'expense',
            'reference_id' => $expense->id,
            'category_id' => $expense->category_id,
            'payment_method' => 'cash',
            'currency' => $expense->currency,
            'counterparty_type' => 'other',
            'counterparty_name' => $expense->category?->name_ar,
        ], true);
    }
}
