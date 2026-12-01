<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MarkLegacyConsumedStock extends Command
{
    protected $signature = 'stock:mark-legacy-consumed
        {--apply : Set stock_consumed_legacy. Refuses to run unless --before is set.}
        {--before= : Only orders created before this datetime (Y-m-d H:i:s)}';

    protected $description = 'Count pre-ledger work orders that already consumed stock at insert, and optionally flag them so confirm/execute will not deduct again.';

    public function handle(): int
    {
        if (! Schema::hasTable('work_orders') || ! Schema::hasTable('clients')) {
            $this->error('work_orders or clients is missing.');

            return self::FAILURE;
        }

        $before = $this->option('before');
        $apply = (bool) $this->option('apply');
        if ($apply && (! is_string($before) || trim($before) === '')) {
            $this->error('Refusing to flag orders without --before. Example: --before="2026-11-29 13:00:00"');

            return self::FAILURE;
        }
        if ($apply && ! Schema::hasColumn('work_orders', 'stock_consumed_legacy')) {
            $this->error('stock_consumed_legacy is missing. Run the stock ledger migration first. This was a dry check only.');

            return self::FAILURE;
        }

        $query = DB::table('work_orders')
            ->join('clients', 'clients.id', '=', 'work_orders.client_id')
            ->where('work_orders.status', '!=', 'draft');
        if (is_string($before) && trim($before) !== '') {
            $query->where('work_orders.created_at', '<', $before);
        }
        if (Schema::hasColumn('work_orders', 'stock_consumed_at')) {
            $query->whereNull('work_orders.stock_consumed_at');
        }
        if (Schema::hasColumn('work_orders', 'stock_consumed_legacy')) {
            $query->where('work_orders.stock_consumed_legacy', false);
        }
        if (Schema::hasTable('work_order_stock_lines')) {
            $query->whereNotExists(function ($sub) {
                $sub->select(DB::raw(1))
                    ->from('work_order_stock_lines')
                    ->whereColumn('work_order_stock_lines.work_order_id', 'work_orders.id');
            });
        }

        $rows = $query->get([
            'work_orders.id',
            'work_orders.invoice_number',
            'work_orders.status',
            'work_orders.created_at',
            'clients.client_type',
        ]);

        $pendingSchool = $rows->filter(fn ($row) => $row->status === 'pending' && $row->client_type === 'school')->count();
        $this->info($apply ? 'Apply mode. Rows below will be flagged.' : 'Dry run. No rows were changed.');
        $this->line('Affected orders: '.$rows->count());
        $this->line('Pending school orders: '.$pendingSchool);
        $this->line('Other orders: '.($rows->count() - $pendingSchool));
        if ($rows->isNotEmpty()) {
            $this->table(
                ['id', 'invoice', 'status', 'client_type', 'created_at'],
                $rows->map(fn ($row) => [
                    $row->id,
                    $row->invoice_number,
                    $row->status,
                    $row->client_type,
                    $row->created_at,
                ])->all()
            );
        }

        if (! $apply) {
            $this->warn('Confirm/execute will deduct again until these orders are flagged with --apply --before=...');

            return self::SUCCESS;
        }

        $updated = DB::table('work_orders')->whereIn('id', $rows->pluck('id'))->update([
            'stock_consumed_legacy' => true,
        ]);
        $this->info('Flagged '.$updated.' order(s). Confirm and execute will skip stock deduction. Cancel, delete, and stock edits will not return stock.');

        return self::SUCCESS;
    }
}
