<?php

namespace App\Providers;

use App\Models\FinanceInvoice;
use App\Models\WorkOrder;
use App\Services\Finance\SettlementService;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        FinanceInvoice::updated(function (FinanceInvoice $invoice) {
            if ($invoice->wasChanged('status') && $invoice->status === 'cancelled' && Schema::hasTable('finance_receipt_allocations')) {
                app(SettlementService::class)->releaseDocument('finance_invoice', $invoice->id);
            }
        });

        WorkOrder::updated(function (WorkOrder $order) {
            if ($order->wasChanged('status') && $order->status === 'cancelled' && Schema::hasTable('finance_receipt_allocations')) {
                app(SettlementService::class)->releaseDocument('work_order', $order->id);
            }
        });
    }
}
