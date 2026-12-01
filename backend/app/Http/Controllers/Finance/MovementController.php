<?php

namespace App\Http\Controllers\Finance;

use App\Models\SafeClosing;
use App\Models\SafeTransaction;
use App\Models\SafeTransfer;
use App\Services\Finance\ClosingService;
use App\Services\Finance\IdempotencyGuard;
use App\Services\Finance\SafeLedger;
use App\Services\Finance\TransferService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MovementController extends FinanceController
{
    public function transactions(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = SafeTransaction::query()->with('safe:id,name_ar,code,currency');
            $this->scopeSafes($query, $this->user($request));
            if ($request->filled('safe_id')) {
                $this->safeOrFail($this->user($request), (int) $request->query('safe_id'));
                $query->where('safe_id', (int) $request->query('safe_id'));
            }
            foreach (['type', 'status', 'direction'] as $field) {
                if ($request->filled($field)) {
                    $query->where($field, $request->query($field));
                }
            }
            if ($request->filled('from')) {
                $query->whereDate('transaction_date', '>=', $request->query('from'));
            }
            if ($request->filled('to')) {
                $query->whereDate('transaction_date', '<=', $request->query('to'));
            }
            if ($search = $request->query('q')) {
                $query->where(function ($q) use ($search) {
                    $q->where('transaction_no', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%");
                });
            }

            return $this->ok($this->paginate($query, $request, ['id', 'transaction_date', 'amount', 'transaction_no'], 'transaction_date'));
        });
    }

    public function showTransaction(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $tx = SafeTransaction::with('safe', 'reversalOf')->find($id);
            if (! $tx) {
                return response()->json(['success' => false, 'message' => 'الحركة غير موجودة', 'error_code' => 'not_found'], 404);
            }
            $this->safeOrFail($this->user($request), $tx->safe_id);

            return $this->ok($tx);
        });
    }

    public function approveTransaction(Request $request, SafeLedger $ledger, int $id)
    {
        return $this->run(function () use ($request, $ledger, $id) {
            $tx = SafeTransaction::findOrFail($id);
            $this->safeOrFail($this->user($request), $tx->safe_id);

            return $this->ok($ledger->approve($this->user($request), $tx, 'finance.safe_transactions.approve'), 'تم الاعتماد');
        });
    }

    public function rejectTransaction(Request $request, SafeLedger $ledger, int $id)
    {
        return $this->run(function () use ($request, $ledger, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);
            $tx = SafeTransaction::findOrFail($id);
            $this->safeOrFail($this->user($request), $tx->safe_id);

            return $this->ok($ledger->reject($this->user($request), $tx, 'finance.safe_transactions.approve', $data['reason']), 'تم الرفض');
        });
    }

    public function reverseTransaction(Request $request, SafeLedger $ledger, int $id)
    {
        return $this->run(function () use ($request, $ledger, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);
            $tx = SafeTransaction::findOrFail($id);
            $this->safeOrFail($this->user($request), $tx->safe_id);

            return $this->ok($ledger->reverse($this->user($request), $tx, $data['reason']), 'تم إنشاء القيد العكسي');
        });
    }

    public function transfers(Request $request)
    {
        return $this->run(function () use ($request) {
            $user = $this->user($request);
            $query = SafeTransfer::query()->with('fromSafe:id,name_ar,code', 'toSafe:id,name_ar,code');
            $ids = $this->auth->accessibleSafeIds($user);
            if ($ids !== null) {
                $allowed = $ids === [] ? [0] : $ids;
                $query->where(function ($q) use ($allowed) {
                    $q->whereIn('from_safe_id', $allowed)->orWhereIn('to_safe_id', $allowed);
                });
            }
            if ($request->filled('status')) {
                $query->where('status', $request->query('status'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'created_at', 'amount']));
        });
    }

    public function storeTransfer(Request $request, TransferService $transfers, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $transfers, $guard) {
            $data = $request->validate([
                'from_safe_id' => 'required|integer|exists:safes,id',
                'to_safe_id' => 'required|integer|exists:safes,id',
                'amount' => 'required|numeric|gt:0',
                'date' => 'nullable|date_format:Y-m-d',
                'exchange_rate' => 'nullable|numeric|gt:0',
                'notes' => 'nullable|string',
                'requires_confirmation' => 'nullable|boolean',
            ]);

            return $guard->run($request, $this->user($request), function () use ($transfers, $request, $data) {
                $transfer = $transfers->create($this->user($request), $data);

                return [201, ['success' => true, 'message' => 'تم تسجيل التحويل', 'data' => $transfer]];
            });
        });
    }

    public function confirmTransfer(Request $request, TransferService $transfers, int $id)
    {
        return $this->run(fn () => $this->ok($transfers->confirm($this->user($request), SafeTransfer::findOrFail($id)), 'تم استلام التحويل'));
    }

    public function rejectTransfer(Request $request, TransferService $transfers, int $id)
    {
        return $this->run(function () use ($request, $transfers, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);

            return $this->ok($transfers->reject($this->user($request), SafeTransfer::findOrFail($id), $data['reason']), 'تم رفض التحويل');
        });
    }

    public function closings(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = SafeClosing::query()->with('safe:id,name_ar,code');
            $this->scopeSafes($query, $this->user($request));
            if ($request->filled('safe_id')) {
                $query->where('safe_id', (int) $request->query('safe_id'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'business_date']));
        });
    }

    public function storeClosing(Request $request, ClosingService $closings, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $closings, $guard) {
            $data = $request->validate([
                'safe_id' => 'required|integer|exists:safes,id',
                'business_date' => 'required|date_format:Y-m-d',
                'shift_label' => 'nullable|string|max:50',
                'actual_balance' => 'required|numeric|min:0',
                'reason' => 'nullable|string|max:1000',
                'denominations' => 'nullable|array',
                'denominations.*.value' => 'required|numeric|gt:0',
                'denominations.*.count' => 'required|integer|min:0',
            ]);

            return $guard->run($request, $this->user($request), function () use ($closings, $request, $data) {
                $closing = $closings->close($this->user($request), $data);

                return [201, ['success' => true, 'message' => 'تم تسجيل الإقفال', 'data' => $closing]];
            });
        });
    }

    public function approveClosing(Request $request, ClosingService $closings, int $id)
    {
        return $this->run(fn () => $this->ok($closings->approve($this->user($request), SafeClosing::findOrFail($id)), 'تم اعتماد التسوية'));
    }

    public function reopenClosing(Request $request, ClosingService $closings, int $id)
    {
        return $this->run(function () use ($request, $closings, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);

            return $this->ok($closings->reopen($this->user($request), SafeClosing::findOrFail($id), $data['reason']), 'تم إعادة فتح اليوم');
        });
    }
}
