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
        foreach (['framework/sessions', 'framework/cache', 'framework/views', 'logs', 'app/work_order_inbox'] as $dir) {
            $path = storage_path($dir);
            if (! is_dir($path)) {
                @mkdir($path, 0775, true);
            }
        }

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
