<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\OperationController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\ContractController;
use App\Http\Controllers\TaxController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\EmployeeRequestController;
use App\Http\Controllers\RegulationController;
use App\Http\Controllers\RewardController;
use App\Http\Controllers\SanctionController;
use App\Http\Controllers\WasteRecordController;
use App\Http\Controllers\AttendanceSettingController;
use App\Http\Controllers\PublicAnnouncementController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\EmployeeReportController;
use App\Http\Controllers\OperationReportController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\PublicFormSubmissionController;
use App\Http\Controllers\FinanceCustomerController;
use App\Http\Controllers\FinanceVendorController;
use App\Http\Controllers\FinanceBankAccountController;
use App\Http\Controllers\FinanceCashTransactionController;
use App\Http\Controllers\FinanceChartOfAccountController;
use App\Http\Controllers\FinanceVatTaxRecordController;
use App\Http\Controllers\FinanceInvoiceController;
use App\Http\Controllers\TaxRateController;
use App\Http\Controllers\CompanySettingController;
use App\Http\Controllers\TelegramSettingsController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductSpecificationController;
use App\Http\Controllers\ProductMaterialController;
use App\Http\Controllers\MaterialPricingController;
use App\Http\Controllers\GeneralPrintPricingController;
use App\Http\Controllers\GeneralCopyPricingController;
use App\Http\Controllers\GeneralScanPricingController;
use App\Http\Controllers\GeneralPrintCutPricingController;
use App\Http\Controllers\GeneralCoveragePricingController;
use App\Http\Controllers\GeneralCutterPlotterPricingController;
use App\Http\Controllers\ProductSizeController;
use App\Http\Controllers\StoreContentController;
use App\Http\Controllers\InventoryTypeController;
use App\Http\Controllers\ProductCoverController;
use App\Http\Controllers\ProductBindingController;
use App\Http\Controllers\PrinterGroupController;
use App\Http\Controllers\RollSizeController;
use App\Http\Controllers\MaterialSizeSettingController;
use App\Http\Controllers\StandSizeSettingController;
use App\Http\Controllers\SlovanTypeController;
use App\Http\Controllers\SlovanPricingController;
use App\Http\Controllers\RigPricingController;
use App\Http\Controllers\RigTypeController;
use App\Http\Controllers\SharsharaPricingController;
use App\Http\Controllers\DoubleFacePricingController;
use App\Http\Controllers\SharsharaTypeController;
use App\Http\Controllers\DoubleFaceTypeController;
use App\Http\Controllers\BindingCubeSettingController;
use App\Http\Controllers\BindingPaperCountSettingController;
use App\Http\Controllers\BindingRingCountSettingController;
use App\Http\Controllers\BindingPricingController;
use App\Http\Controllers\BookCountSettingController;
use App\Http\Controllers\PriceListController;
use App\Http\Controllers\CardPricingController;
use App\Http\Controllers\FolderPricingController;
use App\Http\Controllers\FolderPocketPricingController;
use App\Http\Controllers\CoverPricingController;
use App\Http\Controllers\CoverSizePricingController;
use App\Http\Controllers\StandsMachinesPricingController;
use App\Http\Controllers\RollUpStandsPricingController;
use App\Http\Controllers\WastePricingController;
use App\Http\Controllers\ServicesPricingController;
use App\Http\Controllers\ServiceGroupController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\ServiceSettingsHistoryController;
use App\Http\Controllers\ClientSegmentController;
use App\Http\Controllers\ClientPurchasingPowerController;
use App\Http\Controllers\StudentFacultyController;
use App\Http\Controllers\HowKnowUsController;
use App\Http\Controllers\WorkOrderController;
use App\Http\Controllers\ClientInventoryController;
use App\Http\Controllers\Hr\HrEmployeeController as HrEmpCtrl;
use App\Http\Controllers\Hr\HrDepartmentController as HrDeptCtrl;
use App\Http\Controllers\Hr\HrJobTitleController as HrJobCtrl;
use App\Http\Controllers\Hr\HrAttendanceController as HrAttCtrl;
use App\Http\Controllers\Hr\HrWorkShiftController as HrShiftCtrl;
use App\Http\Controllers\Hr\HrOvertimeController as HrOvtCtrl;
use App\Http\Controllers\Hr\HrFingerprintDeviceController as HrFpCtrl;
use App\Http\Controllers\Hr\HrLeaveTypeController as HrLeaveTypeCtrl;
use App\Http\Controllers\Hr\HrLeaveRequestController as HrLeaveReqCtrl;
use App\Http\Controllers\Hr\HrWfhController as HrWfhCtrl;
use App\Http\Controllers\Hr\HrPermissionRequestController as HrPermCtrl;
use App\Http\Controllers\Hr\HrPayrollController as HrPayrollCtrl;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MachineController;
use App\Http\Controllers\MachinePrintJobController;
use App\Http\Controllers\WorkOrderItemController;
use App\Http\Controllers\MainInventoryController;
use App\Http\Controllers\InventoryStandController;
use App\Http\Controllers\CashierPrintController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

// Handle OPTIONS requests for CORS preflight (backup - middleware should handle this)
Route::options('{any}', function () {
    $origin = request()->header('Origin');
    $allowedOrigins = [
        'http://localhost:3000',
        'http://localhost:3001',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:3001',
    ];
    
    $allowedOrigin = ($origin && in_array($origin, $allowedOrigins)) ? $origin : ($origin ?: '*');
    $allowCredentials = ($origin && in_array($origin, $allowedOrigins)) ? 'true' : 'false';
    
    return response('', 200)
        ->header('Access-Control-Allow-Origin', $allowedOrigin)
        ->header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
        ->header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN')
        ->header('Access-Control-Max-Age', '86400')
        ->header('Access-Control-Allow-Credentials', $allowCredentials);
})->where('any', '.*');

// Public routes
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/announcements', [PublicAnnouncementController::class, 'index']);
Route::post('/request-password-reset', [AuthController::class, 'requestPasswordReset']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);

// Telegram Bot webhook — no auth (Telegram servers call this)
Route::post('/telegram/webhook', [\App\Http\Controllers\TelegramController::class, 'webhook']);

// HP Production Pro ReturnJMF (DFE posts completed job AuditPool / clicks) — token in path
Route::post('/hp-dfe/return-jmf/{token}', \App\Http\Controllers\HpDfeReturnJmfController::class)
    ->where('token', '[A-Za-z0-9]+');
Route::put('/hp-dfe/return-jmf/{token}', \App\Http\Controllers\HpDfeReturnJmfController::class)
    ->where('token', '[A-Za-z0-9]+');


Route::get('/public/products/lookup', [ProductController::class, 'publicLookupByScan']);
Route::get('/public/products/by-token/{token}', [ProductController::class, 'publicShowByToken'])
    ->where('token', '[0-9]{6}');
Route::get('/public/products/{id}', [ProductController::class, 'publicShow']);

Route::get('/public/work-orders/by-barcode/{code}', [WorkOrderController::class, 'publicShowByBarcode'])
    ->where('code', '[Ww][Rr][0-9]{5}');
Route::get('/public/work-orders/{id}', [WorkOrderController::class, 'publicShow'])
    ->whereNumber('id');

// Item barcode scan endpoints — public, no auth required
Route::post('/public/items/scan-start/{token}', [\App\Http\Controllers\WorkOrderItemScanController::class, 'scanStart']);
Route::post('/public/items/scan-done/{token}',  [\App\Http\Controllers\WorkOrderItemScanController::class, 'scanDone']);
Route::post('/public/work-orders/delivery-handoff/{token}', [\App\Http\Controllers\WorkOrderItemScanController::class, 'deliveryHandoffScan']);
Route::post('/public/work-orders/delivery-handoff-by-done/{token}', [\App\Http\Controllers\WorkOrderItemScanController::class, 'deliveryHandoffByDoneBarcode'])
    ->where('token', '[A-Za-z]{2}-[A-Za-z0-9]+');
Route::get('/public/items/by-barcode/{token}',  [\App\Http\Controllers\WorkOrderItemScanController::class, 'lookupBarcode']);

// Cashier print agent: pairing and heartbeat use the agent token, not the user session.
Route::get('/cashier-print/install/{pair}', [CashierPrintController::class, 'install'])
    ->where('pair', '[A-Za-z0-9]+');
Route::get('/cashier-print/agent.ps1', [CashierPrintController::class, 'agentScript']);
Route::post('/cashier-print/pair', [CashierPrintController::class, 'pair']);
Route::post('/cashier-print/agent/heartbeat', [CashierPrintController::class, 'heartbeat']);
Route::post('/cashier-print/agent/printers/{printer}/probe', [CashierPrintController::class, 'reportProbe']);
Route::middleware('auth:sanctum')->post('/cashier-print/refresh-local-agent', [CashierPrintController::class, 'refreshLocalAgent']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    // Auth routes
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::post('/profile/avatar', [AuthController::class, 'updateAvatar']);
    Route::post('/change-password', [AuthController::class, 'changePassword']);

    // Public Announcements (Admin routes)
    Route::prefix('admin/announcements')->group(function () {
        Route::get('/', [PublicAnnouncementController::class, 'adminIndex']);
        Route::post('/', [PublicAnnouncementController::class, 'store']);
        Route::get('/{id}', [PublicAnnouncementController::class, 'show']);
        Route::put('/{id}', [PublicAnnouncementController::class, 'update']);
        Route::delete('/{id}', [PublicAnnouncementController::class, 'destroy']);
    });

    // Employee routes
    Route::prefix('employees')->group(function () {
        Route::get('/', [EmployeeController::class, 'index']);
        Route::post('/', [EmployeeController::class, 'store']);
        Route::get('/{id}', [EmployeeController::class, 'show']);
        Route::put('/{id}', [EmployeeController::class, 'update']);
        Route::delete('/{id}', [EmployeeController::class, 'destroy']);
    });

    // Operations routes
    Route::prefix('operations')->group(function () {
        Route::get('/', [OperationController::class, 'index']);
        Route::post('/', [OperationController::class, 'store']);
        Route::get('/{id}', [OperationController::class, 'show']);
        Route::put('/{id}', [OperationController::class, 'update']);
        Route::delete('/{id}', [OperationController::class, 'destroy']);
    });

    // Clients routes
    Route::prefix('clients')->group(function () {
        Route::get('/', [ClientController::class, 'index']);
        Route::get('/next-code', [ClientController::class, 'nextCode']);
        Route::post('/', [ClientController::class, 'store']);
        Route::get('/{id}/balance-logs', [ClientController::class, 'balanceLogs']);
        // Client inventory (for contract clients)
        Route::get('/{client}/inventory', [ClientInventoryController::class, 'index']);
        Route::post('/{client}/inventory', [ClientInventoryController::class, 'store']);
        Route::put('/{client}/inventory/{item}', [ClientInventoryController::class, 'update']);
        Route::post('/{client}/inventory/{item}/adjust', [ClientInventoryController::class, 'adjust']);
        Route::delete('/{client}/inventory/{item}', [ClientInventoryController::class, 'destroy']);
        // Work order context (balance + inventory for work order form)
        Route::get('/{client}/work-order-context', [ClientController::class, 'workOrderContext']);
        Route::get('/{id}', [ClientController::class, 'show']);
        Route::put('/{id}', [ClientController::class, 'update']);
        Route::delete('/{id}', [ClientController::class, 'destroy']);
    });

    // Contracts routes
    Route::prefix('contracts')->group(function () {
        Route::get('/', [ContractController::class, 'index']);
        Route::post('/', [ContractController::class, 'store']);
        Route::get('/{id}', [ContractController::class, 'show']);
        Route::put('/{id}', [ContractController::class, 'update']);
        Route::delete('/{id}', [ContractController::class, 'destroy']);
    });

    // Tax routes
    Route::prefix('tax')->group(function () {
        Route::get('/', [TaxController::class, 'index']);
        Route::post('/', [TaxController::class, 'store']);
        Route::get('/{id}', [TaxController::class, 'show']);
        Route::put('/{id}', [TaxController::class, 'update']);
        Route::delete('/{id}', [TaxController::class, 'destroy']);
    });

    // Payments routes
    Route::prefix('payments')->group(function () {
        Route::get('/', [PaymentController::class, 'index']);
        Route::post('/', [PaymentController::class, 'store']);
        Route::get('/{id}', [PaymentController::class, 'show']);
        Route::put('/{id}', [PaymentController::class, 'update']);
        Route::delete('/{id}', [PaymentController::class, 'destroy']);
    });

    // Employee Statistics routes
    Route::get('/employee-stats', [App\Http\Controllers\EmployeeStatsController::class, 'index']);
    Route::get('/employee-stats/attendance', [App\Http\Controllers\EmployeeStatsController::class, 'attendanceStats']);
    Route::get('/employee-stats/recent-attendance', [App\Http\Controllers\EmployeeStatsController::class, 'recentAttendance']);

    // Dashboard stats and charts (admin home)
    Route::get('/dashboard/all-stats',  [DashboardController::class, 'allStats']);
    Route::get('/dashboard/all-charts', [DashboardController::class, 'allCharts']);
    Route::get('/dashboard/operations-stats', [DashboardController::class, 'operationsStats']);
    Route::get('/dashboard/clients-stats', [DashboardController::class, 'clientsStats']);
    Route::get('/dashboard/tax-stats', [DashboardController::class, 'taxStats']);
    Route::get('/dashboard/marketing-stats', [DashboardController::class, 'marketingStats']);
    Route::get('/dashboard/accounts-stats', [DashboardController::class, 'accountsStats']);
    Route::get('/dashboard/suppliers-stats', [DashboardController::class, 'suppliersStats']);
    Route::get('/dashboard/stores-stats', [DashboardController::class, 'storesStats']);
    Route::get('/dashboard/machines-stats', [DashboardController::class, 'machinesStats']);
    Route::get('/dashboard/reports-stats', [DashboardController::class, 'reportsStats']);
    Route::get('/dashboard/charts/sales-revenue', [DashboardController::class, 'chartSalesRevenue']);
    Route::get('/dashboard/charts/revenue-trend', [DashboardController::class, 'chartRevenueTrend']);
    Route::get('/dashboard/charts/expenses-profit', [DashboardController::class, 'chartExpensesProfit']);
    Route::get('/dashboard/charts/orders-trend', [DashboardController::class, 'chartOrdersTrend']);
    Route::get('/dashboard/charts/employees-distribution', [DashboardController::class, 'chartEmployeesDistribution']);
    Route::get('/dashboard/charts/machines-status', [DashboardController::class, 'chartMachinesStatus']);

    // Attendance routes
    Route::prefix('attendances')->group(function () {
        Route::get('/', [AttendanceController::class, 'index']);
        Route::post('/', [AttendanceController::class, 'store']);
        Route::get('/{id}', [AttendanceController::class, 'show']);
        Route::put('/{id}', [AttendanceController::class, 'update']);
        Route::delete('/{id}', [AttendanceController::class, 'destroy']);
    });

    // Employee Requests routes
    Route::prefix('employee-requests')->group(function () {
        Route::get('/', [EmployeeRequestController::class, 'index']);
        Route::post('/', [EmployeeRequestController::class, 'store']);
        Route::get('/{id}', [EmployeeRequestController::class, 'show']);
        Route::put('/{id}/status', [EmployeeRequestController::class, 'updateStatus']);
        Route::delete('/{id}', [EmployeeRequestController::class, 'destroy']);
    });

    // Regulations routes
    Route::prefix('regulations')->group(function () {
        Route::get('/', [RegulationController::class, 'index']);
        Route::post('/', [RegulationController::class, 'store']);
        Route::get('/{id}', [RegulationController::class, 'show']);
        Route::put('/{id}', [RegulationController::class, 'update']);
        Route::delete('/{id}', [RegulationController::class, 'destroy']);
    });

    // Rewards routes
    Route::prefix('rewards')->group(function () {
        Route::get('/', [RewardController::class, 'index']);
        Route::post('/', [RewardController::class, 'store']);
        Route::get('/{id}', [RewardController::class, 'show']);
        Route::put('/{id}', [RewardController::class, 'update']);
        Route::delete('/{id}', [RewardController::class, 'destroy']);
    });

    // Sanctions routes
    Route::prefix('sanctions')->group(function () {
        Route::get('/', [SanctionController::class, 'index']);
        Route::post('/', [SanctionController::class, 'store']);
        Route::get('/{id}', [SanctionController::class, 'show']);
        Route::put('/{id}', [SanctionController::class, 'update']);
        Route::delete('/{id}', [SanctionController::class, 'destroy']);
    });

    // Waste Records routes
    Route::prefix('waste-records')->group(function () {
        Route::get('/', [WasteRecordController::class, 'index']);
        Route::post('/', [WasteRecordController::class, 'store']);
        Route::get('/{id}', [WasteRecordController::class, 'show']);
        Route::put('/{id}', [WasteRecordController::class, 'update']);
        Route::delete('/{id}', [WasteRecordController::class, 'destroy']);
    });

    // Attendance Settings routes
    Route::prefix('attendance-settings')->group(function () {
        Route::get('/', [AttendanceSettingController::class, 'index']);
        Route::post('/', [AttendanceSettingController::class, 'store']);
        Route::get('/{id}', [AttendanceSettingController::class, 'show']);
        Route::put('/{id}', [AttendanceSettingController::class, 'update']);
        Route::delete('/{id}', [AttendanceSettingController::class, 'destroy']);
    });

    // Departments routes
    Route::prefix('departments')->group(function () {
        Route::get('/', [DepartmentController::class, 'index']);
        Route::post('/', [DepartmentController::class, 'store']);
        Route::get('/{id}', [DepartmentController::class, 'show']);
        Route::put('/{id}', [DepartmentController::class, 'update']);
        Route::delete('/{id}', [DepartmentController::class, 'destroy']);
    });

    // Employee Reports routes
    Route::prefix('employee-reports')->group(function () {
        Route::get('/', [EmployeeReportController::class, 'index']);
        Route::post('/', [EmployeeReportController::class, 'store']);
        Route::get('/{id}', [EmployeeReportController::class, 'show']);
        Route::put('/{id}', [EmployeeReportController::class, 'update']);
        Route::delete('/{id}', [EmployeeReportController::class, 'destroy']);
    });

    // Operation Reports routes
    Route::prefix('operation-reports')->group(function () {
        Route::get('/', [OperationReportController::class, 'index']);
        Route::post('/', [OperationReportController::class, 'store']);
        Route::get('/{id}', [OperationReportController::class, 'show']);
        Route::put('/{id}', [OperationReportController::class, 'update']);
        Route::delete('/{id}', [OperationReportController::class, 'destroy']);
    });

    // Notifications routes
    Route::prefix('notifications')->group(function () {
        Route::get('/', [NotificationController::class, 'index']);
        Route::post('/', [NotificationController::class, 'store']);
        Route::put('/{id}/read', [NotificationController::class, 'markAsRead']);
        Route::put('/read-all', [NotificationController::class, 'markAllAsRead']);
        Route::delete('/{id}', [NotificationController::class, 'destroy']);
    });

    // Search routes
    Route::get('/search', [SearchController::class, 'search']);

    // Public Form Submissions routes
    Route::prefix('form-submissions')->group(function () {
        Route::get('/my-submissions', [PublicFormSubmissionController::class, 'mySubmissions']);
        Route::post('/', [PublicFormSubmissionController::class, 'store']);
        Route::get('/pending-count', [PublicFormSubmissionController::class, 'pendingCount']);
        
        // Admin routes
        Route::get('/', [PublicFormSubmissionController::class, 'index']);
        Route::get('/{id}', [PublicFormSubmissionController::class, 'show']);
        Route::put('/{id}/status', [PublicFormSubmissionController::class, 'updateStatus']);
        Route::delete('/{id}', [PublicFormSubmissionController::class, 'destroy']);
    });

    // Finance - Customers routes
    Route::prefix('finance/customers')->group(function () {
        Route::get('/', [FinanceCustomerController::class, 'index']);
        Route::post('/', [FinanceCustomerController::class, 'store']);
        Route::get('/{id}', [FinanceCustomerController::class, 'show']);
        Route::put('/{id}', [FinanceCustomerController::class, 'update']);
        Route::delete('/{id}', [FinanceCustomerController::class, 'destroy']);
    });

    // Finance - Vendors routes
    Route::prefix('finance/vendors')->group(function () {
        Route::get('/', [FinanceVendorController::class, 'index']);
        Route::post('/', [FinanceVendorController::class, 'store']);
        Route::get('/{id}', [FinanceVendorController::class, 'show']);
        Route::put('/{id}', [FinanceVendorController::class, 'update']);
        Route::delete('/{id}', [FinanceVendorController::class, 'destroy']);
    });

    // Finance - Bank Accounts routes
    Route::prefix('finance/bank-accounts')->group(function () {
        Route::get('/', [FinanceBankAccountController::class, 'index']);
        Route::post('/', [FinanceBankAccountController::class, 'store']);
        Route::get('/{id}', [FinanceBankAccountController::class, 'show']);
        Route::put('/{id}', [FinanceBankAccountController::class, 'update']);
        Route::delete('/{id}', [FinanceBankAccountController::class, 'destroy']);
    });

    // Finance - Cash Transactions routes
    Route::prefix('finance/cash-transactions')->group(function () {
        Route::get('/', [FinanceCashTransactionController::class, 'index']);
        Route::post('/', [FinanceCashTransactionController::class, 'store']);
        Route::get('/{id}', [FinanceCashTransactionController::class, 'show']);
        Route::put('/{id}', [FinanceCashTransactionController::class, 'update']);
        Route::delete('/{id}', [FinanceCashTransactionController::class, 'destroy']);
    });

    // Finance - Chart of Accounts routes
    Route::prefix('finance/chart-of-accounts')->group(function () {
        Route::get('/', [FinanceChartOfAccountController::class, 'index']);
        Route::post('/', [FinanceChartOfAccountController::class, 'store']);
        Route::get('/{id}', [FinanceChartOfAccountController::class, 'show']);
        Route::put('/{id}', [FinanceChartOfAccountController::class, 'update']);
        Route::delete('/{id}', [FinanceChartOfAccountController::class, 'destroy']);
    });

    // Finance - VAT Tax Records routes
    Route::prefix('finance/vat-tax-records')->group(function () {
        Route::get('/', [FinanceVatTaxRecordController::class, 'index']);
        Route::post('/', [FinanceVatTaxRecordController::class, 'store']);
        Route::get('/{id}', [FinanceVatTaxRecordController::class, 'show']);
        Route::put('/{id}', [FinanceVatTaxRecordController::class, 'update']);
        Route::delete('/{id}', [FinanceVatTaxRecordController::class, 'destroy']);
    });

    // Finance - Invoices routes
    Route::prefix('finance/invoices')->group(function () {
        Route::get('/', [FinanceInvoiceController::class, 'index']);
        Route::post('/', [FinanceInvoiceController::class, 'store']);
        Route::get('/{id}', [FinanceInvoiceController::class, 'show']);
        Route::put('/{id}', [FinanceInvoiceController::class, 'update']);
        Route::delete('/{id}', [FinanceInvoiceController::class, 'destroy']);
    });

    // Tax Rates routes (VAT and Discount rates)
    Route::prefix('tax-rates')->group(function () {
        Route::get('/', [TaxRateController::class, 'index']);
        Route::post('/', [TaxRateController::class, 'store']);
        Route::get('/{id}', [TaxRateController::class, 'show']);
        Route::put('/{id}', [TaxRateController::class, 'update']);
        Route::delete('/{id}', [TaxRateController::class, 'destroy']);
    });

    Route::prefix('cashier-print')->group(function () {
        Route::get('/agents', [CashierPrintController::class, 'index']);
        Route::post('/agents', [CashierPrintController::class, 'store']);
        Route::post('/agents/{agent}/pairing', [CashierPrintController::class, 'refreshPairing']);
        Route::delete('/agents/{agent}', [CashierPrintController::class, 'destroy']);
        Route::post('/agents/{agent}/printers', [CashierPrintController::class, 'storePrinter']);
        Route::post('/printers/{printer}/default', [CashierPrintController::class, 'setDefaultPrinter']);
        Route::post('/printers/{printer}/probe', [CashierPrintController::class, 'probePrinter']);
        Route::delete('/printers/{printer}', [CashierPrintController::class, 'destroyPrinter']);
    });

    // Company Settings routes
    Route::prefix('company-settings')->group(function () {
        Route::get('/', [CompanySettingController::class, 'show']);
        Route::put('/', [CompanySettingController::class, 'update']);
    });

    Route::prefix('telegram')->group(function () {
        Route::get('/settings', [TelegramSettingsController::class, 'index']);
        Route::patch('/settings/{key}', [TelegramSettingsController::class, 'update']);
        Route::post('/settings/bulk-update', [TelegramSettingsController::class, 'bulkUpdate']);
    });

    // Work Orders (فواتير العمل / إضافة فاتورة جديدة) - invoice history + view details
    Route::prefix('work-orders')->group(function () {
        Route::get('/', [WorkOrderController::class, 'index']);
        Route::get('/pending', [WorkOrderController::class, 'pendingIndex']);
        Route::post('/', [WorkOrderController::class, 'store']);
        Route::post('/stock-check', [WorkOrderController::class, 'checkStock']);
        Route::get('/tracking-board', [\App\Http\Controllers\WorkOrderTrackingBoardController::class, 'index']);
        Route::post('/tracking-board/trees', [\App\Http\Controllers\WorkOrderTrackingBoardController::class, 'trees']);
        Route::get('/{id}/tracking-board', [\App\Http\Controllers\WorkOrderTrackingBoardController::class, 'show'])->whereNumber('id');
        Route::post('/{workOrder}/register-production', [WorkOrderController::class, 'registerProduction']);
        Route::post('/{workOrder}/execute', [WorkOrderController::class, 'manualExecute']);
        Route::post('/{id}/pending-assign', [WorkOrderController::class, 'pendingAssign'])->whereNumber('id');
        Route::post('/{id}/pending-approve', [WorkOrderController::class, 'pendingApprove'])->whereNumber('id');
        Route::post('/{id}/balance-credit', [WorkOrderController::class, 'manualBalanceCredit'])->whereNumber('id');
        Route::get('/{id}/stock-movements', [\App\Http\Controllers\StockMovementController::class, 'forWorkOrder'])->whereNumber('id');
        Route::post('/{id}/start', [WorkOrderController::class, 'start']);
        Route::patch('/{id}/steps/{stepId}/complete', [WorkOrderController::class, 'completeExecutionStep']);
        Route::get('/{id}/steps', [WorkOrderController::class, 'steps']);
        Route::put('/{id}/steps/{stepId}/complete', [WorkOrderController::class, 'completeStep']);
        Route::get('/pdf-staging/{token}', [\App\Http\Controllers\WorkOrderPdfInboxController::class, 'show'])
            ->where('token', '[A-Fa-f0-9]{32}');
        Route::get('/{id}/pdf', [WorkOrderController::class, 'downloadPdf']);
        Route::get('/{id}', [WorkOrderController::class, 'show']);
        // POST accepts multipart (pdf_file) — PHP does not populate $_FILES on PUT
        Route::match(['put', 'post'], '/{id}', [WorkOrderController::class, 'update']);
        Route::delete('/{id}', [WorkOrderController::class, 'destroy']);
    });

    // Inventory Stands
    Route::prefix('inventory-stands')->group(function () {
        Route::get('/', [InventoryStandController::class, 'index']);
        Route::get('/{id}', [InventoryStandController::class, 'show']);
        Route::post('/{id}/release-cell/{cellId}', [InventoryStandController::class, 'releaseCell']);
    });

    // Products routes
    Route::prefix('products')->group(function () {
        Route::get('/', [ProductController::class, 'index']);      // products history
        Route::post('/', [ProductController::class, 'store']);     // add product
        Route::get('/{id}', [ProductController::class, 'show']);   // show product
        Route::put('/{id}', [ProductController::class, 'update']); // edit product
        Route::delete('/{id}', [ProductController::class, 'destroy']); // delete product
    });

    // Product Specifications routes
    Route::prefix('product-specifications')->group(function () {
        Route::get('/', [ProductSpecificationController::class, 'index']);
        Route::post('/', [ProductSpecificationController::class, 'store']);
        Route::get('/{id}', [ProductSpecificationController::class, 'show']);
        Route::put('/{id}', [ProductSpecificationController::class, 'update']);
        Route::delete('/{id}', [ProductSpecificationController::class, 'destroy']);
    });

    // Product Materials routes
    Route::prefix('product-materials')->group(function () {
        Route::get('/', [ProductMaterialController::class, 'index']);
        Route::post('/', [ProductMaterialController::class, 'store']);
        Route::get('/{id}', [ProductMaterialController::class, 'show']);
        Route::put('/{id}', [ProductMaterialController::class, 'update']);
        Route::delete('/{id}', [ProductMaterialController::class, 'destroy']);
    });

    // Material Pricing (تسعير الخامات) routes
    Route::prefix('material-pricing')->group(function () {
        Route::get('/', [MaterialPricingController::class, 'index']);
        Route::post('/', [MaterialPricingController::class, 'store']);
        Route::get('/{id}', [MaterialPricingController::class, 'show']);
        Route::put('/{id}', [MaterialPricingController::class, 'update']);
        Route::delete('/{id}', [MaterialPricingController::class, 'destroy']);
    });

    // General Print Pricing (تسعير الطباعة العام) - 6 tables
    Route::prefix('general-print-pricing')->group(function () {
        Route::get('/', [GeneralPrintPricingController::class, 'index']);
        Route::post('/', [GeneralPrintPricingController::class, 'store']);
        Route::get('/{id}', [GeneralPrintPricingController::class, 'show']);
        Route::put('/{id}', [GeneralPrintPricingController::class, 'update']);
        Route::delete('/{id}', [GeneralPrintPricingController::class, 'destroy']);
    });
    Route::prefix('general-copy-pricing')->group(function () {
        Route::get('/', [GeneralCopyPricingController::class, 'index']);
        Route::post('/', [GeneralCopyPricingController::class, 'store']);
        Route::get('/{id}', [GeneralCopyPricingController::class, 'show']);
        Route::put('/{id}', [GeneralCopyPricingController::class, 'update']);
        Route::delete('/{id}', [GeneralCopyPricingController::class, 'destroy']);
    });
    Route::prefix('general-scan-pricing')->group(function () {
        Route::get('/', [GeneralScanPricingController::class, 'index']);
        Route::post('/', [GeneralScanPricingController::class, 'store']);
        Route::get('/{id}', [GeneralScanPricingController::class, 'show']);
        Route::put('/{id}', [GeneralScanPricingController::class, 'update']);
        Route::delete('/{id}', [GeneralScanPricingController::class, 'destroy']);
    });
    Route::prefix('general-print-cut-pricing')->group(function () {
        Route::get('/', [GeneralPrintCutPricingController::class, 'index']);
        Route::post('/', [GeneralPrintCutPricingController::class, 'store']);
        Route::get('/{id}', [GeneralPrintCutPricingController::class, 'show']);
        Route::put('/{id}', [GeneralPrintCutPricingController::class, 'update']);
        Route::delete('/{id}', [GeneralPrintCutPricingController::class, 'destroy']);
    });
    Route::prefix('general-coverage-pricing')->group(function () {
        Route::get('/', [GeneralCoveragePricingController::class, 'index']);
        Route::post('/', [GeneralCoveragePricingController::class, 'store']);
        Route::get('/{id}', [GeneralCoveragePricingController::class, 'show']);
        Route::put('/{id}', [GeneralCoveragePricingController::class, 'update']);
        Route::delete('/{id}', [GeneralCoveragePricingController::class, 'destroy']);
    });
    Route::prefix('general-cutter-plotter-pricing')->group(function () {
        Route::get('/', [GeneralCutterPlotterPricingController::class, 'index']);
        Route::post('/', [GeneralCutterPlotterPricingController::class, 'store']);
        Route::get('/{id}', [GeneralCutterPlotterPricingController::class, 'show']);
        Route::put('/{id}', [GeneralCutterPlotterPricingController::class, 'update']);
        Route::delete('/{id}', [GeneralCutterPlotterPricingController::class, 'destroy']);
    });

    // Product Sizes routes
    Route::prefix('product-sizes')->group(function () {
        Route::get('/', [ProductSizeController::class, 'index']);
        Route::post('/', [ProductSizeController::class, 'store']);
        Route::get('/{id}', [ProductSizeController::class, 'show']);
        Route::put('/{id}', [ProductSizeController::class, 'update']);
        Route::delete('/{id}', [ProductSizeController::class, 'destroy']);
    });

    Route::get('/stock-movements', [\App\Http\Controllers\StockMovementController::class, 'index']);

    Route::prefix('material-stocks')->group(function () {
        Route::get('/', [\App\Http\Controllers\MaterialStockController::class, 'index']);
        Route::post('/change', [\App\Http\Controllers\MaterialStockController::class, 'change']);
        Route::get('/movements', [\App\Http\Controllers\MaterialStockController::class, 'movements']);
        Route::get('/legacy', [\App\Http\Controllers\MaterialStockController::class, 'legacyIndex']);
        Route::post('/legacy', [\App\Http\Controllers\MaterialStockController::class, 'resolveLegacy']);
    });

    Route::prefix('store-contents')->group(function () {
        Route::get('/client/{clientId}', [StoreContentController::class, 'byClient']);
        Route::get('/', [StoreContentController::class, 'index']);
        Route::post('/add', [StoreContentController::class, 'add']);
        Route::post('/subtract', [StoreContentController::class, 'subtract']);
        Route::post('/{id}/adjust', [StoreContentController::class, 'adjust'])->whereNumber('id');
    });
    Route::prefix('inventory-types')->group(function () {
        Route::get('/', [InventoryTypeController::class, 'index']);
        Route::post('/', [InventoryTypeController::class, 'store']);
        Route::put('/{id}', [InventoryTypeController::class, 'update']);
        Route::delete('/{id}', [InventoryTypeController::class, 'destroy']);
    });

    // Product Covers routes
    Route::prefix('product-covers')->group(function () {
        Route::get('/', [ProductCoverController::class, 'index']);
        Route::post('/', [ProductCoverController::class, 'store']);
        Route::get('/{id}', [ProductCoverController::class, 'show']);
        Route::put('/{id}', [ProductCoverController::class, 'update']);
        Route::delete('/{id}', [ProductCoverController::class, 'destroy']);
    });

    // Product Binding routes
    Route::prefix('product-binding')->group(function () {
        Route::get('/', [ProductBindingController::class, 'index']);
        Route::post('/', [ProductBindingController::class, 'store']);
        Route::get('/{id}', [ProductBindingController::class, 'show']);
        Route::put('/{id}', [ProductBindingController::class, 'update']);
        Route::delete('/{id}', [ProductBindingController::class, 'destroy']);
    });

    // Printer Groups routes
    Route::prefix('printer-groups')->group(function () {
        Route::get('/machine-screens-catalog', [PrinterGroupController::class, 'machineScreensCatalog']);
        Route::get('/', [PrinterGroupController::class, 'index']);
        Route::post('/', [PrinterGroupController::class, 'store']);
        Route::get('/{printerGroup}/production-work-orders', [PrinterGroupController::class, 'productionWorkOrders']);
        Route::post('/{printerGroup}/backfill-items', [PrinterGroupController::class, 'backfillItems']);
        Route::get('/{id}', [PrinterGroupController::class, 'show']);
        Route::put('/{id}', [PrinterGroupController::class, 'update']);
        Route::delete('/{id}', [PrinterGroupController::class, 'destroy']);
    });

    // Roll Sizes (مقاسات الرولات) routes
    Route::prefix('roll-sizes')->group(function () {
        Route::get('/', [RollSizeController::class, 'index']);
        Route::post('/', [RollSizeController::class, 'store']);
        Route::get('/{id}', [RollSizeController::class, 'show']);
        Route::put('/{id}', [RollSizeController::class, 'update']);
        Route::delete('/{id}', [RollSizeController::class, 'destroy']);
    });

    // Material Size Settings (مقاسات التجليد، الاسكان، الغلاف، الفولدر، السلوفان) - category-based
    Route::prefix('material-size-settings')->group(function () {
        Route::get('/{category}', [MaterialSizeSettingController::class, 'show']);
        Route::put('/{category}', [MaterialSizeSettingController::class, 'update']);
    });

    // Stand Size Settings (مقاسات الاستاندات) - by roll_up_type
    Route::prefix('stand-size-settings')->group(function () {
        Route::get('/{rollUpType}', [StandSizeSettingController::class, 'show']);
        Route::put('/{rollUpType}', [StandSizeSettingController::class, 'update']);
    });

    // Slovan Types (أنواع السلوفان) routes
    Route::prefix('slovan-types')->group(function () {
        Route::get('/', [SlovanTypeController::class, 'index']);
        Route::post('/', [SlovanTypeController::class, 'store']);
        Route::get('/{id}', [SlovanTypeController::class, 'show']);
        Route::put('/{id}', [SlovanTypeController::class, 'update']);
        Route::delete('/{id}', [SlovanTypeController::class, 'destroy']);
    });

    // Slovan Pricing (سجل تسعير السلوفان) routes
    Route::prefix('slovan-pricing')->group(function () {
        Route::get('/', [SlovanPricingController::class, 'index']);
        Route::post('/', [SlovanPricingController::class, 'store']);
        Route::get('/settings', [SlovanPricingController::class, 'getSettings']);
        Route::put('/settings', [SlovanPricingController::class, 'updateSettings']);
        Route::get('/{id}', [SlovanPricingController::class, 'show']);
        Route::put('/{id}', [SlovanPricingController::class, 'update']);
        Route::delete('/{id}', [SlovanPricingController::class, 'destroy']);
    });

    // Rig Pricing (سجل تسعير الريجة) routes
    Route::prefix('rig-pricing')->group(function () {
        Route::get('/', [RigPricingController::class, 'index']);
        Route::post('/', [RigPricingController::class, 'store']);
        Route::get('/{id}', [RigPricingController::class, 'show']);
        Route::put('/{id}', [RigPricingController::class, 'update']);
        Route::delete('/{id}', [RigPricingController::class, 'destroy']);
    });

    // Rig Types (الريجه) routes - تسعير خدمات بعد الطباعة
    Route::prefix('rig-types')->group(function () {
        Route::get('/', [RigTypeController::class, 'index']);
        Route::post('/', [RigTypeController::class, 'store']);
        Route::get('/{id}', [RigTypeController::class, 'show']);
        Route::put('/{id}', [RigTypeController::class, 'update']);
        Route::delete('/{id}', [RigTypeController::class, 'destroy']);
    });

    // Sharshara Types (الشرشره) routes - تسعير خدمات بعد الطباعة
    Route::prefix('sharshara-types')->group(function () {
        Route::get('/', [SharsharaTypeController::class, 'index']);
        Route::post('/', [SharsharaTypeController::class, 'store']);
        Route::get('/{id}', [SharsharaTypeController::class, 'show']);
        Route::put('/{id}', [SharsharaTypeController::class, 'update']);
        Route::delete('/{id}', [SharsharaTypeController::class, 'destroy']);
    });

    // Double Face Types (الدبل فيس) routes - تسعير خدمات بعد الطباعة
    Route::prefix('double-face-types')->group(function () {
        Route::get('/', [DoubleFaceTypeController::class, 'index']);
        Route::post('/', [DoubleFaceTypeController::class, 'store']);
        Route::get('/{id}', [DoubleFaceTypeController::class, 'show']);
        Route::put('/{id}', [DoubleFaceTypeController::class, 'update']);
        Route::delete('/{id}', [DoubleFaceTypeController::class, 'destroy']);
    });

    // Sharshara Pricing (سجل تسعير الشرشرة) routes
    Route::prefix('sharshara-pricing')->group(function () {
        Route::get('/', [SharsharaPricingController::class, 'index']);
        Route::post('/', [SharsharaPricingController::class, 'store']);
        Route::get('/{id}', [SharsharaPricingController::class, 'show']);
        Route::put('/{id}', [SharsharaPricingController::class, 'update']);
        Route::delete('/{id}', [SharsharaPricingController::class, 'destroy']);
    });

    // Double Face Pricing (سجل تسعير الدبل فيس) routes
    Route::prefix('double-face-pricing')->group(function () {
        Route::get('/', [DoubleFacePricingController::class, 'index']);
        Route::post('/', [DoubleFacePricingController::class, 'store']);
        Route::get('/{id}', [DoubleFacePricingController::class, 'show']);
        Route::put('/{id}', [DoubleFacePricingController::class, 'update']);
        Route::delete('/{id}', [DoubleFacePricingController::class, 'destroy']);
    });

    // Binding Cube Settings (أنواع ومقاسات التكعيب) - إعدادات التجليد - single resource
    Route::prefix('binding-cube-settings')->group(function () {
        Route::get('/', [BindingCubeSettingController::class, 'show']);
        Route::put('/', [BindingCubeSettingController::class, 'update']);
    });

    // Binding Paper Count Settings (إعدادات كمية الورق للنسخة)
    Route::prefix('binding-paper-count-settings')->group(function () {
        Route::get('/', [BindingPaperCountSettingController::class, 'index']);
        Route::post('/', [BindingPaperCountSettingController::class, 'store']);
        Route::get('/{id}', [BindingPaperCountSettingController::class, 'show']);
        Route::put('/{id}', [BindingPaperCountSettingController::class, 'update']);
        Route::delete('/{id}', [BindingPaperCountSettingController::class, 'destroy']);
    });

    // Binding Ring Count Settings (إعدادات عدد الحلقات)
    Route::prefix('binding-ring-count-settings')->group(function () {
        Route::get('/', [BindingRingCountSettingController::class, 'index']);
        Route::post('/', [BindingRingCountSettingController::class, 'store']);
        Route::get('/{id}', [BindingRingCountSettingController::class, 'show']);
        Route::put('/{id}', [BindingRingCountSettingController::class, 'update']);
        Route::delete('/{id}', [BindingRingCountSettingController::class, 'destroy']);
    });

    // Binding Pricing (تسعير التجليد - سوفت كافر، هارد كافر، تكعيب، ...)
    Route::prefix('binding-pricing')->group(function () {
        Route::get('/', [BindingPricingController::class, 'index']);
        Route::post('/', [BindingPricingController::class, 'store']);
        Route::get('/{id}', [BindingPricingController::class, 'show']);
        Route::put('/{id}', [BindingPricingController::class, 'update']);
        Route::delete('/{id}', [BindingPricingController::class, 'destroy']);
    });

    // Cover Size Pricing (تسعير الغلاف — مقاس الغلاف + السعر)
    Route::prefix('cover-size-pricing')->group(function () {
        Route::get('/', [CoverSizePricingController::class, 'index']);
        Route::post('/', [CoverSizePricingController::class, 'store']);
        Route::get('/{id}', [CoverSizePricingController::class, 'show']);
        Route::put('/{id}', [CoverSizePricingController::class, 'update']);
        Route::delete('/{id}', [CoverSizePricingController::class, 'destroy']);
    });

    // Book Count Settings (كميات الدفاتر والنوت بوك)
    Route::prefix('book-count-settings')->group(function () {
        Route::get('/', [BookCountSettingController::class, 'index']);
        Route::post('/', [BookCountSettingController::class, 'store']);
        Route::get('/{id}', [BookCountSettingController::class, 'show']);
        Route::put('/{id}', [BookCountSettingController::class, 'update']);
        Route::delete('/{id}', [BookCountSettingController::class, 'destroy']);
    });

    // Price Lists (قوائم الأسعار - انشاء قائمة أسعار خاصة / فارغة)
    Route::prefix('price-lists')->group(function () {
        Route::get('/', [PriceListController::class, 'index']);
        Route::post('/', [PriceListController::class, 'store']);
        Route::get('/{id}', [PriceListController::class, 'show']);
        Route::put('/{id}', [PriceListController::class, 'update']);
        Route::delete('/{id}', [PriceListController::class, 'destroy']);
        Route::get('/{id}/data', [PriceListController::class, 'getData']);
        Route::put('/{id}/data', [PriceListController::class, 'putAllData']);
    });

    // Card / Folder / Services pricing (تعديل جميع الأسعار)
    Route::prefix('card-pricing')->group(function () {
        Route::get('/', [CardPricingController::class, 'index']);
        Route::post('/', [CardPricingController::class, 'store']);
        Route::get('/{id}', [CardPricingController::class, 'show']);
        Route::put('/{id}', [CardPricingController::class, 'update']);
        Route::delete('/{id}', [CardPricingController::class, 'destroy']);
    });
    Route::prefix('folder-pricing')->group(function () {
        Route::get('/', [FolderPricingController::class, 'index']);
        Route::post('/', [FolderPricingController::class, 'store']);
        Route::get('/{id}', [FolderPricingController::class, 'show']);
        Route::put('/{id}', [FolderPricingController::class, 'update']);
        Route::delete('/{id}', [FolderPricingController::class, 'destroy']);
    });
    Route::prefix('services-pricing')->group(function () {
        Route::get('/', [ServicesPricingController::class, 'index']);
        Route::post('/', [ServicesPricingController::class, 'store']);
        Route::get('/{id}', [ServicesPricingController::class, 'show']);
        Route::put('/{id}', [ServicesPricingController::class, 'update']);
        Route::delete('/{id}', [ServicesPricingController::class, 'destroy']);
    });
    Route::prefix('service-groups')->group(function () {
        Route::get('/', [ServiceGroupController::class, 'index']);
        Route::post('/', [ServiceGroupController::class, 'store']);
        Route::put('/{id}', [ServiceGroupController::class, 'update']);
        Route::delete('/{id}', [ServiceGroupController::class, 'destroy']);
    });
    Route::prefix('services')->group(function () {
        Route::get('/', [ServiceController::class, 'index']);
        Route::post('/', [ServiceController::class, 'store']);
        Route::put('/{id}', [ServiceController::class, 'update']);
        Route::delete('/{id}', [ServiceController::class, 'destroy']);
    });
    Route::get('service-settings-history', [ServiceSettingsHistoryController::class, 'index']);
    Route::delete('service-settings-history/{id}', [ServiceSettingsHistoryController::class, 'destroy']);

    // Folder Pocket / Cover / Stands Machines / Roll-up Stands / Waste pricing (تسعير الطباعة الخاص)
    Route::prefix('folder-pocket-pricing')->group(function () {
        Route::get('/', [FolderPocketPricingController::class, 'index']);
        Route::post('/', [FolderPocketPricingController::class, 'store']);
        Route::get('/{id}', [FolderPocketPricingController::class, 'show']);
        Route::put('/{id}', [FolderPocketPricingController::class, 'update']);
        Route::delete('/{id}', [FolderPocketPricingController::class, 'destroy']);
    });
    Route::prefix('cover-pricing')->group(function () {
        Route::get('/', [CoverPricingController::class, 'index']);
        Route::post('/', [CoverPricingController::class, 'store']);
        Route::get('/{id}', [CoverPricingController::class, 'show']);
        Route::put('/{id}', [CoverPricingController::class, 'update']);
        Route::delete('/{id}', [CoverPricingController::class, 'destroy']);
    });
    Route::prefix('stands-machines-pricing')->group(function () {
        Route::get('/', [StandsMachinesPricingController::class, 'index']);
        Route::post('/', [StandsMachinesPricingController::class, 'store']);
        Route::get('/{id}', [StandsMachinesPricingController::class, 'show']);
        Route::put('/{id}', [StandsMachinesPricingController::class, 'update']);
        Route::delete('/{id}', [StandsMachinesPricingController::class, 'destroy']);
    });
    Route::prefix('roll-up-stands-pricing')->group(function () {
        Route::get('/', [RollUpStandsPricingController::class, 'index']);
        Route::post('/', [RollUpStandsPricingController::class, 'store']);
        Route::get('/{id}', [RollUpStandsPricingController::class, 'show']);
        Route::put('/{id}', [RollUpStandsPricingController::class, 'update']);
        Route::delete('/{id}', [RollUpStandsPricingController::class, 'destroy']);
    });
    Route::prefix('waste-pricing')->group(function () {
        Route::get('/', [WastePricingController::class, 'index']);
        Route::post('/', [WastePricingController::class, 'store']);
        Route::get('/{id}', [WastePricingController::class, 'show']);
        Route::put('/{id}', [WastePricingController::class, 'update']);
        Route::delete('/{id}', [WastePricingController::class, 'destroy']);
    });

    // Client Segments (شرائح العملاء) routes
    Route::prefix('client-segments')->group(function () {
        Route::get('/', [ClientSegmentController::class, 'index']);
        Route::post('/', [ClientSegmentController::class, 'store']);
        Route::get('/{id}', [ClientSegmentController::class, 'show']);
        Route::put('/{id}', [ClientSegmentController::class, 'update']);
        Route::delete('/{id}', [ClientSegmentController::class, 'destroy']);
    });

    // Client Purchasing Power (القوة الشرائية للعملاء) routes
    Route::prefix('client-purchasing-power')->group(function () {
        Route::get('/', [ClientPurchasingPowerController::class, 'index']);
        Route::post('/', [ClientPurchasingPowerController::class, 'store']);
        Route::get('/{id}', [ClientPurchasingPowerController::class, 'show']);
        Route::put('/{id}', [ClientPurchasingPowerController::class, 'update']);
        Route::delete('/{id}', [ClientPurchasingPowerController::class, 'destroy']);
    });

    // Student Faculties (إعدادت الكليات) routes
    Route::prefix('student-faculties')->group(function () {
        Route::get('/', [StudentFacultyController::class, 'index']);
        Route::post('/', [StudentFacultyController::class, 'store']);
        Route::get('/{id}', [StudentFacultyController::class, 'show']);
        Route::put('/{id}', [StudentFacultyController::class, 'update']);
        Route::delete('/{id}', [StudentFacultyController::class, 'destroy']);
    });

    // How Know Us (كيف تعرفت علينا) routes
    Route::prefix('how-know-us')->group(function () {
        Route::get('/', [HowKnowUsController::class, 'index']);
        Route::post('/', [HowKnowUsController::class, 'store']);
        Route::get('/{id}', [HowKnowUsController::class, 'show']);
        Route::put('/{id}', [HowKnowUsController::class, 'update']);
        Route::delete('/{id}', [HowKnowUsController::class, 'destroy']);
    });

    // =========================================================
    // HR MODULE (نظام الموارد البشرية)
    // =========================================================
    Route::prefix('hr')->group(function () {

        // --- Employee Management (إدارة الموظفين) ---
        Route::prefix('employees')->group(function () {
            Route::get('/', [HrEmpCtrl::class, 'index']);
            Route::post('/', [HrEmpCtrl::class, 'store']);
            Route::get('/{id}', [HrEmpCtrl::class, 'show']);
            Route::put('/{id}', [HrEmpCtrl::class, 'update']);
            Route::put('/{id}/status', [HrEmpCtrl::class, 'updateStatus']);
            Route::put('/{id}/position', [HrEmpCtrl::class, 'updatePosition']);
            Route::put('/{id}/salary', [HrEmpCtrl::class, 'updateSalary']);
            Route::post('/{id}/contracts', [HrEmpCtrl::class, 'storeContract']);
            Route::get('/{id}/contracts', [HrEmpCtrl::class, 'contracts']);
            Route::get('/{id}/history', [HrEmpCtrl::class, 'history']);
        });

        // --- Job Titles (المسميات الوظيفية) ---
        Route::prefix('job-titles')->group(function () {
            Route::get('/', [HrJobCtrl::class, 'index']);
            Route::post('/', [HrJobCtrl::class, 'store']);
            Route::put('/{id}', [HrJobCtrl::class, 'update']);
            Route::delete('/{id}', [HrJobCtrl::class, 'destroy']);
        });

        // --- Departments (الأقسام) ---
        Route::prefix('departments')->group(function () {
            Route::get('/', [HrDeptCtrl::class, 'index']);
            Route::post('/', [HrDeptCtrl::class, 'store']);
            Route::put('/{id}', [HrDeptCtrl::class, 'update']);
            Route::delete('/{id}', [HrDeptCtrl::class, 'destroy']);
        });
        Route::get('org-chart', [HrDeptCtrl::class, 'orgChart']);

        // --- Attendance (الحضور والانصراف) ---
        Route::prefix('attendance')->group(function () {
            Route::get('/', [HrAttCtrl::class, 'index']);
            Route::post('/checkin', [HrAttCtrl::class, 'checkIn']);
            Route::post('/checkout', [HrAttCtrl::class, 'checkOut']);
            Route::put('/{id}', [HrAttCtrl::class, 'update']);
            Route::post('/pull-fingerprint', [HrFpCtrl::class, 'pullFingerprint']);
            Route::get('/summary/{employeeId}', [HrAttCtrl::class, 'summary']);
        });

        // --- Work Shifts (شيفتات العمل) ---
        Route::prefix('work-shifts')->group(function () {
            Route::get('/', [HrShiftCtrl::class, 'index']);
            Route::post('/', [HrShiftCtrl::class, 'store']);
            Route::put('/{id}', [HrShiftCtrl::class, 'update']);
            Route::delete('/{id}', [HrShiftCtrl::class, 'destroy']);
        });
        Route::put('employee-shifts/{employeeId}', [HrShiftCtrl::class, 'assignToEmployee']);

        // --- Overtime (أوفرتايم) ---
        Route::prefix('overtime')->group(function () {
            Route::get('/', [HrOvtCtrl::class, 'index']);
            Route::post('/', [HrOvtCtrl::class, 'store']);
            Route::put('/{id}/approve', [HrOvtCtrl::class, 'approve']);
        });

        // --- Fingerprint Devices (أجهزة البصمة) ---
        Route::prefix('fingerprint-devices')->group(function () {
            Route::get('/', [HrFpCtrl::class, 'index']);
            Route::post('/', [HrFpCtrl::class, 'store']);
            Route::put('/{id}', [HrFpCtrl::class, 'update']);
            Route::delete('/{id}', [HrFpCtrl::class, 'destroy']);
        });

        // --- Leave Types (أنواع الإجازات) ---
        Route::prefix('leave-types')->group(function () {
            Route::get('/', [HrLeaveTypeCtrl::class, 'index']);
            Route::post('/', [HrLeaveTypeCtrl::class, 'store']);
            Route::put('/{id}', [HrLeaveTypeCtrl::class, 'update']);
            Route::delete('/{id}', [HrLeaveTypeCtrl::class, 'destroy']);
        });

        // --- Leave Balances (أرصدة الإجازات) ---
        Route::get('leave-balances/{employeeId}', [HrLeaveReqCtrl::class, 'getLeaveBalances']);
        Route::put('leave-balances/{employeeId}', [HrLeaveReqCtrl::class, 'updateLeaveBalance']);

        // --- Leave Requests (طلبات الإجازات) ---
        Route::prefix('leave-requests')->group(function () {
            Route::get('/', [HrLeaveReqCtrl::class, 'index']);
            Route::post('/', [HrLeaveReqCtrl::class, 'store']);
            Route::put('/{id}/approve', [HrLeaveReqCtrl::class, 'approve']);
            Route::put('/{id}/cancel', [HrLeaveReqCtrl::class, 'cancel']);
        });

        // --- WFH Requests (طلبات العمل عن بُعد) ---
        Route::prefix('wfh-requests')->group(function () {
            Route::get('/', [HrWfhCtrl::class, 'index']);
            Route::post('/', [HrWfhCtrl::class, 'store']);
            Route::put('/{id}/approve', [HrWfhCtrl::class, 'approve']);
        });

        // --- Permission Requests (طلبات الأذون) ---
        Route::prefix('permission-requests')->group(function () {
            Route::get('/', [HrPermCtrl::class, 'index']);
            Route::post('/', [HrPermCtrl::class, 'store']);
            Route::put('/{id}/approve', [HrPermCtrl::class, 'approve']);
        });

        // --- Payroll (الرواتب) ---
        Route::prefix('payroll')->group(function () {
            Route::get('/', [HrPayrollCtrl::class, 'index']);
            Route::post('/process', [HrPayrollCtrl::class, 'process']);
            Route::get('/{monthId}', [HrPayrollCtrl::class, 'show']);
            Route::get('/{monthId}/employee/{employeeId}', [HrPayrollCtrl::class, 'showEmployeePayroll']);
            Route::put('/{monthId}/approve', [HrPayrollCtrl::class, 'approve']);
        });

        // --- Allowances (البدلات) ---
        Route::get('allowances/{employeeId}', [HrPayrollCtrl::class, 'allowances']);
        Route::post('allowances', [HrPayrollCtrl::class, 'storeAllowance']);
        Route::put('allowances/{id}', [HrPayrollCtrl::class, 'updateAllowance']);
        Route::delete('allowances/{id}', [HrPayrollCtrl::class, 'destroyAllowance']);
    });

    // --- Machines (الماكينات) ---
    Route::get('/machines', [MachineController::class, 'index']);
    Route::post('/machines', [MachineController::class, 'store']);
    Route::get('/machines/{code}/queue', [MachineController::class, 'queue']);
    Route::get('/machines/{code}/slots', [MachineController::class, 'slotsWithStatus']);
    Route::get('/machines/{code}/machine-queue', [MachineController::class, 'machineQueue']);
    Route::get('/machines/{code}/work-orders', [MachineController::class, 'workOrders']);
    Route::put('/machines/{machine}', [MachineController::class, 'update']);
    Route::delete('/machines/{machine}', [MachineController::class, 'destroy']);
    Route::post('/machines/{machine}/print-jobs', [MachinePrintJobController::class, 'store']);
    Route::get('/machine-print-jobs/{machinePrintJob}', [MachinePrintJobController::class, 'show']);
    Route::post('/machines/{machine}/print-connection/test', [MachinePrintJobController::class, 'test']);
    Route::get('/work-orders/{workOrder}/print-jobs', [MachinePrintJobController::class, 'forWorkOrder']);
    Route::post('/work-orders/{workOrder}/sync-print-impressions', [MachinePrintJobController::class, 'syncWorkOrder']);

    // --- Work Order Items (عناصر أمر الشغل) ---
    Route::get('/work-orders/{workOrderId}/items', [WorkOrderItemController::class, 'index']);
    Route::get('/work-orders/{workOrderId}/items/by-machine/{machineId}', [WorkOrderItemController::class, 'byMachine']);
    Route::patch('/work-order-items/{item}/steps/{stepId}/complete', [WorkOrderItemController::class, 'completeStep']);
    Route::post('/work-order-items/{item}/manual-advance', [\App\Http\Controllers\WorkOrderItemScanController::class, 'manualAdvance']);
    Route::patch('/work-order-items/{item}/force-status', [WorkOrderItemController::class, 'forceStatus']);

    // --- Main Inventory / مخزن التسليم ---
    Route::get('/main-inventory', [MainInventoryController::class, 'index']);
    Route::post('/main-inventory/{id}/release', [MainInventoryController::class, 'release'])->whereNumber('id');

    require base_path('routes/finance.php');
});

// SSE + Polling: inject ?token= as Bearer before Sanctum (EventSource cannot set headers).
Route::middleware(['auth.token_or_query', 'auth:sanctum'])->group(function () {
    Route::get('/machines/{code}/events', [MachineController::class, 'eventStream']);
    Route::get('/machines/{code}/poll',   [MachineController::class, 'poll']);
});
