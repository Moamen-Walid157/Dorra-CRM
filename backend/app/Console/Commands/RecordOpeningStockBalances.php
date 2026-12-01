<?php

namespace App\Console\Commands;

use App\Models\ClientInventory;
use App\Models\StoreContent;
use App\Services\StockService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class RecordOpeningStockBalances extends Command
{
    protected $signature = 'stock:opening-balances {--apply : Write one opening ADJUST per row that has no ledger yet and a positive quantity}';

    protected $description = 'Report an opening-balance ADJUST for each current stock row so the ledger matches on-hand quantity. Dry-run unless --apply. Does not change quantities.';

    public function handle(StockService $stock): int
    {
        if (! Schema::hasTable('stock_movements')) {
            $this->error('stock_movements is missing. Run the stock ledger migration first.');

            return self::FAILURE;
        }

        $apply = (bool) $this->option('apply');
        $this->info($apply ? 'Apply mode. Opening rows will be inserted. Quantities are not changed.' : 'Dry run. No rows were written.');

        $negatives = [];
        $planned = 0;
        $written = 0;
        $skippedZero = 0;
        $skippedLedger = 0;

        if (Schema::hasTable('store_contents')) {
            foreach (StoreContent::query()->orderBy('id')->get() as $row) {
                $outcome = $this->classify((int) $row->quantity, StockService::COMPANY, (int) $row->id);
                if ($outcome === 'negative') {
                    $negatives[] = ['company_sheet', $row->id, $row->farkh_type.' / size '.$row->product_size_id, $row->quantity];
                    continue;
                }
                if ($outcome === 'zero') {
                    $skippedZero++;
                    continue;
                }
                if ($outcome === 'ledger') {
                    $skippedLedger++;
                    continue;
                }
                $planned++;
                if ($apply && $stock->recordOpeningSnapshot($row, Auth::id())) {
                    $written++;
                }
            }
        }

        if (Schema::hasTable('client_inventory')) {
            foreach (ClientInventory::query()->orderBy('id')->get() as $row) {
                $outcome = $this->classify((int) $row->quantity, StockService::CLIENT, (int) $row->id);
                if ($outcome === 'negative') {
                    $negatives[] = ['client_inventory', $row->id, $row->item_name, $row->quantity];
                    continue;
                }
                if ($outcome === 'zero') {
                    $skippedZero++;
                    continue;
                }
                if ($outcome === 'ledger') {
                    $skippedLedger++;
                    continue;
                }
                $planned++;
                if ($apply && $stock->recordOpeningSnapshot($row, Auth::id())) {
                    $written++;
                }
            }
        }

        $this->line('Opening ADJUST rows '.($apply ? 'written' : 'planned').': '.($apply ? $written : $planned));
        $this->line('Skipped, quantity 0: '.$skippedZero);
        $this->line('Skipped, ledger already has a row: '.$skippedLedger);
        $this->line('Negative rows (not written, review these): '.count($negatives));
        if ($negatives !== []) {
            $this->table(['stock_type', 'id', 'name', 'quantity'], $negatives);
        }

        return self::SUCCESS;
    }

    private function classify(int $quantity, string $stockType, int $stockId): string
    {
        if ($quantity < 0) {
            return 'negative';
        }
        if ($quantity === 0) {
            return 'zero';
        }
        $exists = DB::table('stock_movements')
            ->where('stock_type', $stockType)
            ->where('stock_id', $stockId)
            ->exists();

        return $exists ? 'ledger' : 'opening';
    }
}
