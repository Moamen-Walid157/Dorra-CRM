<?php

use App\Http\Controllers\Finance\InsightController;
use App\Http\Controllers\Finance\MovementController;
use App\Http\Controllers\Finance\SafeController;
use App\Http\Controllers\Finance\VoucherController;
use Illuminate\Support\Facades\Route;

Route::prefix('finance')->group(function () {
    $read = 'finance.permission';
    $throttle = 'throttle:finance-write';

    Route::get('dashboard', [InsightController::class, 'dashboard'])->middleware($read.':finance.dashboard.view');
    Route::get('safes/tree', [SafeController::class, 'tree'])->middleware($read.':finance.safes.view');
    Route::get('safes', [SafeController::class, 'index'])->middleware($read.':finance.safes.view');
    Route::get('safes/{id}', [SafeController::class, 'show'])->middleware($read.':finance.safes.view');
    Route::post('safes', [SafeController::class, 'store'])->middleware([$throttle, $read.':finance.safes.create']);
    Route::put('safes/{id}', [SafeController::class, 'update'])->middleware([$throttle, $read.':finance.safes.update']);
    Route::delete('safes/{id}', [SafeController::class, 'destroy'])->middleware([$throttle, $read.':finance.safes.delete']);

    Route::get('safe-transactions', [MovementController::class, 'transactions'])->middleware($read.':finance.safe_transactions.view');
    Route::get('safe-transactions/{id}', [MovementController::class, 'showTransaction'])->middleware($read.':finance.safe_transactions.view');
    Route::post('safe-transactions/{id}/approve', [MovementController::class, 'approveTransaction'])->middleware([$throttle, $read.':finance.safe_transactions.approve']);
    Route::post('safe-transactions/{id}/reject', [MovementController::class, 'rejectTransaction'])->middleware([$throttle, $read.':finance.safe_transactions.approve']);
    Route::post('safe-transactions/{id}/reverse', [MovementController::class, 'reverseTransaction'])->middleware([$throttle, $read.':finance.safe_transactions.approve']);

    Route::get('transfers', [MovementController::class, 'transfers'])->middleware($read.':finance.safe_transfers.view');
    Route::post('transfers', [MovementController::class, 'storeTransfer'])->middleware([$throttle, $read.':finance.safe_transfers.create']);
    Route::post('transfers/{id}/confirm', [MovementController::class, 'confirmTransfer'])->middleware([$throttle, $read.':finance.safe_transfers.update']);
    Route::post('transfers/{id}/reject', [MovementController::class, 'rejectTransfer'])->middleware([$throttle, $read.':finance.safe_transfers.update']);

    Route::get('closings', [MovementController::class, 'closings'])->middleware($read.':finance.safe_closing.view');
    Route::post('closings', [MovementController::class, 'storeClosing'])->middleware([$throttle, $read.':finance.safe_closing.create']);
    Route::post('closings/{id}/approve', [MovementController::class, 'approveClosing'])->middleware([$throttle, $read.':finance.safe_closing.approve']);
    Route::post('closings/{id}/reopen', [MovementController::class, 'reopenClosing'])->middleware([$throttle, $read.':finance.safe_closing.approve']);

    Route::get('receipts', [VoucherController::class, 'receipts'])->middleware($read.':finance.receipts.view');
    Route::post('receipts', [VoucherController::class, 'storeReceipt'])->middleware([$throttle, $read.':finance.receipts.create']);
    Route::get('receipts/{id}', [VoucherController::class, 'showReceipt'])->middleware($read.':finance.receipts.view');
    Route::get('receipts/{id}/pdf', [VoucherController::class, 'receiptPdf'])->middleware($read.':finance.receipts.view');
    Route::post('receipts/{id}/reverse', [VoucherController::class, 'reverseReceipt'])->middleware([$throttle, $read.':finance.receipts.approve']);

    Route::get('payments', [VoucherController::class, 'payments'])->middleware($read.':finance.payments.view');
    Route::post('payments', [VoucherController::class, 'storePayment'])->middleware([$throttle, $read.':finance.payments.create']);
    Route::get('payments/{id}/pdf', [VoucherController::class, 'paymentPdf'])->middleware($read.':finance.payments.view');
    Route::post('payments/{id}/approve', [VoucherController::class, 'approvePayment'])->middleware([$throttle, $read.':finance.payments.approve']);
    Route::post('payments/{id}/reject', [VoucherController::class, 'rejectPayment'])->middleware([$throttle, $read.':finance.payments.approve']);

    Route::get('supplier-bills', [VoucherController::class, 'bills'])->middleware($read.':finance.supplier_accounts.view');
    Route::post('supplier-bills', [VoucherController::class, 'storeBill'])->middleware([$throttle, $read.':finance.supplier_accounts.create']);

    Route::get('expenses', [VoucherController::class, 'expenses'])->middleware($read.':finance.expenses.view');
    Route::post('expenses', [VoucherController::class, 'storeExpense'])->middleware([$throttle, $read.':finance.expenses.create']);
    Route::post('expenses/{id}/approve', [VoucherController::class, 'approveExpense'])->middleware([$throttle, $read.':finance.expenses.approve']);
    Route::post('expenses/{id}/reject', [VoucherController::class, 'rejectExpense'])->middleware([$throttle, $read.':finance.expenses.approve']);

    Route::get('categories', [VoucherController::class, 'categories'])->middleware($read.':finance.expense_categories.view');
    Route::post('categories', [VoucherController::class, 'storeCategory'])->middleware([$throttle, $read.':finance.expense_categories.create']);
    Route::put('categories/{id}', [VoucherController::class, 'updateCategory'])->middleware([$throttle, $read.':finance.expense_categories.update']);

    Route::get('cheques', [VoucherController::class, 'cheques'])->middleware($read.':finance.cheques.view');
    Route::post('cheques', [VoucherController::class, 'storeCheque'])->middleware([$throttle, $read.':finance.cheques.create']);
    Route::post('cheques/{id}/status', [VoucherController::class, 'transitionCheque'])->middleware([$throttle, $read.':finance.cheques.update']);

    Route::get('customer-accounts/{clientId}', [InsightController::class, 'customerBalance'])->middleware($read.':finance.customer_accounts.view');
    Route::get('customer-accounts/{clientId}/statement', [InsightController::class, 'customerStatement'])->middleware($read.':finance.customer_accounts.view');
    Route::put('customer-accounts/{clientId}/credit-limit', [InsightController::class, 'creditLimit'])->middleware([$throttle, $read.':finance.customer_accounts.update']);
    Route::get('supplier-accounts/{vendorId}/statement', [InsightController::class, 'supplierStatement'])->middleware($read.':finance.supplier_accounts.view');
    Route::get('invoices/{invoiceId}/payment-history', [InsightController::class, 'invoiceHistory'])->middleware($read.':finance.invoices.view');
    Route::get('work-orders/{workOrderId}/profitability', [InsightController::class, 'jobProfit'])->middleware($read.':finance.reports.view');

    Route::get('reports/{report}', [InsightController::class, 'report'])->middleware($read.':finance.reports.view');
    Route::get('audit-logs', [InsightController::class, 'audit'])->middleware($read.':finance.audit_log.view');
    Route::get('settings', [InsightController::class, 'settings'])->middleware($read.':finance.settings.view');
    Route::put('settings', [InsightController::class, 'updateSettings'])->middleware([$throttle, $read.':finance.settings.update']);
    Route::get('settings/users', [InsightController::class, 'users'])->middleware($read.':finance.settings.view');
    Route::post('settings/roles', [InsightController::class, 'assignRole'])->middleware([$throttle, $read.':finance.settings.update']);
});
