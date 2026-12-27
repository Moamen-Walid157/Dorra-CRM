<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\ClientInventory;
use App\Models\MaterialStock;
use App\Models\StoreContent;
use Illuminate\Support\Facades\Schema;
use App\Models\WorkOrder;
use App\Models\WorkOrderStockLine;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Plans, consumes, returns, and adjusts the stock lines of one work order.
 * Consumption runs once, when the order becomes confirmed.
 */
class WorkOrderStockService
{
    public function __construct(private readonly StockService $stock)
    {
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<int, array<string, mixed>>
     */
    public function buildPlan(array $payload, int $clientId): array
    {
        $hasMaterialMetadata = false;
        foreach ((is_array($payload['sections'] ?? null) ? $payload['sections'] : []) as $section) {
            foreach (($section['parts'] ?? []) as $part) {
                foreach (($part['descriptionLines'] ?? []) as $description) {
                    if (is_array($description) && ($description['label'] ?? '') === 'stock_material_id') {
                        $hasMaterialMetadata = true;
                        break 3;
                    }
                }
            }
        }
        if (! empty($payload['material_inventory']) || $hasMaterialMetadata) {
            $allFromClient = ($payload['inventory_source'] ?? 'company') === 'client';

            return app(MaterialStockService::class)->planFromSections(
                is_array($payload['sections'] ?? null) ? $payload['sections'] : [],
                $clientId,
                $allFromClient
            );
        }

        $lines = [];
        foreach ($this->rawDeductionRows($payload) as $row) {
            $qty = (int) ($row['sheet_quantity'] ?? $row['quantity'] ?? 0);
            if ($qty <= 0) {
                continue;
            }
            if (($row['stock_type'] ?? '') === StockService::CLIENT || ! empty($row['client_inventory_id'])) {
                $lines[] = $this->clientPlanLine(
                    (int) ($row['client_inventory_id'] ?? $row['stock_id'] ?? 0),
                    $qty,
                    (string) ($row['unit'] ?? ''),
                    $clientId
                );
                continue;
            }
            if (empty($row['farkh_type']) || empty($row['product_size_id'])) {
                continue;
            }
            $forClient = ! empty($row['deduct_from_client']);
            $lines[] = [
                'stock_type' => StockService::COMPANY,
                'farkh_type' => (string) $row['farkh_type'],
                'product_size_id' => (int) $row['product_size_id'],
                'quantity' => $qty,
                'store_type' => $forClient ? 'client' : 'company',
                'client_id' => $forClient ? $clientId : 0,
            ];
        }

        if (($payload['inventory_source'] ?? 'company') === 'client' && ! empty($payload['client_inventory_id'])) {
            $qty = (int) ($payload['client_inventory_quantity'] ?? 0);
            if ($qty <= 0) {
                throw ValidationException::withMessages([
                    'client_inventory_quantity' => 'أدخل الكمية المطلوب خصمها من خامة العميل.',
                ]);
            }
            $lines[] = $this->clientPlanLine(
                (int) $payload['client_inventory_id'],
                $qty,
                (string) ($payload['client_inventory_unit'] ?? ''),
                $clientId
            );
        }

        return $this->mergePlan($lines);
    }

    /** Read-only check used before resetting the form or uploading files. */
    public function shortagesForPlan(array $plan): array
    {
        $totals = [];
        foreach ($plan as $line) {
            $qty = (int) ($line['quantity'] ?? 0);
            if ($qty <= 0) {
                continue;
            }
            $line = $this->redirectLegacyLine($line);
            $type = $line['stock_type'] ?? StockService::COMPANY;
            if ($type === MaterialStockService::TYPE) {
                $materialId = (int) $line['product_material_id'];
                $sizeId = (int) ($line['product_size_id'] ?? 0);
                $owner = (int) ($line['client_id'] ?? 0);
                $key = "material:{$materialId}:{$sizeId}:{$owner}";
                $available = (int) (MaterialStock::where([
                    'product_material_id' => $materialId,
                    'product_size_id' => $sizeId,
                    'client_id' => $owner,
                ])->value('quantity') ?? 0);
                $label = app(MaterialStockService::class)->label($materialId, $sizeId)
                    .($owner > 0 ? ' (مخزون العميل)' : ' (مخزون الشركة)');
            } elseif ($type === StockService::CLIENT) {
                $item = ClientInventory::find((int) ($line['stock_id'] ?? 0));
                $key = 'client:'.(int) ($line['stock_id'] ?? 0);
                $available = (int) ($item?->quantity ?? 0);
                $label = (string) ($item?->item_name ?? 'خامة العميل');
            } else {
                $farkh = (string) ($line['farkh_type'] ?? '');
                $sizeId = (int) ($line['product_size_id'] ?? 0);
                $store = (string) ($line['store_type'] ?? 'company');
                $owner = (int) ($line['client_id'] ?? 0);
                $key = "company:{$farkh}:{$sizeId}:{$store}:{$owner}";
                $available = (int) (StoreContent::where([
                    'farkh_type' => $farkh,
                    'product_size_id' => $sizeId,
                    'store_type' => $store,
                    'client_id' => $owner,
                ])->value('quantity') ?? 0);
                $size = \App\Models\ProductSize::find($sizeId);
                $label = trim(($size?->name ?? '').' / '.$farkh, ' /');
            }
            if (! isset($totals[$key])) {
                $totals[$key] = ['item' => $label, 'available' => $available, 'required' => 0];
            }
            $totals[$key]['required'] += $qty;
        }

        return array_values(array_filter($totals, fn ($t) => $t['available'] < $t['required']));
    }

    public function consume(WorkOrder $order, ?int $userId): void
    {
        \App\Support\WorkOrderStockOverride::run(fn () => $this->consumeStock($order, $userId));
    }

    private function consumeStock(WorkOrder $order, ?int $userId): void
    {
        DB::transaction(function () use ($order, $userId) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($locked->stock_consumed_at !== null || $locked->stock_consumed_legacy) {
                return;
            }

            $clientDeducted = 0;
            foreach ($this->storedPlan($locked) as $line) {
                $qty = (int) $line['quantity'];
                if ($qty <= 0) {
                    continue;
                }
                $line = $this->redirectLegacyLine($line);
                if ($line['stock_type'] === MaterialStockService::TYPE) {
                    $updated = app(MaterialStockService::class)->issue(
                        $line,
                        $qty,
                        $userId,
                        'خصم أمر شغل '.($locked->invoice_number ?? $locked->id),
                        $locked->id
                    );
                    $this->writeLine($locked->id, MaterialStockService::TYPE, $updated->id, $qty);
                    continue;
                }
                if ($line['stock_type'] === StockService::CLIENT) {
                    $item = ClientInventory::where('id', (int) $line['stock_id'])->first();
                    if (! $item || (int) $item->client_id !== (int) $locked->client_id) {
                        throw ValidationException::withMessages([
                            'client_inventory_id' => 'خامة المخزون لا تخص هذا العميل.',
                        ]);
                    }
                    $updated = $this->stock->issueClient(
                        $item,
                        $qty,
                        $userId,
                        'خصم أمر شغل '.($locked->invoice_number ?? $locked->id),
                        $locked->id
                    );
                    $this->writeLine($locked->id, StockService::CLIENT, $updated->id, $qty);
                    $clientDeducted += $qty;
                    continue;
                }

                $updated = $this->stock->issueCompany(
                    (string) $line['farkh_type'],
                    (int) $line['product_size_id'],
                    $qty,
                    $userId,
                    'خصم أمر شغل '.($locked->invoice_number ?? $locked->id),
                    $locked->id,
                    (string) ($line['store_type'] ?? 'company'),
                    (int) ($line['client_id'] ?? 0)
                );
                $this->writeLine($locked->id, StockService::COMPANY, $updated->id, $qty);
            }

            $locked->stock_consumed_at = now();
            if ($clientDeducted > 0) {
                $locked->client_inventory_deducted = $clientDeducted;
            }
            $locked->save();
        });
    }

    public function returnAll(WorkOrder $order, ?int $userId, string $reason): void
    {
        if ($order->stock_consumed_legacy) {
            throw ValidationException::withMessages([
                'status' => 'أمر قديم بلا خطة مخزون موثوقة. الإرجاع التلقائي ممنوع. سجّل تسوية يدوية بسبب.',
            ]);
        }

        DB::transaction(function () use ($order, $userId, $reason) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($locked->stock_consumed_legacy) {
                throw ValidationException::withMessages([
                    'status' => 'أمر قديم بلا خطة مخزون موثوقة. الإرجاع التلقائي ممنوع. سجّل تسوية يدوية بسبب.',
                ]);
            }
            $lines = WorkOrderStockLine::where('work_order_id', $order->id)
                ->whereNull('returned_at')
                ->lockForUpdate()
                ->get();

            foreach ($lines as $line) {
                $this->giveBack($line, (int) $line->quantity, $userId, $reason, $order->id);
                $line->returned_at = now();
                $line->save();
            }
        });
    }

    /**
     * Before production starts, replace the consumed lines with $newPlan.
     * Extra quantity is issued. A smaller quantity is returned.
     *
     * @param  array<int, array<string, mixed>>  $newPlan
     */
    public function applyDifference(WorkOrder $order, array $newPlan, ?int $userId): void
    {
        \App\Support\WorkOrderStockOverride::run(fn () => $this->applyStockDifference($order, $newPlan, $userId));
    }

    private function applyStockDifference(WorkOrder $order, array $newPlan, ?int $userId): void
    {
        DB::transaction(function () use ($order, $newPlan, $userId) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($locked->stock_consumed_legacy) {
                throw ValidationException::withMessages([
                    'inventory_deductions' => 'لا يمكن تعديل خامات أمر قديم بلا خطة مخزون موثوقة. استخدم تسوية يدوية بسبب.',
                ]);
            }
            if ($locked->stock_consumed_at === null) {
                $locked->inventory_deduction = $newPlan;
                $locked->save();

                return;
            }

            $existing = WorkOrderStockLine::where('work_order_id', $locked->id)
                ->whereNull('returned_at')
                ->lockForUpdate()
                ->get();

            $wanted = [];
            $wantedMeta = [];
            foreach ($newPlan as $line) {
                $resolved = $this->resolveStockId($line);
                $key = $resolved['stock_type'].':'.$resolved['stock_id'];
                $wanted[$key] = ($wanted[$key] ?? 0) + (int) $resolved['quantity'];
                $wantedMeta[$key] = $resolved;
            }

            $seen = [];
            foreach ($existing as $line) {
                $key = $line->stock_type.':'.$line->stock_id;
                $seen[$key] = true;
                $next = (int) ($wanted[$key] ?? 0);
                $current = (int) $line->quantity;
                if ($next === $current) {
                    continue;
                }
                if ($next < $current) {
                    $this->giveBack($line, $current - $next, $userId, 'تعديل كمية أمر الشغل '.($locked->invoice_number ?? $locked->id), $locked->id);
                } else {
                    $this->takeMore($line, $next - $current, $userId, 'تعديل كمية أمر الشغل '.($locked->invoice_number ?? $locked->id), $locked->id);
                }
                if ($next === 0) {
                    $line->returned_at = now();
                }
                $line->quantity = $next;
                $line->save();
            }

            foreach ($wanted as $key => $qty) {
                if (isset($seen[$key]) || $qty <= 0) {
                    continue;
                }
                $meta = $wantedMeta[$key];
                if ($meta['stock_type'] === MaterialStockService::TYPE) {
                    app(MaterialStockService::class)->change(
                        (int) $meta['stock_id'],
                        -$qty,
                        'OUT',
                        $userId,
                        'تعديل كمية أمر الشغل '.($locked->invoice_number ?? $locked->id),
                        $locked->id
                    );
                } elseif ($meta['stock_type'] === StockService::CLIENT) {
                    $item = ClientInventory::findOrFail($meta['stock_id']);
                    $this->stock->issueClient($item, $qty, $userId, 'تعديل كمية أمر الشغل '.($locked->invoice_number ?? $locked->id), $locked->id);
                } else {
                    $this->stock->issueCompany(
                        $meta['farkh_type'],
                        $meta['product_size_id'],
                        $qty,
                        $userId,
                        'تعديل كمية أمر الشغل '.($locked->invoice_number ?? $locked->id),
                        $locked->id,
                        $meta['store_type'],
                        $meta['client_id']
                    );
                }
                $this->writeLine($locked->id, $meta['stock_type'], $meta['stock_id'], $qty);
            }

            $locked->inventory_deduction = $newPlan;
            $locked->save();
        });
    }

    /**
     * @param  array<int, array<string, mixed>>  $wasteLines
     */
    public function waste(WorkOrder $order, array $wasteLines, ?int $userId): void
    {
        if ($wasteLines === []) {
            return;
        }
        \App\Support\WorkOrderStockOverride::run(fn () => $this->recordWaste($order, $wasteLines, $userId));
    }

    private function recordWaste(WorkOrder $order, array $wasteLines, ?int $userId): void
    {

        DB::transaction(function () use ($order, $wasteLines, $userId) {
            foreach ($wasteLines as $row) {
                if (! is_array($row)) {
                    continue;
                }
                $qty = (int) ($row['quantity'] ?? 0);
                if ($qty <= 0) {
                    continue;
                }
                $reason = trim((string) ($row['reason'] ?? 'هالك أمر شغل '.($order->invoice_number ?? $order->id)));
                if ($reason === '') {
                    $reason = 'هالك أمر شغل '.($order->invoice_number ?? $order->id);
                }
                if (($row['stock_type'] ?? '') === MaterialStockService::TYPE) {
                    $clientId = (int) ($row['client_id'] ?? 0);
                    if ($clientId !== 0 && $clientId !== (int) $order->client_id) {
                        throw ValidationException::withMessages([
                            'waste' => 'خامة المخزون لا تخص هذا العميل.',
                        ]);
                    }
                    app(MaterialStockService::class)->issue($row, $qty, $userId, $reason, $order->id, 'WASTE');
                    continue;
                }
                if (($row['stock_type'] ?? '') === StockService::CLIENT || ! empty($row['client_inventory_id'])) {
                    $item = ClientInventory::find((int) ($row['client_inventory_id'] ?? $row['stock_id'] ?? 0));
                    if (! $item || (int) $item->client_id !== (int) $order->client_id) {
                        throw ValidationException::withMessages([
                            'waste' => 'خامة الهالك لا تخص هذا العميل.',
                        ]);
                    }
                    $this->stock->issueClient($item, $qty, $userId, $reason, $order->id, 'WASTE');
                    continue;
                }
                $this->stock->issueCompany(
                    (string) ($row['farkh_type'] ?? ''),
                    (int) ($row['product_size_id'] ?? 0),
                    $qty,
                    $userId,
                    $reason,
                    $order->id,
                    'company',
                    0,
                    'WASTE'
                );
            }
        });
    }

    public function productionStarted(WorkOrder $order): bool
    {
        return in_array($order->status, ['in_production', 'completed'], true)
            || in_array((string) $order->execution_status, ['in_progress', 'completed'], true)
            || $order->execution_started_at !== null;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<int, array<string, mixed>>
     */
    private function rawDeductionRows(array $payload): array
    {
        if (! empty($payload['inventory_deductions']) && is_array($payload['inventory_deductions'])) {
            return array_values(array_filter($payload['inventory_deductions'], 'is_array'));
        }
        $single = $payload['inventory_deduction'] ?? null;
        if (is_array($single) && $single !== [] && ! array_is_list($single)) {
            return [$single];
        }
        if (is_array($single) && array_is_list($single)) {
            return array_values(array_filter($single, 'is_array'));
        }

        return [];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function storedPlan(WorkOrder $order): array
    {
        $raw = $order->inventory_deduction;
        if (! is_array($raw) || $raw === []) {
            return [];
        }
        if (array_is_list($raw)) {
            return $raw;
        }

        return [[
            'stock_type' => StockService::COMPANY,
            'farkh_type' => (string) ($raw['farkh_type'] ?? ''),
            'product_size_id' => (int) ($raw['product_size_id'] ?? 0),
            'quantity' => (int) ($raw['sheet_quantity'] ?? $raw['quantity'] ?? 0),
            'store_type' => ! empty($raw['deduct_from_client']) ? 'client' : 'company',
            'client_id' => ! empty($raw['deduct_from_client']) ? (int) $order->client_id : 0,
        ]];
    }

    /**
     * @return array<string, mixed>
     */
    private function clientPlanLine(int $itemId, int $quantity, string $unit, int $clientId): array
    {
        $item = ClientInventory::find($itemId);
        if (! $item || (int) $item->client_id !== $clientId) {
            throw ValidationException::withMessages([
                'client_inventory_id' => 'خامة المخزون لا تخص هذا العميل.',
            ]);
        }
        $expected = mb_strtolower(trim((string) $item->unit));
        $given = mb_strtolower(trim($unit));
        if ($expected === '' || $given === '' || $expected !== $given) {
            throw ValidationException::withMessages([
                'client_inventory_unit' => 'وحدة الخامة لا تطابق مخزون العميل ('.$item->unit.').',
            ]);
        }

        return [
            'stock_type' => StockService::CLIENT,
            'stock_id' => $item->id,
            'quantity' => $quantity,
            'unit' => $item->unit,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    private function mergePlan(array $lines): array
    {
        $merged = [];
        foreach ($lines as $line) {
            $key = $line['stock_type'] === StockService::CLIENT
                ? StockService::CLIENT.':'.$line['stock_id']
                : StockService::COMPANY.':'.$line['store_type'].':'.$line['client_id'].':'.$line['farkh_type'].':'.$line['product_size_id'];
            if (! isset($merged[$key])) {
                $merged[$key] = $line;
                continue;
            }
            $merged[$key]['quantity'] += (int) $line['quantity'];
        }

        return array_values($merged);
    }

    private function writeLine(int $workOrderId, string $stockType, int $stockId, int $quantity): void
    {
        $existing = WorkOrderStockLine::where('work_order_id', $workOrderId)
            ->where('stock_type', $stockType)
            ->where('stock_id', $stockId)
            ->whereNull('returned_at')
            ->first();
        if ($existing) {
            $existing->quantity = (int) $existing->quantity + $quantity;
            $existing->save();

            return;
        }

        WorkOrderStockLine::create([
            'work_order_id' => $workOrderId,
            'stock_type' => $stockType,
            'stock_id' => $stockId,
            'quantity' => $quantity,
        ]);
    }

    private function giveBack(WorkOrderStockLine $line, int $quantity, ?int $userId, string $reason, int $workOrderId): void
    {
        if ($quantity <= 0) {
            return;
        }
        $line = $this->redirectStoredLine($line);
        if ($line->stock_type === MaterialStockService::TYPE) {
            app(MaterialStockService::class)->change((int) $line->stock_id, $quantity, 'RETURN', $userId, $reason, $workOrderId);

            return;
        }
        if ($line->stock_type === StockService::CLIENT) {
            $this->stock->returnClient($line->stock_id, $quantity, $userId, $reason, $workOrderId);

            return;
        }
        $this->stock->returnCompany($line->stock_id, $quantity, $userId, $reason, $workOrderId);
    }

    private function redirectStoredLine(WorkOrderStockLine $line): WorkOrderStockLine
    {
        if ($line->stock_type !== MaterialStockService::TYPE && Schema::hasTable('material_stock_legacy_links')) {
            $target = DB::table('material_stock_legacy_links')
                ->where('legacy_type', $line->stock_type)
                ->where('legacy_id', $line->stock_id)
                ->value('material_stock_id');
            if ($target) {
                $line->stock_type = MaterialStockService::TYPE;
                $line->stock_id = (int) $target;
                $line->save();
            }
        }

        return $line;
    }

    private function takeMore(WorkOrderStockLine $line, int $quantity, ?int $userId, string $reason, int $workOrderId): void
    {
        $line = $this->redirectStoredLine($line);
        if ($line->stock_type === MaterialStockService::TYPE) {
            app(MaterialStockService::class)->change((int) $line->stock_id, -$quantity, 'OUT', $userId, $reason, $workOrderId);

            return;
        }
        if ($line->stock_type === StockService::CLIENT) {
            $item = ClientInventory::findOrFail($line->stock_id);
            $this->stock->issueClient($item, $quantity, $userId, $reason, $workOrderId);

            return;
        }
        $row = \App\Models\StoreContent::findOrFail($line->stock_id);
        $this->stock->issueCompany(
            $row->farkh_type,
            (int) $row->product_size_id,
            $quantity,
            $userId,
            $reason,
            $workOrderId,
            $row->store_type,
            (int) $row->client_id
        );
    }

    /**
     * @param  array<string, mixed>  $line
     * @return array<string, mixed>
     */
    private function redirectLegacyLine(array $line): array
    {
        $type = (string) ($line['stock_type'] ?? StockService::COMPANY);
        if ($type === MaterialStockService::TYPE || ! Schema::hasTable('material_stock_legacy_links')) {
            return $line;
        }

        if ($type === StockService::CLIENT) {
            $legacyId = (int) ($line['stock_id'] ?? 0);
        } else {
            $legacyId = (int) (StoreContent::where('farkh_type', $line['farkh_type'] ?? '')
                ->where('product_size_id', (int) ($line['product_size_id'] ?? 0))
                ->where('store_type', $line['store_type'] ?? 'company')
                ->where('client_id', (int) ($line['client_id'] ?? 0))
                ->value('id') ?? 0);
        }
        if ($legacyId <= 0) {
            return $line;
        }

        $link = DB::table('material_stock_legacy_links')
            ->where('legacy_type', $type)
            ->where('legacy_id', $legacyId)
            ->first();
        if (! $link || ! $link->material_stock_id) {
            return $line;
        }
        $stock = MaterialStock::find($link->material_stock_id);
        if (! $stock) {
            return $line;
        }

        return [
            'stock_type' => MaterialStockService::TYPE,
            'product_material_id' => (int) $stock->product_material_id,
            'product_size_id' => (int) $stock->product_size_id,
            'quantity' => (int) $line['quantity'],
            'store_type' => $stock->client_id > 0 ? 'client' : 'company',
            'client_id' => (int) $stock->client_id,
            'label' => $stock->label,
        ];
    }

    private function resolveStockId(array $line): array
    {
        $line = $this->redirectLegacyLine($line);
        if (($line['stock_type'] ?? '') === MaterialStockService::TYPE) {
            $row = MaterialStock::where([
                'product_material_id' => (int) $line['product_material_id'],
                'product_size_id' => (int) ($line['product_size_id'] ?? 0),
                'client_id' => (int) ($line['client_id'] ?? 0),
            ])->first();
            if (! $row && \App\Support\WorkOrderStockOverride::canProceed()) {
                $row = app(MaterialStockService::class)->lockOrCreate(
                    (int) $line['product_material_id'],
                    (int) ($line['product_size_id'] ?? 0),
                    (int) ($line['client_id'] ?? 0)
                );
            }
            if (! $row) {
                throw new InsufficientStockException(
                    app(MaterialStockService::class)->label((int) $line['product_material_id'], (int) ($line['product_size_id'] ?? 0)),
                    0,
                    (int) $line['quantity']
                );
            }

            return ['stock_type' => MaterialStockService::TYPE, 'stock_id' => (int) $row->id, 'quantity' => (int) $line['quantity']];
        }
        if (($line['stock_type'] ?? '') === StockService::CLIENT) {
            return [
                'stock_type' => StockService::CLIENT,
                'stock_id' => (int) $line['stock_id'],
                'quantity' => (int) $line['quantity'],
            ];
        }

        $row = \App\Models\StoreContent::where('farkh_type', $line['farkh_type'])
            ->where('product_size_id', (int) $line['product_size_id'])
            ->where('store_type', $line['store_type'] ?? 'company')
            ->where('client_id', (int) ($line['client_id'] ?? 0))
            ->first();
        if (! $row && \App\Support\WorkOrderStockOverride::canProceed()) {
            $row = StoreContent::create([
                'farkh_type' => (string) ($line['farkh_type'] ?? ''),
                'product_size_id' => (int) ($line['product_size_id'] ?? 0),
                'store_type' => $line['store_type'] ?? 'company',
                'client_id' => (int) ($line['client_id'] ?? 0),
                'quantity' => 0,
            ]);
        }
        if (! $row) {
            throw new InsufficientStockException(
                (string) ($line['farkh_type'] ?? 'خامة'),
                0,
                (int) $line['quantity']
            );
        }

        return [
            'stock_type' => StockService::COMPANY,
            'stock_id' => $row->id,
            'quantity' => (int) $line['quantity'],
            'farkh_type' => $row->farkh_type,
            'product_size_id' => (int) $row->product_size_id,
            'store_type' => $row->store_type,
            'client_id' => (int) $row->client_id,
        ];
    }
}
