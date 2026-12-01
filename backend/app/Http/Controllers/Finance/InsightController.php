<?php

namespace App\Http\Controllers\Finance;

use App\Models\Client;
use App\Models\FinanceAuditLog;
use App\Models\FinanceReceiptAllocation;
use App\Models\Role;
use App\Models\Safe;
use App\Models\User;
use App\Models\WorkOrder;
use App\Services\Finance\CreditLimitService;
use App\Services\Finance\FinanceSettings;
use App\Services\Finance\ReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class InsightController extends FinanceController
{
    public function dashboard(Request $request, ReportService $reports)
    {
        return $this->run(function () use ($request, $reports) {
            $user = $this->user($request);
            $safeId = $request->filled('safe_id') ? (int) $request->query('safe_id') : null;
            if ($safeId) {
                $this->safeOrFail($user, $safeId);
            }

            return $this->ok($reports->dashboard(
                $this->auth->accessibleSafeIds($user),
                $safeId,
                $request->query('currency')
            ));
        });
    }

    public function customerStatement(Request $request, ReportService $reports, int $clientId)
    {
        return $this->run(function () use ($request, $reports, $clientId) {
            $client = Client::findOrFail($clientId);
            $data = $reports->customerStatement($client, $request->query('from'), $request->query('to'));
            $data['aging'] = $reports->customerAging($client, $request->query('as_of'));

            return $this->respondReport($request, 'كشف حساب عميل', $data, $this->statementRows($data));
        });
    }

    public function supplierStatement(Request $request, ReportService $reports, int $vendorId)
    {
        return $this->run(function () use ($request, $reports, $vendorId) {
            $data = $reports->supplierStatement($vendorId, $request->query('from'), $request->query('to'));
            $data['aging'] = $reports->supplierAging($vendorId, $request->query('as_of'));

            return $this->respondReport($request, 'كشف حساب مورد', $data, $this->statementRows($data));
        });
    }

    public function creditLimit(Request $request, CreditLimitService $credit, int $clientId)
    {
        return $this->run(function () use ($request, $credit, $clientId) {
            $client = Client::findOrFail($clientId);
            $data = $request->validate(['credit_limit' => 'nullable|numeric|min:0']);
            $client->credit_limit = $data['credit_limit'] === null || $data['credit_limit'] === '' ? null : $data['credit_limit'];
            $client->save();

            return $this->ok([
                'credit_limit' => $client->credit_limit,
                'outstanding' => $credit->outstanding($client),
                'finance_credit' => $client->finance_credit,
            ], 'تم تحديث الحد الائتماني');
        });
    }

    public function customerBalance(Request $request, ReportService $reports, CreditLimitService $credit, int $clientId)
    {
        return $this->run(function () use ($reports, $credit, $clientId) {
            $client = Client::findOrFail($clientId);

            return $this->ok([
                'prepaid_balance' => $client->balance,
                'finance_credit' => $client->finance_credit,
                'credit_limit' => $client->credit_limit,
                'outstanding' => $credit->outstanding($client),
                'aging' => $reports->customerAging($client),
            ]);
        });
    }

    public function invoiceHistory(int $invoiceId)
    {
        return $this->run(function () use ($invoiceId) {
            $rows = FinanceReceiptAllocation::query()
                ->with('receipt:id,receipt_no,receipt_date,status,amount')
                ->where('allocatable_type', 'finance_invoice')
                ->where('allocatable_id', $invoiceId)
                ->orderByDesc('id')
                ->get();

            return $this->ok($rows);
        });
    }

    public function jobProfit(Request $request, ReportService $reports, int $workOrderId)
    {
        return $this->run(function () use ($reports, $workOrderId) {
            $order = WorkOrder::findOrFail($workOrderId);
            $report = $reports->jobProfitability(null, null, $order->client_id);
            $row = collect($report['rows'])->firstWhere('work_order_id', $order->id);

            return $this->ok($row ?: [
                'work_order_id' => $order->id,
                'number' => $order->invoice_number,
                'revenue' => (string) $order->total,
                'direct_cost' => '0.00',
                'gross_profit' => (string) $order->total,
                'margin_percent' => '100.00',
            ]);
        });
    }

    public function report(Request $request, ReportService $reports, string $report)
    {
        return $this->run(function () use ($request, $reports, $report) {
            $user = $this->user($request);
            $from = $request->query('from');
            $to = $request->query('to');
            $data = match ($report) {
                'safe-statement' => $reports->safeStatement($this->safeOrFail($user, (int) $request->query('safe_id')), $from, $to),
                'income' => ['total' => $reports->profitAndLoss($from, $to)['revenue'], 'from' => $from, 'to' => $to],
                'expenses' => ['total' => $reports->profitAndLoss($from, $to)['expenses'], 'rows' => \App\Models\FinanceExpense::query()->where('status', 'posted')->when($from, fn ($q) => $q->whereDate('expense_date', '>=', $from))->when($to, fn ($q) => $q->whereDate('expense_date', '<=', $to))->limit(500)->get()],
                'customer-aging' => $request->filled('client_id')
                    ? $reports->customerAging(Client::findOrFail((int) $request->query('client_id')), $request->query('as_of'))
                    : ['rows' => []],
                'supplier-aging' => $reports->supplierAging((int) $request->query('vendor_id'), $request->query('as_of')),
                'cash-flow' => $reports->cashFlow($from, $to, $request->filled('safe_id') ? (int) $request->query('safe_id') : null),
                'profit-loss' => $reports->profitAndLoss($from, $to),
                'job-profitability' => $reports->jobProfitability($from, $to, $request->filled('client_id') ? (int) $request->query('client_id') : null),
                'transfers' => ['rows' => \App\Models\SafeTransfer::query()->latest()->limit(500)->get()],
                'closings' => ['rows' => \App\Models\SafeClosing::query()->latest()->limit(500)->get()],
                'audit' => ['rows' => FinanceAuditLog::query()->latest('id')->limit(500)->get()],
                default => throw new \App\Exceptions\FinanceException('التقرير غير موجود', 404, 'not_found'),
            };
            $rows = $data['lines'] ?? $data['rows'] ?? [$data];

            return $this->respondReport($request, $report, $data, is_array($rows) ? $rows : $rows->toArray());
        });
    }

    public function audit(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = FinanceAuditLog::query()->with('user:id,name');
            if ($request->filled('action')) {
                $query->where('action', $request->query('action'));
            }
            if ($request->filled('entity_type')) {
                $query->where('entity_type', $request->query('entity_type'));
            }

            return $this->ok($this->paginate($query, $request, ['id', 'created_at', 'action']));
        });
    }

    public function settings()
    {
        return $this->run(fn () => $this->ok([
            'approval_threshold' => FinanceSettings::get('approval_threshold'),
            'pending_transfer_hours' => FinanceSettings::get('pending_transfer_hours'),
            'default_currency' => FinanceSettings::get('default_currency'),
            'max_balance_mode' => FinanceSettings::get('max_balance_mode'),
            'credit_limit_mode' => FinanceSettings::get('credit_limit_mode'),
            'roles' => Role::with('permissionRows:id,role_id,permission')->get(),
        ]));
    }

    public function updateSettings(Request $request)
    {
        return $this->run(function () use ($request) {
            $data = $request->validate([
                'approval_threshold' => 'nullable|numeric|min:0',
                'pending_transfer_hours' => 'nullable|integer|min:1|max:720',
                'default_currency' => 'nullable|string|size:3',
                'max_balance_mode' => 'nullable|in:block,warn',
                'credit_limit_mode' => 'nullable|in:block,warn',
            ]);
            foreach ($data as $key => $value) {
                if ($value !== null) {
                    FinanceSettings::put($key, $key === 'default_currency' ? strtoupper($value) : $value, $request->user()->id);
                }
            }

            return $this->ok($data, 'تم حفظ الإعدادات');
        });
    }

    public function users()
    {
        return $this->run(function () {
            $users = User::query()->with('roles:id,slug,name')->orderBy('name')->get(['id', 'name', 'email', 'role']);

            return $this->ok($users);
        });
    }

    public function assignRole(Request $request)
    {
        return $this->run(function () use ($request) {
            $data = $request->validate([
                'user_id' => 'required|integer|exists:users,id',
                'role' => 'required|in:finance,finance_manager',
                'attach' => 'nullable|boolean',
            ]);
            $user = User::findOrFail($data['user_id']);
            $role = Role::where('slug', $data['role'])->firstOrFail();
            if (($data['attach'] ?? true) === false) {
                $user->roles()->detach($role->id);
            } else {
                $user->roles()->syncWithoutDetaching([$role->id]);
            }

            return $this->ok($user->load('roles:id,slug,name'), 'تم تحديث الدور');
        });
    }

    private function respondReport(Request $request, string $title, array $data, array $rows)
    {
        $format = $request->query('export');
        if ($format === 'csv') {
            $flat = [];
            foreach ($rows as $row) {
                $flat[] = array_map(fn ($value) => is_scalar($value) || $value === null ? $value : json_encode($value, JSON_UNESCAPED_UNICODE), (array) $row);
            }
            $header = $flat ? array_keys((array) $rows[0]) : ['empty'];

            return $this->csv($title.'.csv', $header, $flat ?: [[]]);
        }
        if ($format === 'pdf') {
            $pdf = Pdf::loadView('finance.report', ['title' => $title, 'data' => $data])->setPaper('a4', 'landscape');

            return $pdf->download($title.'.pdf');
        }

        return $this->ok($data);
    }

    private function statementRows(array $data): array
    {
        return $data['lines'] ?? [];
    }
}
