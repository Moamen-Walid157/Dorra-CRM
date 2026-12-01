<?php

namespace App\Services;

use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class WorkOrderItemBarcodeService
{
    /** Start (بدء): 2–3 letters + hyphen + digits only — e.g. PR-12345 */
    private const PREFIX_START = 'PR';

    /** Done (إتمام): distinct prefix so scanners route without DB lookup */
    private const PREFIX_DONE = 'PD';

    /**
     * Generate unique barcode tokens: PR-{n} (start) and PD-{n} (done).
     * Legacy rows may still use IS-xxxxxxxx / ID-xxxxxxxx; those remain valid.
     */
    public static function generateTokens(WorkOrderItem $item): void
    {
        if ($item->barcode_start && $item->barcode_done) {
            return;
        }

        if (!$item->barcode_start || !$item->barcode_done) {
            [$nStart, $nDone] = self::allocateTwoNumericSuffixes();
        }

        if (!$item->barcode_start) {
            $start = self::PREFIX_START.'-'.$nStart;
            if (WorkOrderItem::where('barcode_start', $start)->exists()) {
                $start = self::PREFIX_START.'-'.self::nextNumericSuffixBeyond($nStart);
            }
            $item->barcode_start = $start;
        }

        if (!$item->barcode_done) {
            $done = self::PREFIX_DONE.'-'.$nDone;
            if (WorkOrderItem::where('barcode_done', $done)->exists()) {
                $done = self::PREFIX_DONE.'-'.self::nextNumericSuffixBeyond($nDone);
            }
            $item->barcode_done = $done;
        }

        $item->save();
    }

    /**
     * One pair of PR-/PD- tokens for the whole work order (reused for every production step / machine).
     */
    /**
     * Assign PR-/PD- tokens to any work order items that are still missing barcodes.
     */
    public static function backfillMissingItemBarcodes(WorkOrder $workOrder): void
    {
        $items = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->orderBy('sort_order')
            ->get();

        foreach ($items as $item) {
            self::generateTokens($item);
        }
    }

    public static function assignExecutionBarcodes(WorkOrder $workOrder): void
    {
        if (! Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            return;
        }

        $workOrder->refresh();

        if ($workOrder->execution_barcode_start && $workOrder->execution_barcode_done) {
            return;
        }

        if (! $workOrder->execution_barcode_start || ! $workOrder->execution_barcode_done) {
            [$nStart, $nDone] = self::allocateTwoNumericSuffixes();
        }

        if (! $workOrder->execution_barcode_start) {
            $start = self::PREFIX_START.'-'.$nStart;
            while (self::startTokenExists($start)) {
                $nStart = self::nextNumericSuffixBeyond($nStart);
                $start = self::PREFIX_START.'-'.$nStart;
            }
            $workOrder->execution_barcode_start = $start;
        }

        if (! $workOrder->execution_barcode_done) {
            $done = self::PREFIX_DONE.'-'.$nDone;
            while (self::doneTokenExists($done)) {
                $nDone = self::nextNumericSuffixBeyond($nDone);
                $done = self::PREFIX_DONE.'-'.$nDone;
            }
            $workOrder->execution_barcode_done = $done;
        }

        $workOrder->save();
    }

    private static function startTokenExists(string $token): bool
    {
        return WorkOrderItem::where('barcode_start', $token)->exists()
            || (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])
                && WorkOrder::where('execution_barcode_start', $token)->exists());
    }

    private static function doneTokenExists(string $token): bool
    {
        return WorkOrderItem::where('barcode_done', $token)->exists()
            || (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])
                && WorkOrder::where('execution_barcode_done', $token)->exists());
    }

    /**
     * @return array{0: int, 1: int}
     */
    private static function allocateTwoNumericSuffixes(): array
    {
        return DB::transaction(function () {
            $max = self::maxNumericSuffixAcrossBarcodes();

            return [$max + 1, $max + 2];
        });
    }

    private static function maxNumericSuffixAcrossBarcodes(): int
    {
        $max = 0;
        WorkOrderItem::query()
            ->select(['id', 'barcode_start', 'barcode_done'])
            ->orderBy('id')
            ->chunkById(500, function ($rows) use (&$max): void {
                foreach ($rows as $row) {
                    foreach ([$row->barcode_start, $row->barcode_done] as $bc) {
                        if (! is_string($bc) || $bc === '') {
                            continue;
                        }
                        if (preg_match('/^[A-Za-z]{2,3}-(\d+)$/', $bc, $m)) {
                            $max = max($max, (int) $m[1]);
                        }
                    }
                }
            });

        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            WorkOrder::query()
                ->select(['id', 'execution_barcode_start', 'execution_barcode_done'])
                ->orderBy('id')
                ->chunkById(500, function ($rows) use (&$max): void {
                    foreach ($rows as $row) {
                        foreach ([$row->execution_barcode_start, $row->execution_barcode_done] as $bc) {
                            if (! is_string($bc) || $bc === '') {
                                continue;
                            }
                            if (preg_match('/^[A-Za-z]{2,3}-(\d+)$/', $bc, $m)) {
                                $max = max($max, (int) $m[1]);
                            }
                        }
                    }
                });
        }

        return $max;
    }

    private static function nextNumericSuffixBeyond(int $min): int
    {
        $max = $min;
        WorkOrderItem::query()
            ->select(['id', 'barcode_start', 'barcode_done'])
            ->orderBy('id')
            ->chunkById(500, function ($rows) use (&$max): void {
                foreach ($rows as $row) {
                    foreach ([$row->barcode_start, $row->barcode_done] as $bc) {
                        if (! is_string($bc) || $bc === '') {
                            continue;
                        }
                        if (preg_match('/^[A-Za-z]{2,3}-(\d+)$/', $bc, $m)) {
                            $n = (int) $m[1];
                            if ($n > $max) {
                                $max = $n;
                            }
                        }
                    }
                }
            });

        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            WorkOrder::query()
                ->select(['id', 'execution_barcode_start', 'execution_barcode_done'])
                ->orderBy('id')
                ->chunkById(500, function ($rows) use (&$max): void {
                    foreach ($rows as $row) {
                        foreach ([$row->execution_barcode_start, $row->execution_barcode_done] as $bc) {
                            if (! is_string($bc) || $bc === '') {
                                continue;
                            }
                            if (preg_match('/^[A-Za-z]{2,3}-(\d+)$/', $bc, $m)) {
                                $n = (int) $m[1];
                                if ($n > $max) {
                                    $max = $n;
                                }
                            }
                        }
                    }
                });
        }

        return $max + 1;
    }
}
