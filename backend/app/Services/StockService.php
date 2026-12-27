<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\ClientInventory;
use App\Models\ProductSize;
use App\Models\StockMovement;
use App\Models\StoreContent;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The only writer of store_contents.quantity and client_inventory.quantity.
 * Every change locks the row and appends a stock_movements record.
 */
class StockService
{
    public const COMPANY = 'company_sheet';

    public const CLIENT = 'client_inventory';

    public function receiveCompany(
        string $farkhType,
        int $productSizeId,
        int $quantity,
        ?int $userId,
        string $reason,
        string $storeType = 'company',
        int $clientId = 0,
        ?int $minAlert = null,
    ): StoreContent {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($farkhType, $productSizeId, $quantity, $userId, $reason, $storeType, $clientId, $minAlert) {
            $row = $this->lockCompanyRow($farkhType, $productSizeId, $storeType, $clientId, true);
            if ($minAlert !== null) {
                $row->min_alert_quantity = $minAlert;
            }
            $this->apply($row, $quantity, 'IN', $userId, $reason, null);

            return $row->fresh();
        });
    }

    public function issueCompany(
        string $farkhType,
        int $productSizeId,
        int $quantity,
        ?int $userId,
        string $reason,
        ?int $workOrderId = null,
        string $storeType = 'company',
        int $clientId = 0,
        string $movementType = 'OUT',
    ): StoreContent {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($farkhType, $productSizeId, $quantity, $userId, $reason, $workOrderId, $storeType, $clientId, $movementType) {
            $row = $this->lockCompanyRow($farkhType, $productSizeId, $storeType, $clientId, false);
            $available = $row ? (int) $row->quantity : 0;
            if (! $row) {
                if ($workOrderId && (\App\Support\WorkOrderStockOverride::confirmed() || \App\Support\WorkOrderStockOverride::collecting())) {
                    $row = $this->lockCompanyRow($farkhType, $productSizeId, $storeType, $clientId, true);
                }
                if (! $row) {
                    throw new InsufficientStockException($this->companyLabel($farkhType, $productSizeId), $available, $quantity);
                }
            }
            $this->apply($row, -$quantity, $movementType, $userId, $reason, $workOrderId);

            return $row->fresh();
        });
    }

    public function returnCompany(
        int $stockId,
        int $quantity,
        ?int $userId,
        string $reason,
        ?int $workOrderId = null,
    ): StoreContent {
        return $this->addToCompanyId($stockId, $quantity, 'RETURN', $userId, $reason, $workOrderId);
    }

    /**
     * Ledger-only snapshot. Does not change the stored quantity.
     * Skips rows that already have any movement, and rows whose quantity is not positive.
     */
    public function recordOpeningSnapshot(StoreContent|ClientInventory $row, ?int $userId): bool
    {
        return DB::transaction(function () use ($row, $userId) {
            $locked = $row instanceof ClientInventory
                ? ClientInventory::where('id', $row->id)->lockForUpdate()->first()
                : StoreContent::where('id', $row->id)->lockForUpdate()->first();
            if (! $locked) {
                return false;
            }
            $qty = (int) $locked->quantity;
            if ($qty <= 0) {
                return false;
            }
            $stockType = $locked instanceof ClientInventory ? self::CLIENT : self::COMPANY;
            $already = StockMovement::where('stock_type', $stockType)->where('stock_id', $locked->id)->exists();
            if ($already) {
                return false;
            }
            StockMovement::create([
                'stock_type' => $stockType,
                'stock_id' => $locked->id,
                'type' => 'ADJUST',
                'quantity' => $qty,
                'quantity_before' => 0,
                'quantity_after' => $qty,
                'work_order_id' => null,
                'user_id' => $userId,
                'reason' => 'رصيد افتتاحي قبل دفتر المخزون',
            ]);

            return true;
        });
    }

    public function adjustCompany(int $stockId, int $delta, ?int $userId, string $reason): StoreContent
    {
        $this->assertReason($reason);
        if ($delta === 0) {
            throw ValidationException::withMessages(['quantity' => 'كمية التسوية يجب أن تكون أكبر من صفر.']);
        }

        return DB::transaction(function () use ($stockId, $delta, $userId, $reason) {
            $row = StoreContent::where('id', $stockId)->lockForUpdate()->first();
            if (! $row) {
                throw new InsufficientStockException('صنف مخزن #'.$stockId, 0, $delta < 0 ? abs($delta) : 0);
            }
            if ($delta < 0 && (int) $row->quantity < abs($delta)) {
                throw new InsufficientStockException($this->companyLabel($row->farkh_type, (int) $row->product_size_id), (int) $row->quantity, abs($delta));
            }
            $this->apply($row, $delta, 'ADJUST', $userId, $reason, null);

            return $row->fresh();
        });
    }

    public function receiveClient(ClientInventory $item, int $quantity, ?int $userId, string $reason): ClientInventory
    {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($item, $quantity, $userId, $reason) {
            $row = ClientInventory::where('id', $item->id)->lockForUpdate()->firstOrFail();
            $this->apply($row, $quantity, 'IN', $userId, $reason, null);

            return $row->fresh();
        });
    }

    public function issueClient(
        ClientInventory $item,
        int $quantity,
        ?int $userId,
        string $reason,
        ?int $workOrderId = null,
        string $movementType = 'OUT',
    ): ClientInventory {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($item, $quantity, $userId, $reason, $workOrderId, $movementType) {
            $row = ClientInventory::where('id', $item->id)->lockForUpdate()->first();
            $available = $row ? (int) $row->quantity : 0;
            if (! $row) {
                throw new InsufficientStockException('خامة #'.$item->id, $available, $quantity);
            }
            $this->apply($row, -$quantity, $movementType, $userId, $reason, $workOrderId);

            return $row->fresh();
        });
    }

    public function returnClient(int $stockId, int $quantity, ?int $userId, string $reason, ?int $workOrderId = null): ClientInventory
    {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($stockId, $quantity, $userId, $reason, $workOrderId) {
            $row = ClientInventory::where('id', $stockId)->lockForUpdate()->first();
            if (! $row) {
                throw new InsufficientStockException('خامة عميل #'.$stockId, 0, $quantity);
            }
            $this->apply($row, $quantity, 'RETURN', $userId, $reason, $workOrderId);

            return $row->fresh();
        });
    }

    public function adjustClient(int $stockId, int $delta, ?int $userId, string $reason): ClientInventory
    {
        $this->assertReason($reason);
        if ($delta === 0) {
            throw ValidationException::withMessages(['quantity' => 'كمية التسوية يجب أن تكون أكبر من صفر.']);
        }

        return DB::transaction(function () use ($stockId, $delta, $userId, $reason) {
            $row = ClientInventory::where('id', $stockId)->lockForUpdate()->first();
            if (! $row) {
                throw new InsufficientStockException('خامة عميل #'.$stockId, 0, $delta < 0 ? abs($delta) : 0);
            }
            if ($delta < 0 && (int) $row->quantity < abs($delta)) {
                throw new InsufficientStockException($row->item_name, (int) $row->quantity, abs($delta));
            }
            $this->apply($row, $delta, 'ADJUST', $userId, $reason, null);

            return $row->fresh();
        });
    }

    private function addToCompanyId(int $stockId, int $quantity, string $type, ?int $userId, string $reason, ?int $workOrderId): StoreContent
    {
        $this->assertPositive($quantity, 'quantity');
        $this->assertReason($reason);

        return DB::transaction(function () use ($stockId, $quantity, $type, $userId, $reason, $workOrderId) {
            $row = StoreContent::where('id', $stockId)->lockForUpdate()->first();
            if (! $row) {
                throw new InsufficientStockException('صنف مخزن #'.$stockId, 0, $quantity);
            }
            $this->apply($row, $quantity, $type, $userId, $reason, $workOrderId);

            return $row->fresh();
        });
    }

    private function lockCompanyRow(string $farkhType, int $productSizeId, string $storeType, int $clientId, bool $create): ?StoreContent
    {
        $query = [
            'farkh_type' => $farkhType,
            'product_size_id' => $productSizeId,
            'store_type' => $storeType,
            'client_id' => $clientId,
        ];

        $row = StoreContent::where($query)->lockForUpdate()->first();
        if ($row || ! $create) {
            return $row;
        }

        try {
            StoreContent::create($query + ['quantity' => 0]);
        } catch (QueryException) {
            // Another transaction inserted the same key first.
        }

        return StoreContent::where($query)->lockForUpdate()->first();
    }

    private function apply(StoreContent|ClientInventory $row, int $delta, string $type, ?int $userId, string $reason, ?int $workOrderId): void
    {
        $before = (int) $row->quantity;
        $after = $before + $delta;
        if ($after < 0 && $delta < 0) {
            $name = $row instanceof ClientInventory
                ? $row->item_name
                : $this->companyLabel($row->farkh_type, (int) $row->product_size_id);
            if (! \App\Support\WorkOrderStockOverride::permit($name, $before, abs($delta), $workOrderId)) {
                throw new InsufficientStockException($name, $before, abs($delta));
            }
            $reason = \App\Support\WorkOrderStockOverride::reason($reason, $before, $after);
        }

        $row->quantity = $after;
        $row->save();

        StockMovement::create([
            'stock_type' => $row instanceof ClientInventory ? self::CLIENT : self::COMPANY,
            'stock_id' => $row->id,
            'type' => $type,
            'quantity' => abs($delta),
            'quantity_before' => $before,
            'quantity_after' => $after,
            'work_order_id' => $workOrderId,
            'user_id' => $userId,
            'reason' => $reason,
        ]);
    }

    private function companyLabel(string $farkhType, int $productSizeId): string
    {
        $size = ProductSize::find($productSizeId);

        return trim(($size->name ?? ('مقاس #'.$productSizeId)).' / '.$farkhType);
    }

    private function assertPositive(int $quantity, string $field): void
    {
        if ($quantity <= 0) {
            throw ValidationException::withMessages([$field => 'الكمية يجب أن تكون أكبر من صفر.']);
        }
    }

    private function assertReason(string $reason): void
    {
        if (trim($reason) === '') {
            throw ValidationException::withMessages(['reason' => 'سبب الحركة مطلوب.']);
        }
    }
}
