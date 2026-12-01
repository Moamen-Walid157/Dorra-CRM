<?php

namespace App\Http\Controllers\Finance;

use App\Models\FinanceCategory;
use App\Models\FinanceCheque;
use App\Models\FinanceExpense;
use App\Models\FinancePayment;
use App\Models\FinanceReceipt;
use App\Models\FinanceSupplierBill;
use App\Services\Finance\ChequeService;
use App\Services\Finance\ExpenseService;
use App\Services\Finance\IdempotencyGuard;
use App\Services\Finance\PaymentService;
use App\Services\Finance\ReceiptService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VoucherController extends FinanceController
{
    public function receipts(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinanceReceipt::query()->with('client:id,name', 'safe:id,name_ar,code');
            $this->scopeSafes($query, $this->user($request));
            if ($request->filled('client_id')) {
                $query->where('client_id', (int) $request->query('client_id'));
            }
            if ($request->filled('status')) {
                $query->where('status', $request->query('status'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'receipt_date', 'amount']));
        });
    }

    public function storeReceipt(Request $request, ReceiptService $receipts, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $receipts, $guard) {
            $data = $this->receiptData($request);
            if (($data['funding'] ?? 'cash') === 'cash') {
                $this->safeOrFail($this->user($request), (int) $data['safe_id']);
            }

            return $guard->run($request, $this->user($request), function () use ($receipts, $request, $data) {
                $receipt = $receipts->create($this->user($request), $data);

                return [201, ['success' => true, 'message' => 'تم تسجيل سند القبض', 'data' => $receipt]];
            });
        });
    }

    public function showReceipt(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $receipt = FinanceReceipt::with('allocations', 'client', 'safe', 'transaction')->find($id);
            if (! $receipt) {
                return response()->json(['success' => false, 'message' => 'السند غير موجود', 'error_code' => 'not_found'], 404);
            }
            if ($receipt->safe_id) {
                $this->safeOrFail($this->user($request), $receipt->safe_id);
            }

            return $this->ok($receipt);
        });
    }

    public function receiptPdf(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $receipt = FinanceReceipt::with('allocations', 'client', 'safe')->findOrFail($id);
            if ($receipt->safe_id) {
                $this->safeOrFail($this->user($request), $receipt->safe_id);
            }
            $pdf = Pdf::loadView('finance.voucher', [
                'title' => 'سند قبض',
                'number' => $receipt->receipt_no,
                'date' => optional($receipt->receipt_date)->toDateString(),
                'amount' => (string) $receipt->amount,
                'currency' => $receipt->currency,
                'words' => \App\Services\Finance\AmountInWords::arabic((string) $receipt->amount, $receipt->currency),
                'party' => $receipt->client?->name,
                'safe' => $receipt->safe?->name_ar,
                'description' => $receipt->description,
                'user' => $request->user()->name,
            ])->setPaper('a5');

            return $pdf->download($receipt->receipt_no.'.pdf');
        });
    }

    public function reverseReceipt(Request $request, ReceiptService $receipts, int $id)
    {
        return $this->run(function () use ($request, $receipts, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);

            return $this->ok($receipts->reverse($this->user($request), FinanceReceipt::findOrFail($id), $data['reason']), 'تم عكس السند');
        });
    }

    public function payments(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinancePayment::query()->with('safe:id,name_ar,code');
            $this->scopeSafes($query, $this->user($request));

            return $this->ok($this->paginate($query, $request, ['id', 'payment_date', 'amount']));
        });
    }

    public function storePayment(Request $request, PaymentService $payments, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $payments, $guard) {
            $data = $request->validate([
                'safe_id' => 'required_unless:funding,credit|nullable|integer|exists:safes,id',
                'funding' => 'nullable|in:cash,credit',
                'payee_type' => ['required', Rule::in(['supplier', 'employee', 'customer', 'other'])],
                'payee_id' => 'nullable|integer',
                'payee_name' => 'nullable|string|max:255',
                'vendor_id' => 'nullable|integer',
                'employee_id' => 'nullable|integer',
                'client_id' => 'nullable|integer|exists:clients,id',
                'work_order_id' => 'nullable|integer|exists:work_orders,id',
                'supplier_bill_id' => 'nullable|integer|exists:finance_supplier_bills,id',
                'category_id' => 'nullable|integer|exists:finance_categories,id',
                'amount' => 'required|numeric|gt:0',
                'currency' => 'nullable|string|size:3',
                'date' => 'nullable|date_format:Y-m-d',
                'payment_method' => ['nullable', Rule::in(['cash', 'cheque', 'bank_transfer', 'card', 'wallet'])],
                'description' => 'nullable|string',
            ]);
            if (($data['funding'] ?? 'cash') !== 'credit') {
                $this->safeOrFail($this->user($request), (int) $data['safe_id']);
            }

            return $guard->run($request, $this->user($request), function () use ($payments, $request, $data) {
                return [201, ['success' => true, 'message' => 'تم تسجيل سند الصرف', 'data' => $payments->create($this->user($request), $data)]];
            });
        });
    }

    public function paymentPdf(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $payment = FinancePayment::with('safe')->findOrFail($id);
            if ($payment->safe_id) {
                $this->safeOrFail($this->user($request), $payment->safe_id);
            }
            $pdf = Pdf::loadView('finance.voucher', [
                'title' => 'سند صرف',
                'number' => $payment->payment_no,
                'date' => optional($payment->payment_date)->toDateString(),
                'amount' => (string) $payment->amount,
                'currency' => $payment->currency,
                'words' => \App\Services\Finance\AmountInWords::arabic((string) $payment->amount, $payment->currency),
                'party' => $payment->payee_name,
                'safe' => $payment->safe?->name_ar,
                'description' => $payment->description,
                'user' => $request->user()->name,
            ])->setPaper('a5');

            return $pdf->download($payment->payment_no.'.pdf');
        });
    }

    public function approvePayment(Request $request, PaymentService $payments, int $id)
    {
        return $this->run(fn () => $this->ok($payments->approve($this->user($request), FinancePayment::findOrFail($id)), 'تم اعتماد الصرف'));
    }

    public function rejectPayment(Request $request, PaymentService $payments, int $id)
    {
        return $this->run(function () use ($request, $payments, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);

            return $this->ok($payments->reject($this->user($request), FinancePayment::findOrFail($id), $data['reason']), 'تم الرفض');
        });
    }

    public function bills(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinanceSupplierBill::query();
            if ($request->filled('vendor_id')) {
                $query->where('vendor_id', (int) $request->query('vendor_id'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'bill_date', 'total']));
        });
    }

    public function storeBill(Request $request, PaymentService $payments)
    {
        return $this->run(function () use ($request, $payments) {
            $data = $request->validate([
                'vendor_id' => 'nullable|integer',
                'bill_number' => 'required|string|max:100',
                'bill_date' => 'nullable|date',
                'due_date' => 'nullable|date',
                'total' => 'required|numeric|gt:0',
                'currency' => 'nullable|string|size:3',
                'notes' => 'nullable|string',
            ]);

            return $this->ok($payments->createBill($this->user($request), $data), 'تم تسجيل فاتورة المورد', 201);
        });
    }

    public function expenses(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinanceExpense::query()->with('category:id,name_ar', 'safe:id,name_ar,code');
            $this->scopeSafes($query, $this->user($request));

            return $this->ok($this->paginate($query, $request, ['id', 'expense_date', 'amount']));
        });
    }

    public function storeExpense(Request $request, ExpenseService $expenses, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $expenses, $guard) {
            $data = $request->validate([
                'safe_id' => 'required|integer|exists:safes,id',
                'category_id' => 'required|integer|exists:finance_categories,id',
                'amount' => 'required|numeric|gt:0',
                'currency' => 'nullable|string|size:3',
                'date' => 'nullable|date_format:Y-m-d',
                'description' => 'nullable|string',
                'department_id' => 'nullable|integer',
                'work_order_id' => 'nullable|integer|exists:work_orders,id',
                'cost_center_type' => 'nullable|in:department,work_order',
                'is_recurring' => 'nullable|boolean',
                'recurrence_rule' => 'nullable|string|max:100',
                'attachments' => 'nullable|array',
            ]);
            $this->safeOrFail($this->user($request), (int) $data['safe_id']);

            return $guard->run($request, $this->user($request), function () use ($expenses, $request, $data) {
                return [201, ['success' => true, 'message' => 'تم تسجيل المصروف', 'data' => $expenses->create($this->user($request), $data)]];
            });
        });
    }

    public function approveExpense(Request $request, ExpenseService $expenses, int $id)
    {
        return $this->run(fn () => $this->ok($expenses->approve($this->user($request), FinanceExpense::findOrFail($id)), 'تم اعتماد المصروف'));
    }

    public function rejectExpense(Request $request, ExpenseService $expenses, int $id)
    {
        return $this->run(function () use ($request, $expenses, $id) {
            $data = $request->validate(['reason' => 'required|string|max:1000']);

            return $this->ok($expenses->reject($this->user($request), FinanceExpense::findOrFail($id), $data['reason']), 'تم الرفض');
        });
    }

    public function categories(Request $request)
    {
        return $this->run(fn () => $this->ok(FinanceCategory::query()->orderBy('name_ar')->get()));
    }

    public function storeCategory(Request $request)
    {
        return $this->run(function () use ($request) {
            $data = $request->validate([
                'name_ar' => 'required|string|max:255',
                'name_en' => 'nullable|string|max:255',
                'parent_id' => 'nullable|integer|exists:finance_categories,id',
                'kind' => 'nullable|in:expense,income',
                'code' => 'nullable|string|max:50',
            ]);
            $category = FinanceCategory::create($data + ['is_active' => true]);

            return $this->ok($category, 'تم إضافة البند', 201);
        });
    }

    public function updateCategory(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $category = FinanceCategory::findOrFail($id);
            $data = $request->validate([
                'name_ar' => 'sometimes|required|string|max:255',
                'name_en' => 'nullable|string|max:255',
                'is_active' => 'nullable|boolean',
                'parent_id' => 'nullable|integer',
            ]);
            $category->update($data);

            return $this->ok($category, 'تم تحديث البند');
        });
    }

    public function cheques(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinanceCheque::query();
            if ($request->filled('status')) {
                $query->where('status', $request->query('status'));
            }
            if ($request->filled('direction')) {
                $query->where('direction', $request->query('direction'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'due_date', 'amount']));
        });
    }

    public function storeCheque(Request $request, ChequeService $cheques, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $cheques, $guard) {
            $data = $request->validate([
                'cheque_no' => 'required|string|max:100',
                'direction' => 'required|in:received,issued',
                'bank_name' => 'required|string|max:255',
                'bank_branch' => 'nullable|string|max:255',
                'due_date' => 'required|date',
                'amount' => 'required|numeric|gt:0',
                'currency' => 'nullable|string|size:3',
                'safe_id' => 'nullable|integer|exists:safes,id',
                'client_id' => 'nullable|integer|exists:clients,id',
                'vendor_id' => 'nullable|integer',
                'notes' => 'nullable|string',
            ]);

            return $guard->run($request, $this->user($request), function () use ($cheques, $request, $data) {
                return [201, ['success' => true, 'message' => 'تم تسجيل الشيك', 'data' => $cheques->create($this->user($request), $data)]];
            });
        });
    }

    public function transitionCheque(Request $request, ChequeService $cheques, int $id)
    {
        return $this->run(function () use ($request, $cheques, $id) {
            $data = $request->validate([
                'status' => 'required|in:pending,deposited,cleared,bounced,returned',
                'safe_id' => 'nullable|integer|exists:safes,id',
            ]);
            if (! empty($data['safe_id'])) {
                $this->safeOrFail($this->user($request), (int) $data['safe_id']);
            }

            return $this->ok($cheques->transition($this->user($request), FinanceCheque::findOrFail($id), $data['status'], $data['safe_id'] ?? null), 'تم تحديث الشيك');
        });
    }

    private function receiptData(Request $request): array
    {
        return $request->validate([
            'safe_id' => 'required_unless:funding,credit|nullable|integer|exists:safes,id',
            'client_id' => 'nullable|integer|exists:clients,id',
            'amount' => 'required|numeric|gt:0',
            'funding' => 'nullable|in:cash,credit',
            'currency' => 'nullable|string|size:3',
            'date' => 'nullable|date_format:Y-m-d',
            'payment_method' => ['nullable', Rule::in(['cash', 'cheque', 'bank_transfer', 'card', 'wallet'])],
            'description' => 'nullable|string',
            'allocations' => 'nullable|array',
            'allocations.*.type' => 'required|in:finance_invoice,work_order',
            'allocations.*.id' => 'required|integer',
            'allocations.*.amount' => 'required|numeric|gt:0',
        ]);
    }
}
