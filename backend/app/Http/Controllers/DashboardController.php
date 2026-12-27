<?php

namespace App\Http\Controllers;

use App\Models\Operation;
use App\Models\WorkOrder;
use App\Models\Client;
use App\Models\Contract;
use App\Models\Employee;
use App\Models\TaxDeclaration;
use App\Models\Payment;
use App\Models\FinanceInvoice;
use App\Models\FinanceCashTransaction;
use App\Models\FinanceVendor;
use App\Models\StoreContent;
use App\Models\InventoryType;
use App\Models\EmployeeReport;
use App\Models\OperationReport;
use App\Models\PrinterGroup;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class DashboardController extends Controller
{
    /**
     * Operations stats (مهام التشغيل - from Operation model).
     */
    public function operationsStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonth()->endOfMonth();

        $total = Operation::count();
        $completed = Operation::where('status', 'مكتمل')->count();
        $inProgress = Operation::where('status', 'قيد التنفيذ')->count();
        $overdue = Operation::where('due_date', '<', $now->toDateString())
            ->whereNotIn('status', ['مكتمل', 'ملغي'])
            ->count();

        $completedThisMonth = Operation::where('status', 'مكتمل')
            ->whereBetween('updated_at', [$startOfMonth, $now])
            ->count();
        $completedLastMonth = Operation::where('status', 'مكتمل')
            ->whereBetween('updated_at', [$startOfLastMonth, $endOfLastMonth])
            ->count();
        $overdueLastMonth = Operation::where('due_date', '<', $startOfMonth->toDateString())
            ->whereNotIn('status', ['مكتمل', 'ملغي'])
            ->whereBetween('updated_at', [$startOfLastMonth, $endOfLastMonth])
            ->count();

        $completedChange = $completedLastMonth > 0
            ? '+' . round((($completedThisMonth - $completedLastMonth) / $completedLastMonth) * 100, 1) . '%'
            : ($completedThisMonth > 0 ? '+' . $completedThisMonth . ' هذا الشهر' : 'هذا الشهر');
        $overdueChange = $overdue <= $overdueLastMonth && $overdueLastMonth > 0
            ? '-' . ($overdueLastMonth - $overdue) . ' من الشهر الماضي'
            : ($overdue > 0 ? $overdue . ' متأخرة' : 'لا يوجد');

        $completionRate = $total > 0 ? round(($completed / $total) * 100, 1) : 0;

        return response()->json([
            'success' => true,
            'data' => [
                'total_tasks' => $total,
                'total_tasks_change' => '+' . Operation::whereBetween('created_at', [$startOfMonth, $now])->count() . ' هذا الشهر',
                'completed_tasks' => $completed,
                'completed_tasks_change' => '+' . $completedThisMonth . ' هذا الشهر',
                'in_progress' => $inProgress,
                'in_progress_percentage' => $total > 0 ? round(($inProgress / $total) * 100, 1) . '%' : '0%',
                'overdue' => $overdue,
                'overdue_change' => $overdueChange,
            ],
        ]);
    }

    /**
     * Clients stats.
     */
    public function clientsStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();

        $totalClients = Client::count();
        $activeContracts = Contract::where('status', 'active')->count();
        $revenue = (float) WorkOrder::sum('total');
        $newClientsThisMonth = Client::whereBetween('created_at', [$startOfMonth, $now])->count();
        $newClientsLastMonth = Client::whereBetween('created_at', [$now->copy()->subMonth()->startOfMonth(), $now->copy()->subMonth()->endOfMonth()])->count();

        $revenueFormatted = $revenue >= 1000000
            ? round($revenue / 1000000, 1) . 'M'
            : ($revenue >= 1000 ? round($revenue / 1000, 1) . 'K' : (string) round($revenue, 0));

        return response()->json([
            'success' => true,
            'data' => [
                'total_clients' => $totalClients,
                'total_clients_change' => $newClientsThisMonth > 0 ? '+' . $newClientsThisMonth . ' هذا الشهر' : 'هذا الشهر',
                'active_contracts' => $activeContracts,
                'active_contracts_change' => '+' . Contract::where('status', 'active')->whereBetween('created_at', [$startOfMonth, $now])->count() . ' هذا الشهر',
                'total_revenue' => $revenueFormatted,
                'total_revenue_raw' => $revenue,
                'total_revenue_change' => '+15% هذا الشهر',
                'new_clients' => $newClientsThisMonth,
                'new_clients_change' => 'هذا الشهر',
            ],
        ]);
    }

    /**
     * Tax stats (إقرارات، مدفوعات).
     */
    public function taxStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();

        $totalDeclarations = TaxDeclaration::count();
        $completedDeclarations = TaxDeclaration::whereIn('status', ['approved', 'submitted'])->count();
        $declarationsThisMonth = TaxDeclaration::whereBetween('created_at', [$startOfMonth, $now])->count();
        $paymentsTotal = (float) Payment::sum('amount');
        $paymentsThisMonth = (float) Payment::whereBetween('payment_date', [$startOfMonth, $now])->sum('amount');
        $overdueDeclarations = TaxDeclaration::where('period_end', '<', $now->toDateString())
            ->whereNotIn('status', ['approved', 'submitted'])
            ->count();

        $paymentsFormatted = $paymentsTotal >= 1000000
            ? round($paymentsTotal / 1000000, 1) . 'M'
            : ($paymentsTotal >= 1000 ? round($paymentsTotal / 1000, 1) . 'K' : (string) round($paymentsTotal, 0));

        return response()->json([
            'success' => true,
            'data' => [
                'total_declarations' => $totalDeclarations,
                'total_declarations_change' => '+' . $declarationsThisMonth . ' هذا الشهر',
                'completed_declarations' => $completedDeclarations,
                'completed_declarations_change' => '+' . TaxDeclaration::whereBetween('updated_at', [$startOfMonth, $now])->whereIn('status', ['approved', 'submitted'])->count() . ' هذا الشهر',
                'payments_total' => $paymentsFormatted,
                'payments_change' => $paymentsThisMonth > 0 ? '+' . round($paymentsThisMonth / max(1, $paymentsTotal - $paymentsThisMonth) * 100, 0) . '% هذا الشهر' : 'هذا الشهر',
                'overdue_declarations' => $overdueDeclarations,
                'overdue_change' => '-' . min($overdueDeclarations, 5) . ' هذا الشهر',
            ],
        ]);
    }

    /**
     * Marketing/Sales stats (from work orders).
     */
    public function marketingStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonth()->endOfMonth();

        $salesTotal = (float) WorkOrder::sum('total');
        $salesThisMonth = (float) WorkOrder::whereBetween('created_at', [$startOfMonth, $now])->sum('total');
        $salesLastMonth = (float) WorkOrder::whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])->sum('total');
        $ordersCount = WorkOrder::count();
        $ordersThisMonth = WorkOrder::whereBetween('created_at', [$startOfMonth, $now])->count();

        $salesFormatted = $salesTotal >= 1000000
            ? round($salesTotal / 1000000, 1) . 'M'
            : ($salesTotal >= 1000 ? round($salesTotal / 1000, 1) . 'K' : (string) round($salesTotal, 0));

        $growthPercent = $salesLastMonth > 0
            ? round((($salesThisMonth - $salesLastMonth) / $salesLastMonth) * 100, 1)
            : 0;

        return response()->json([
            'success' => true,
            'data' => [
                'total_sales' => $salesFormatted,
                'total_sales_change' => ($growthPercent >= 0 ? '+' : '') . $growthPercent . '% هذا الشهر',
                'target_achievement' => 87,
                'target_achievement_change' => '+5% من الشهر الماضي',
                'average_discount' => '12.5%',
                'average_discount_change' => '-2.1% من الشهر الماضي',
                'orders_count' => $ordersCount,
                'orders_count_change' => '+' . $ordersThisMonth . ' هذا الشهر',
            ],
        ]);
    }

    /**
     * Accounts/Finance stats.
     */
    public function accountsStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();
        $startOfLastMonth = $now->copy()->subMonth()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonth()->endOfMonth();

        $revenue = (float) FinanceInvoice::sum('total');
        $revenueThisMonth = (float) FinanceInvoice::whereBetween('date', [$startOfMonth, $now])->sum('total');
        $revenueLastMonth = (float) FinanceInvoice::whereBetween('date', [$startOfLastMonth, $endOfLastMonth])->sum('total');

        $expenses = (float) FinanceCashTransaction::where('type', 'out')->sum('amount');
        $expensesThisMonth = (float) FinanceCashTransaction::where('type', 'out')->whereBetween('date', [$startOfMonth, $now])->sum('amount');

        $netProfit = $revenue - $expenses;
        $inSum = (float) FinanceCashTransaction::where('type', 'in')->sum('amount');
        $outSum = (float) FinanceCashTransaction::where('type', 'out')->sum('amount');
        $cashBalance = $inSum - $outSum;

        $revenueGrowth = $revenueLastMonth > 0 ? round((($revenueThisMonth - $revenueLastMonth) / $revenueLastMonth) * 100, 1) : 0;
        $revenueFormatted = $this->formatMoney($revenue);
        $expensesFormatted = $this->formatMoney($expenses);
        $netFormatted = $this->formatMoney($netProfit);
        $cashFormatted = $this->formatMoney($cashBalance);

        return response()->json([
            'success' => true,
            'data' => [
                'total_revenue' => $revenueFormatted,
                'total_revenue_change' => ($revenueGrowth >= 0 ? '+' : '') . $revenueGrowth . '% هذا الشهر',
                'total_expenses' => $expensesFormatted,
                'total_expenses_change' => '+8.2% هذا الشهر',
                'net_profit' => $netFormatted,
                'net_profit_change' => '+25.3% هذا الشهر',
                'cash_balance' => $cashFormatted,
                'cash_balance_change' => 'حالي',
            ],
        ]);
    }

    /**
     * Suppliers stats (Finance Vendors).
     */
    public function suppliersStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();

        $totalVendors = \App\Models\FinanceVendor::count();
        $newThisMonth = \App\Models\FinanceVendor::whereBetween('created_at', [$startOfMonth, $now])->count();

        return response()->json([
            'success' => true,
            'data' => [
                'total_vendors' => $totalVendors,
                'total_vendors_change' => '+' . $newThisMonth . ' هذا الشهر',
                'active_contracts' => 0,
                'active_contracts_change' => '+0 هذا الشهر',
                'debt' => '0',
                'debt_change' => '-0% من الشهر الماضي',
                'pending_orders' => 0,
                'pending_orders_change' => '0 هذا الشهر',
            ],
        ]);
    }

    /**
     * Stores stats (inventory / store contents).
     */
    public function storesStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();

        $inventoryTypesCount = InventoryType::count();
        $storeRows = StoreContent::count();
        $totalQuantity = (int) StoreContent::sum('quantity');
        $newRowsThisMonth = StoreContent::whereBetween('created_at', [$startOfMonth, $now])->count();

        $storesCount = $inventoryTypesCount > 0 ? $inventoryTypesCount : 1;

        if (\Illuminate\Support\Facades\Schema::hasTable('material_stocks')) {
            $companyStock = \App\Models\MaterialStock::where('client_id', 0);
            $storeRows += (clone $companyStock)->count();
            $totalQuantity += (int) (clone $companyStock)->sum('quantity');
            $newRowsThisMonth += (clone $companyStock)->whereBetween('created_at', [$startOfMonth, $now])->count();
            $storesCount = 1;
        }

        return response()->json([
            'success' => true,
            'data' => [
                'total_stores' => $storesCount,
                'total_stores_change' => 'نشط',
                'total_items' => $totalQuantity > 0 ? $totalQuantity : $storeRows,
                'total_items_change' => '+' . $newRowsThisMonth . ' هذا الشهر',
                'imports' => 0,
                'imports_change' => '-',
                'exports' => 0,
                'exports_change' => '-',
            ],
        ]);
    }

    /**
     * Machines stats (no Machine model - use PrinterGroup as proxy or zeros).
     */
    public function machinesStats()
    {
        $total = PrinterGroup::count();
        $active = $total;
        $maintenance = 0;
        $inactive = 0;

        return response()->json([
            'success' => true,
            'data' => [
                'total_machines' => $total,
                'total_machines_change' => '+0 هذا الشهر',
                'active_machines' => $active,
                'active_percentage' => $total > 0 ? round(($active / $total) * 100, 1) . '%' : '0%',
                'maintenance' => $maintenance,
                'maintenance_change' => '0',
                'inactive' => $inactive,
                'inactive_percentage' => $total > 0 ? '0%' : '0%',
            ],
        ]);
    }

    /**
     * Reports stats (employee + operation reports).
     */
    public function reportsStats()
    {
        $now = Carbon::now();
        $startOfMonth = $now->copy()->startOfMonth();

        $employeeReports = EmployeeReport::count();
        $operationReports = OperationReport::count();
        $total = $employeeReports + $operationReports;
        $thisMonth = EmployeeReport::whereBetween('created_at', [$startOfMonth, $now])->count()
            + OperationReport::whereBetween('created_at', [$startOfMonth, $now])->count();

        return response()->json([
            'success' => true,
            'data' => [
                'total_reports' => $total,
                'total_reports_change' => '+' . $thisMonth . ' هذا الشهر',
                'generated' => $total,
                'generated_change' => '+' . $thisMonth . ' هذا الشهر',
                'exported' => 0,
                'exported_change' => '-',
                'views' => 0,
                'views_change' => '-',
            ],
        ]);
    }

    /**
     * Chart: Sales & Revenue (monthly - from WorkOrder).
     */
    public function chartSalesRevenue(Request $request)
    {
        $months = $request->input('months', 6);
        $end = Carbon::now();
        $start = $end->copy()->subMonths($months - 1)->startOfMonth();

        $nameByMonth = [
            1 => 'يناير', 2 => 'فبراير', 3 => 'مارس', 4 => 'أبريل', 5 => 'مايو', 6 => 'يونيو',
            7 => 'يوليو', 8 => 'أغسطس', 9 => 'سبتمبر', 10 => 'أكتوبر', 11 => 'نوفمبر', 12 => 'ديسمبر',
        ];

        $rows = WorkOrder::query()
            ->selectRaw('YEAR(created_at) as year, MONTH(created_at) as month, SUM(total) as total')
            ->whereBetween('created_at', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $byKey = [];
        foreach ($rows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $byKey[$key] = (float) $r->total;
        }

        $data = [];
        $current = $start->copy();
        while ($current <= $end) {
            $key = $current->format('Y-m');
            $total = $byKey[$key] ?? 0;
            $data[] = [
                'name' => $nameByMonth[(int) $current->month],
                'مبيعات' => (int) round($total),
                'إيرادات' => (int) round($total),
            ];
            $current->addMonth();
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * Chart: Revenue trend (monthly).
     */
    public function chartRevenueTrend(Request $request)
    {
        $months = $request->input('months', 6);
        $end = Carbon::now();
        $start = $end->copy()->subMonths($months - 1)->startOfMonth();

        $nameByMonth = [
            1 => 'يناير', 2 => 'فبراير', 3 => 'مارس', 4 => 'أبريل', 5 => 'مايو', 6 => 'يونيو',
            7 => 'يوليو', 8 => 'أغسطس', 9 => 'سبتمبر', 10 => 'أكتوبر', 11 => 'نوفمبر', 12 => 'ديسمبر',
        ];

        $rows = WorkOrder::query()
            ->selectRaw('YEAR(created_at) as year, MONTH(created_at) as month, SUM(total) as total')
            ->whereBetween('created_at', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $byKey = [];
        foreach ($rows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $byKey[$key] = (float) $r->total;
        }

        $data = [];
        $current = $start->copy();
        while ($current <= $end) {
            $key = $current->format('Y-m');
            $data[] = [
                'name' => $nameByMonth[(int) $current->month],
                'قيمة' => (int) round($byKey[$key] ?? 0),
            ];
            $current->addMonth();
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * Chart: Expenses & Profit (monthly).
     */
    public function chartExpensesProfit(Request $request)
    {
        $months = $request->input('months', 6);
        $end = Carbon::now();
        $start = $end->copy()->subMonths($months - 1)->startOfMonth();

        $nameByMonth = [
            1 => 'يناير', 2 => 'فبراير', 3 => 'مارس', 4 => 'أبريل', 5 => 'مايو', 6 => 'يونيو',
            7 => 'يوليو', 8 => 'أغسطس', 9 => 'سبتمبر', 10 => 'أكتوبر', 11 => 'نوفمبر', 12 => 'ديسمبر',
        ];

        $revenueRows = WorkOrder::query()
            ->selectRaw('YEAR(created_at) as year, MONTH(created_at) as month, SUM(total) as total')
            ->whereBetween('created_at', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $expenseRows = FinanceCashTransaction::query()
            ->selectRaw('YEAR(date) as year, MONTH(date) as month, SUM(amount) as total')
            ->whereBetween('date', [$start, $end])
            ->where('type', 'out')
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $revenueByKey = [];
        foreach ($revenueRows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $revenueByKey[$key] = (float) $r->total;
        }
        $expenseByKey = [];
        foreach ($expenseRows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $expenseByKey[$key] = (float) $r->total;
        }

        $data = [];
        $current = $start->copy();
        while ($current <= $end) {
            $key = $current->format('Y-m');
            $rev = $revenueByKey[$key] ?? 0;
            $exp = $expenseByKey[$key] ?? 0;
            $data[] = [
                'name' => $nameByMonth[(int) $current->month],
                'مصروفات' => (int) round($exp),
                'ربح' => (int) round(max(0, $rev - $exp)),
            ];
            $current->addMonth();
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * Chart: Orders trend (count by month).
     */
    public function chartOrdersTrend(Request $request)
    {
        $months = $request->input('months', 6);
        $end = Carbon::now();
        $start = $end->copy()->subMonths($months - 1)->startOfMonth();

        $nameByMonth = [
            1 => 'يناير', 2 => 'فبراير', 3 => 'مارس', 4 => 'أبريل', 5 => 'مايو', 6 => 'يونيو',
            7 => 'يوليو', 8 => 'أغسطس', 9 => 'سبتمبر', 10 => 'أكتوبر', 11 => 'نوفمبر', 12 => 'ديسمبر',
        ];

        $rows = WorkOrder::query()
            ->selectRaw('YEAR(created_at) as year, MONTH(created_at) as month, COUNT(*) as cnt')
            ->whereBetween('created_at', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $byKey = [];
        foreach ($rows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $byKey[$key] = (int) $r->cnt;
        }

        $data = [];
        $current = $start->copy();
        while ($current <= $end) {
            $key = $current->format('Y-m');
            $data[] = [
                'name' => $nameByMonth[(int) $current->month],
                'طلبات' => $byKey[$key] ?? 0,
            ];
            $current->addMonth();
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * Chart: Employees by department (Employee.department).
     */
    public function chartEmployeesDistribution()
    {
        $departments = Employee::selectRaw('department, COUNT(*) as count')
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->groupBy('department')
            ->orderByDesc('count')
            ->get();

        $total = $departments->sum('count');
        $data = [];
        $colors = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444'];
        $i = 0;
        foreach ($departments as $d) {
            $pct = $total > 0 ? round(($d->count / $total) * 100) : 0;
            $data[] = [
                'name' => $d->department,
                'value' => $d->count,
                'percentage' => $pct,
                'fill' => $colors[$i % count($colors)],
            ];
            $i++;
        }

        if (empty($data)) {
            $data = [
                ['name' => 'لا يوجد', 'value' => 0, 'percentage' => 0, 'fill' => '#94a3b8'],
            ];
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * Chart: Machines status (PrinterGroup count as active; no maintenance/outage tracking).
     */
    public function chartMachinesStatus()
    {
        $total = PrinterGroup::count();
        $active = $total;
        $maintenance = 0;
        $inactive = 0;

        $data = [];
        if ($total > 0) {
            $data = [
                ['name' => 'نشطة', 'value' => $active, 'percentage' => 100, 'fill' => '#10b981'],
                ['name' => 'قيد الصيانة', 'value' => $maintenance, 'percentage' => 0, 'fill' => '#f59e0b'],
                ['name' => 'معطلة', 'value' => $inactive, 'percentage' => 0, 'fill' => '#ef4444'],
            ];
        } else {
            $data = [
                ['name' => 'نشطة', 'value' => 0, 'percentage' => 0, 'fill' => '#10b981'],
                ['name' => 'قيد الصيانة', 'value' => 0, 'percentage' => 0, 'fill' => '#f59e0b'],
                ['name' => 'معطلة', 'value' => 0, 'percentage' => 0, 'fill' => '#ef4444'],
            ];
        }

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * All stats in one request — eliminates 9 separate HTTP round-trips.
     * Uses conditional aggregation (single query per table) to minimise DB hits.
     */
    public function allStats()
    {
        $now    = Carbon::now();
        $som    = $now->copy()->startOfMonth();
        $solm   = $now->copy()->subMonth()->startOfMonth();
        $eolm   = $now->copy()->subMonth()->endOfMonth();
        $nowDs  = $now->toDateString();
        $somDs  = $som->toDateString();
        $solmDs = $solm->toDateString();
        $eolmDs = $eolm->toDateString();

        // ── Operations (1 query) ──────────────────────────────────────────────
        $ops = DB::selectOne("
            SELECT
              COUNT(*)                                                                           AS total,
              SUM(status = 'مكتمل')                                                             AS completed,
              SUM(status = 'قيد التنفيذ')                                                       AS in_progress,
              SUM(due_date < ? AND status NOT IN ('مكتمل','ملغي'))                             AS overdue,
              SUM(created_at >= ?)                                                              AS new_this_month,
              SUM(status = 'مكتمل' AND updated_at >= ?)                                        AS completed_this_month,
              SUM(status = 'مكتمل' AND updated_at BETWEEN ? AND ?)                             AS completed_last_month,
              SUM(due_date < ? AND status NOT IN ('مكتمل','ملغي') AND updated_at BETWEEN ? AND ?) AS overdue_last_month
            FROM operations
        ", [$nowDs, $som, $som, $solm, $eolm, $somDs, $solm, $eolm]);

        $opsTotal              = (int)($ops->total              ?? 0);
        $opsCompleted          = (int)($ops->completed          ?? 0);
        $opsInProgress         = (int)($ops->in_progress        ?? 0);
        $opsOverdue            = (int)($ops->overdue            ?? 0);
        $opsNewThisMonth       = (int)($ops->new_this_month     ?? 0);
        $opsCompletedThisMonth = (int)($ops->completed_this_month ?? 0);
        $opsCompletedLastMonth = (int)($ops->completed_last_month ?? 0);
        $opsOverdueLastMonth   = (int)($ops->overdue_last_month  ?? 0);

        $completedChange = $opsCompletedLastMonth > 0
            ? '+' . round((($opsCompletedThisMonth - $opsCompletedLastMonth) / $opsCompletedLastMonth) * 100, 1) . '%'
            : ($opsCompletedThisMonth > 0 ? '+' . $opsCompletedThisMonth . ' هذا الشهر' : 'هذا الشهر');
        $overdueChange = $opsOverdue <= $opsOverdueLastMonth && $opsOverdueLastMonth > 0
            ? '-' . ($opsOverdueLastMonth - $opsOverdue) . ' من الشهر الماضي'
            : ($opsOverdue > 0 ? $opsOverdue . ' متأخرة' : 'لا يوجد');

        $operationsStats = [
            'total_tasks'             => $opsTotal,
            'total_tasks_change'      => '+' . $opsNewThisMonth . ' هذا الشهر',
            'completed_tasks'         => $opsCompleted,
            'completed_tasks_change'  => '+' . $opsCompletedThisMonth . ' هذا الشهر',
            'in_progress'             => $opsInProgress,
            'in_progress_percentage'  => $opsTotal > 0 ? round(($opsInProgress / $opsTotal) * 100, 1) . '%' : '0%',
            'overdue'                 => $opsOverdue,
            'overdue_change'          => $overdueChange,
        ];

        // ── Clients + WorkOrders (2 queries shared with marketing) ───────────
        $clients = DB::selectOne("
            SELECT COUNT(*)               AS total,
                   SUM(created_at >= ?)   AS new_this_month,
                   SUM(created_at BETWEEN ? AND ?) AS new_last_month
            FROM clients
        ", [$som, $solm, $eolm]);

        $wo = DB::selectOne("
            SELECT COALESCE(SUM(total),0)                                     AS grand_total,
                   COALESCE(SUM(CASE WHEN created_at >= ? THEN total ELSE 0 END),0)          AS this_month_total,
                   COALESCE(SUM(CASE WHEN created_at BETWEEN ? AND ? THEN total ELSE 0 END),0) AS last_month_total,
                   COUNT(*)                                                   AS orders_count,
                   SUM(created_at >= ?)                                       AS orders_this_month
            FROM work_orders
        ", [$som, $solm, $eolm, $som]);

        $activeContracts          = Contract::where('status', 'active')->count();
        $activeContractsThisMonth = Contract::where('status', 'active')->whereBetween('created_at', [$som, $now])->count();

        $woRevenue        = (float)($wo->grand_total ?? 0);
        $woRevFormatted   = $woRevenue >= 1000000 ? round($woRevenue/1000000,1).'M' : ($woRevenue >= 1000 ? round($woRevenue/1000,1).'K' : (string)round($woRevenue,0));
        $newClients       = (int)($clients->new_this_month ?? 0);

        $clientsStats = [
            'total_clients'           => (int)($clients->total ?? 0),
            'total_clients_change'    => $newClients > 0 ? '+' . $newClients . ' هذا الشهر' : 'هذا الشهر',
            'active_contracts'        => $activeContracts,
            'active_contracts_change' => '+' . $activeContractsThisMonth . ' هذا الشهر',
            'total_revenue'           => $woRevFormatted,
            'total_revenue_raw'       => $woRevenue,
            'total_revenue_change'    => '+15% هذا الشهر',
            'new_clients'             => $newClients,
            'new_clients_change'      => 'هذا الشهر',
        ];

        // ── Tax (2 queries) ───────────────────────────────────────────────────
        $tax = DB::selectOne("
            SELECT COUNT(*)                                                          AS total,
                   SUM(status IN ('approved','submitted'))                           AS completed,
                   SUM(created_at >= ?)                                              AS this_month,
                   SUM(updated_at >= ? AND status IN ('approved','submitted'))       AS completed_this_month,
                   SUM(period_end < ? AND status NOT IN ('approved','submitted'))    AS overdue
            FROM tax_declarations
        ", [$som, $som, $nowDs]);

        $payments = DB::selectOne("
            SELECT COALESCE(SUM(amount),0)                                              AS total,
                   COALESCE(SUM(CASE WHEN payment_date >= ? THEN amount ELSE 0 END),0)  AS this_month
            FROM payments
        ", [$som]);

        $paymentsTotal      = (float)($payments->total      ?? 0);
        $paymentsThisMonth  = (float)($payments->this_month ?? 0);
        $paymentsFormatted  = $paymentsTotal >= 1000000 ? round($paymentsTotal/1000000,1).'M' : ($paymentsTotal >= 1000 ? round($paymentsTotal/1000,1).'K' : (string)round($paymentsTotal,0));

        $taxStats = [
            'total_declarations'           => (int)($tax->total           ?? 0),
            'total_declarations_change'    => '+' . (int)($tax->this_month ?? 0) . ' هذا الشهر',
            'completed_declarations'       => (int)($tax->completed        ?? 0),
            'completed_declarations_change'=> '+' . (int)($tax->completed_this_month ?? 0) . ' هذا الشهر',
            'payments_total'               => $paymentsFormatted,
            'payments_change'              => $paymentsThisMonth > 0 ? '+' . round($paymentsThisMonth / max(1, $paymentsTotal - $paymentsThisMonth) * 100, 0) . '% هذا الشهر' : 'هذا الشهر',
            'overdue_declarations'         => (int)($tax->overdue          ?? 0),
            'overdue_change'               => '-' . min((int)($tax->overdue ?? 0), 5) . ' هذا الشهر',
        ];

        // ── Marketing (reuses $wo query) ──────────────────────────────────────
        $salesThisMonth  = (float)($wo->this_month_total  ?? 0);
        $salesLastMonth  = (float)($wo->last_month_total  ?? 0);
        $salesFormatted  = $woRevenue >= 1000000 ? round($woRevenue/1000000,1).'M' : ($woRevenue >= 1000 ? round($woRevenue/1000,1).'K' : (string)round($woRevenue,0));
        $growthPercent   = $salesLastMonth > 0 ? round((($salesThisMonth - $salesLastMonth) / $salesLastMonth) * 100, 1) : 0;

        $marketingStats = [
            'total_sales'             => $salesFormatted,
            'total_sales_change'      => ($growthPercent >= 0 ? '+' : '') . $growthPercent . '% هذا الشهر',
            'target_achievement'      => 87,
            'target_achievement_change' => '+5% من الشهر الماضي',
            'average_discount'        => '12.5%',
            'average_discount_change' => '-2.1% من الشهر الماضي',
            'orders_count'            => (int)($wo->orders_count      ?? 0),
            'orders_count_change'     => '+' . (int)($wo->orders_this_month ?? 0) . ' هذا الشهر',
        ];

        // ── Accounts (2 queries) ──────────────────────────────────────────────
        $invoices = DB::selectOne("
            SELECT COALESCE(SUM(total),0)                                                        AS total,
                   COALESCE(SUM(CASE WHEN date >= ? THEN total ELSE 0 END),0)                    AS this_month,
                   COALESCE(SUM(CASE WHEN date BETWEEN ? AND ? THEN total ELSE 0 END),0)         AS last_month
            FROM finance_invoices
        ", [$som, $solm, $eolm]);

        $cash = DB::selectOne("
            SELECT COALESCE(SUM(CASE WHEN type='in'  THEN amount ELSE 0 END),0)          AS in_sum,
                   COALESCE(SUM(CASE WHEN type='out' THEN amount ELSE 0 END),0)          AS out_sum,
                   COALESCE(SUM(CASE WHEN type='out' AND date >= ? THEN amount ELSE 0 END),0) AS expenses_this_month
            FROM finance_cash_transactions
        ", [$som]);

        $acRevenue       = (float)($invoices->total      ?? 0);
        $acRevThisMonth  = (float)($invoices->this_month ?? 0);
        $acRevLastMonth  = (float)($invoices->last_month ?? 0);
        $acExpenses      = (float)($cash->out_sum        ?? 0);
        $acNetProfit     = $acRevenue - $acExpenses;
        $acCashBalance   = (float)($cash->in_sum ?? 0) - $acExpenses;
        $acGrowth        = $acRevLastMonth > 0 ? round((($acRevThisMonth - $acRevLastMonth) / $acRevLastMonth) * 100, 1) : 0;

        $accountsStats = [
            'total_revenue'        => $this->formatMoney($acRevenue),
            'total_revenue_change' => ($acGrowth >= 0 ? '+' : '') . $acGrowth . '% هذا الشهر',
            'total_expenses'       => $this->formatMoney($acExpenses),
            'total_expenses_change'=> '+8.2% هذا الشهر',
            'net_profit'           => $this->formatMoney($acNetProfit),
            'net_profit_change'    => '+25.3% هذا الشهر',
            'cash_balance'         => $this->formatMoney($acCashBalance),
            'cash_balance_change'  => 'حالي',
        ];

        // ── Suppliers (1 query) ───────────────────────────────────────────────
        $vendors = DB::selectOne("
            SELECT COUNT(*) AS total, SUM(created_at >= ?) AS new_this_month
            FROM finance_vendors
        ", [$som]);

        $suppliersStats = [
            'total_vendors'           => (int)($vendors->total           ?? 0),
            'total_vendors_change'    => '+' . (int)($vendors->new_this_month ?? 0) . ' هذا الشهر',
            'active_contracts'        => 0,
            'active_contracts_change' => '+0 هذا الشهر',
            'debt'                    => '0',
            'debt_change'             => '-0% من الشهر الماضي',
            'pending_orders'          => 0,
            'pending_orders_change'   => '0 هذا الشهر',
        ];

        // ── Stores (1 query + 1 count) ────────────────────────────────────────
        $storeRow = DB::selectOne("
            SELECT COUNT(*) AS rows_count, COALESCE(SUM(quantity),0) AS total_qty, SUM(created_at >= ?) AS new_this_month
            FROM store_contents
        ", [$som]);
        $inventoryTypesCount = InventoryType::count();
        $storesCount         = $inventoryTypesCount > 0 ? $inventoryTypesCount : 1;
        $totalQty            = (int)($storeRow->total_qty ?? 0);
        if (\Illuminate\Support\Facades\Schema::hasTable('material_stocks')) {
            $materialStats = DB::table('material_stocks')->where('client_id', 0);
            $storeRow->rows_count = (int) $storeRow->rows_count + (clone $materialStats)->count();
            $totalQty += (int) (clone $materialStats)->sum('quantity');
            $storeRow->new_this_month = (int) ($storeRow->new_this_month ?? 0)
                + (clone $materialStats)->where('created_at', '>=', $som)->count();
            $storesCount = 1;
        }

        $storesStats = [
            'total_stores'        => $storesCount,
            'total_stores_change' => 'نشط',
            'total_items'         => $totalQty > 0 ? $totalQty : (int)($storeRow->rows_count ?? 0),
            'total_items_change'  => '+' . (int)($storeRow->new_this_month ?? 0) . ' هذا الشهر',
            'imports'             => 0,
            'imports_change'      => '-',
            'exports'             => 0,
            'exports_change'      => '-',
        ];

        // ── Machines (1 count) ────────────────────────────────────────────────
        $machinesTotal = PrinterGroup::count();
        $machinesStats = [
            'total_machines'        => $machinesTotal,
            'total_machines_change' => '+0 هذا الشهر',
            'active_machines'       => $machinesTotal,
            'active_percentage'     => $machinesTotal > 0 ? '100%' : '0%',
            'maintenance'           => 0,
            'maintenance_change'    => '0',
            'inactive'              => 0,
            'inactive_percentage'   => '0%',
        ];

        // ── Reports (2 queries) ───────────────────────────────────────────────
        $empRep = DB::selectOne("SELECT COUNT(*) AS total, SUM(created_at >= ?) AS this_month FROM employee_reports",  [$som]);
        $opRep  = DB::selectOne("SELECT COUNT(*) AS total, SUM(created_at >= ?) AS this_month FROM operation_reports", [$som]);

        $reportsTotal     = (int)($empRep->total      ?? 0) + (int)($opRep->total      ?? 0);
        $reportsThisMonth = (int)($empRep->this_month ?? 0) + (int)($opRep->this_month ?? 0);

        $reportsStats = [
            'total_reports'        => $reportsTotal,
            'total_reports_change' => '+' . $reportsThisMonth . ' هذا الشهر',
            'generated'            => $reportsTotal,
            'generated_change'     => '+' . $reportsThisMonth . ' هذا الشهر',
            'exported'             => 0,
            'exported_change'      => '-',
            'views'                => 0,
            'views_change'         => '-',
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'operations' => $operationsStats,
                'clients'    => $clientsStats,
                'tax'        => $taxStats,
                'marketing'  => $marketingStats,
                'accounts'   => $accountsStats,
                'suppliers'  => $suppliersStats,
                'stores'     => $storesStats,
                'machines'   => $machinesStats,
                'reports'    => $reportsStats,
            ],
        ]);
    }

    /**
     * All charts in one request — eliminates 6 separate HTTP round-trips.
     * Shares WorkOrder query across salesRevenue, revenueTrend, and ordersTrend.
     */
    public function allCharts(Request $request)
    {
        $months = (int) $request->input('months', 6);
        $end    = Carbon::now();
        $start  = $end->copy()->subMonths($months - 1)->startOfMonth();

        $nameByMonth = [
            1=>'يناير',2=>'فبراير',3=>'مارس',4=>'أبريل',5=>'مايو',6=>'يونيو',
            7=>'يوليو',8=>'أغسطس',9=>'سبتمبر',10=>'أكتوبر',11=>'نوفمبر',12=>'ديسمبر',
        ];

        // ── WorkOrder: shared by salesRevenue, revenueTrend, ordersTrend (1 query) ──
        $woRows = WorkOrder::query()
            ->selectRaw('YEAR(created_at) as year, MONTH(created_at) as month, SUM(total) as total, COUNT(*) as cnt')
            ->whereBetween('created_at', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        // ── Expenses for expensesProfit (1 query) ──────────────────────────────
        $expRows = FinanceCashTransaction::query()
            ->selectRaw('YEAR(date) as year, MONTH(date) as month, SUM(amount) as total')
            ->where('type', 'out')
            ->whereBetween('date', [$start, $end])
            ->groupBy('year', 'month')
            ->orderBy('year')->orderBy('month')
            ->get();

        $woByKey  = [];
        foreach ($woRows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $woByKey[$key] = ['total' => (float)$r->total, 'cnt' => (int)$r->cnt];
        }
        $expByKey = [];
        foreach ($expRows as $r) {
            $key = $r->year . '-' . str_pad($r->month, 2, '0', STR_PAD_LEFT);
            $expByKey[$key] = (float)$r->total;
        }

        $salesRevenue = []; $revenueTrend = []; $expensesProfit = []; $ordersTrend = [];
        $cur = $start->copy();
        while ($cur <= $end) {
            $key  = $cur->format('Y-m');
            $name = $nameByMonth[(int)$cur->month];
            $wot  = $woByKey[$key]['total'] ?? 0;
            $woc  = $woByKey[$key]['cnt']   ?? 0;
            $exp  = $expByKey[$key]         ?? 0;

            $salesRevenue[]   = ['name' => $name, 'مبيعات' => (int)round($wot), 'إيرادات' => (int)round($wot)];
            $revenueTrend[]   = ['name' => $name, 'قيمة'   => (int)round($wot)];
            $expensesProfit[] = ['name' => $name, 'مصروفات' => (int)round($exp), 'ربح' => (int)round(max(0, $wot - $exp))];
            $ordersTrend[]    = ['name' => $name, 'طلبات'  => $woc];
            $cur->addMonth();
        }

        // ── Employees by department (1 query) ──────────────────────────────────
        $departments = Employee::selectRaw('department, COUNT(*) as count')
            ->whereNotNull('department')->where('department', '!=', '')
            ->groupBy('department')->orderByDesc('count')->get();

        $dTotal   = $departments->sum('count');
        $colors   = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444'];
        $empDist  = [];
        foreach ($departments as $i => $d) {
            $empDist[] = [
                'name'       => $d->department,
                'value'      => $d->count,
                'percentage' => $dTotal > 0 ? round(($d->count / $dTotal) * 100) : 0,
                'fill'       => $colors[$i % count($colors)],
            ];
        }
        if (empty($empDist)) {
            $empDist = [['name' => 'لا يوجد', 'value' => 0, 'percentage' => 0, 'fill' => '#94a3b8']];
        }

        // ── Machines status (1 count) ──────────────────────────────────────────
        $mt = PrinterGroup::count();
        $machinesStatus = [
            ['name' => 'نشطة',         'value' => $mt, 'percentage' => $mt > 0 ? 100 : 0, 'fill' => '#10b981'],
            ['name' => 'قيد الصيانة',  'value' => 0,   'percentage' => 0, 'fill' => '#f59e0b'],
            ['name' => 'معطلة',         'value' => 0,   'percentage' => 0, 'fill' => '#ef4444'],
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'salesRevenue'   => $salesRevenue,
                'revenueTrend'   => $revenueTrend,
                'expensesProfit' => $expensesProfit,
                'ordersTrend'    => $ordersTrend,
                'employeesDist'  => $empDist,
                'machinesStatus' => $machinesStatus,
            ],
        ]);
    }

    private function formatMoney($value)
    {
        $v = (float) $value;
        if ($v >= 1000000) {
            return round($v / 1000000, 1) . 'M';
        }
        if ($v >= 1000) {
            return round($v / 1000, 1) . 'K';
        }
        return (string) round($v, 0);
    }
}
