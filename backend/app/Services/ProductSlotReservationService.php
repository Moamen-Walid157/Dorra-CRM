<?php

namespace App\Services;

use App\Models\Machine;
use App\Models\MachineInventorySlot;
use App\Models\MainInventorySlot;
use App\Models\PrinterGroup;
use App\Models\Product;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProductSlotReservationService
{
    /** Step key → product part array-key mapping */
    private const STEP_PART_KEY = [
        'طباعة'  => null,
        'سلوفان' => 'slovan',
        'تجليد'  => 'binding',
        'ريجة'   => 'rig',
        'غلاف'   => 'cover',
        'تغليف'  => null,
    ];

    /**
     * Create work order items from ready products and optionally reserve machine + main slots.
     * Idempotent: skips if product_slot_reservations already set.
     *
     * @param  array<int, array{product_id?: int, productId?: int, quantity?: int, sheet_count?: int|null}|int>  $productLines
     */
    public function reserveForWorkOrder(WorkOrder $workOrder, array $productLines, bool $deferPhysicalSlots = false): array
    {
        if ($workOrder->product_slot_reservations) {
            return $workOrder->product_slot_reservations;
        }

        $normalizedLines = $this->normalizeProductLines($productLines);

        $reservationMap = [];

        DB::transaction(function () use ($workOrder, $normalizedLines, &$reservationMap, $deferPhysicalSlots) {

            if (! $deferPhysicalSlots) {
                $mainSlot = MainInventorySlot::whereNull('work_order_id')
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->first();

                if ($mainSlot) {
                    $mainSlot->work_order_id = $workOrder->id;
                    $mainSlot->is_reserved = true;
                    $mainSlot->reserved_at = now();
                    $mainSlot->save();
                    $reservationMap['main_slot'] = [
                        'slot_id' => $mainSlot->id,
                        'slot_label' => $mainSlot->slot_label,
                    ];
                } else {
                    $reservationMap['main_slot'] = null;
                    Log::warning("WorkOrder {$workOrder->id}: no free main_inventory_slot available");
                }
            } else {
                $reservationMap['main_slot'] = null;
            }

            $productItems = [];
            $sortOrder = 0;

            foreach ($normalizedLines as $line) {
                $productId = $line['product_id'];
                $lineQty = $line['quantity'];
                $sheetCount = $line['sheet_count'] ?? null;
                if ($sheetCount !== null && $sheetCount <= 0) {
                    $sheetCount = null;
                }

                $product = Product::find($productId);
                if (! $product) {
                    continue;
                }

                $stepsOrder = $product->production_steps_order ?? ['طباعة'];
                $parts = is_array($product->parts) ? $product->parts : [];

                $productReservations = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'quantity' => $lineQty,
                    'steps' => [],
                ];

                foreach ($stepsOrder as $slotRaw) {
                    $keysInSlot = $this->expandProductionOrderSlot($slotRaw);
                    if ($keysInSlot === []) {
                        continue;
                    }

                    $currentSlotOrder = $sortOrder;

                    foreach ($keysInSlot as $stepKey) {
                        $stepKey = (string) $stepKey;
                        $machineId = $this->resolveMachineId($stepKey, $parts, $product);
                        $printerGroupId = $this->resolvePrinterGroupIdForStep($stepKey, $product, $parts, $machineId);

                        $printSheet = $stepKey === 'طباعة' ? $sheetCount : null;
                        $processStep = $this->buildProcessStep($stepKey, $parts, $product, $printSheet);

                        $item = WorkOrderItem::create([
                            'work_order_id' => $workOrder->id,
                            'machine_id' => $machineId,
                            'item_name' => $product->name.' — '.$this->stepLabel($stepKey),
                            'quantity' => $lineQty,
                            'process_steps' => [$processStep],
                            'item_status' => 'pending',
                            'machine_slot_id' => null,
                            'machine_slot_label' => null,
                            'sort_order' => $currentSlotOrder,
                            'printer_group_id' => $printerGroupId,
                        ]);

                        $slot = null;
                        if ($machineId && ! $deferPhysicalSlots) {
                            $slot = MachineInventorySlot::where('machine_id', $machineId)
                                ->whereNull('work_order_id')
                                ->orderBy('id')
                                ->lockForUpdate()
                                ->first();

                            if ($slot) {
                                $slot->work_order_id = $workOrder->id;
                                $slot->work_order_item_id = $item->id;
                                $slot->is_reserved = true;
                                $slot->reserved_at = now();
                                $slot->save();

                                $item->machine_slot_id = $slot->id;
                                $item->machine_slot_label = $slot->slot_label;
                                $item->save();
                            } else {
                                Log::warning("WorkOrder {$workOrder->id}: no free slot for machine {$machineId} step {$stepKey}");
                            }
                        }

                        $productReservations['steps'][] = [
                            'step_key' => $stepKey,
                            'step_label' => $this->stepLabel($stepKey),
                            'machine_id' => $machineId,
                            'slot_id' => $slot?->id,
                            'slot_label' => $slot?->slot_label,
                            'item_id' => $item->id,
                        ];
                    }

                    $sortOrder++;
                }

                $productItems[] = $productReservations;
            }

            $reservationMap['products'] = $productItems;

            $workOrder->product_slot_reservations = $reservationMap;
            $workOrder->ready_product_ids = $normalizedLines;
            $workOrder->save();
        });

        return $reservationMap;
    }

    public function syncReservationMapFromItems(WorkOrder $workOrder): void
    {
        $map = $workOrder->product_slot_reservations;
        if (! is_array($map) || empty($map['products'])) {
            return;
        }

        $main = MainInventorySlot::where('work_order_id', $workOrder->id)->first();
        if ($main) {
            $map['main_slot'] = [
                'slot_id' => $main->id,
                'slot_label' => $main->slot_label,
            ];
        }

        $products = $map['products'];
        foreach ($products as $pi => $productRes) {
            $steps = $productRes['steps'] ?? [];
            foreach ($steps as $si => $step) {
                $itemId = $step['item_id'] ?? null;
                if (! $itemId) {
                    continue;
                }
                $item = WorkOrderItem::find($itemId);
                if (! $item) {
                    continue;
                }
                $products[$pi]['steps'][$si]['slot_id'] = $item->machine_slot_id;
                $products[$pi]['steps'][$si]['slot_label'] = $item->machine_slot_label;
                $products[$pi]['steps'][$si]['machine_id'] = $item->machine_id;
            }
        }
        $map['products'] = $products;

        $workOrder->product_slot_reservations = $map;
        $workOrder->save();
    }

    /**
     * One production order slot: a step key string, or an array of keys (parallel).
     *
     * @return array<int, string>
     */
    private function expandProductionOrderSlot(mixed $slot): array
    {
        if (is_string($slot) && $slot !== '') {
            return [$slot];
        }
        if (is_array($slot)) {
            $out = [];
            foreach ($slot as $k) {
                if (is_string($k) && $k !== '') {
                    $out[] = $k;
                }
            }

            return $out;
        }

        return [];
    }

    /**
     * @param  array<int, mixed>  $productLines
     * @return array<int, array{product_id: int, quantity: int, sheet_count: int|null}>
     */
    private function normalizeProductLines(array $productLines): array
    {
        $out = [];
        foreach ($productLines as $row) {
            if (is_int($row) || (is_string($row) && ctype_digit($row))) {
                $out[] = ['product_id' => (int) $row, 'quantity' => 1, 'sheet_count' => null];

                continue;
            }
            if (! is_array($row)) {
                continue;
            }
            $pid = (int) ($row['product_id'] ?? $row['productId'] ?? 0);
            $qty = (int) ($row['quantity'] ?? 1);
            if ($pid <= 0) {
                continue;
            }
            $sc = $row['sheet_count'] ?? null;
            $sheetCount = null;
            if ($sc !== null && $sc !== '') {
                $n = (int) $sc;
                $sheetCount = $n > 0 ? $n : null;
            }
            $out[] = ['product_id' => $pid, 'quantity' => max(1, $qty), 'sheet_count' => $sheetCount];
        }

        return $out;
    }

    /**
     * @param  array<int, mixed>  $parts
     * @return array<string, mixed>
     */
    private function buildProcessStep(string $stepKey, array $parts, Product $product, ?int $sheetCount = null): array
    {
        $step = [
            'id' => $stepKey,
            'title' => $this->stepLabel($stepKey),
            'status' => 'pending',
        ];

        $printTypesAcc = [];

        foreach ($parts as $part) {
            if (! is_array($part)) {
                continue;
            }

            if ($stepKey === 'طباعة') {
                $m = $this->nonEmptyString($part['material_name'] ?? $part['material'] ?? null);
                if ($m !== null) {
                    $step['material'] = $m;
                }
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
                $col = $this->nonEmptyString($part['print_colors'] ?? $part['printColors'] ?? null);
                if ($col !== null) {
                    $step['colors'] = $col;
                }
                $faces = $this->nonEmptyString($part['print_faces'] ?? $part['printFaces'] ?? null);
                if ($faces !== null) {
                    $step['faces'] = $faces;
                }
                $pt = $part['print_types'] ?? [];
                if (is_array($pt)) {
                    foreach ($pt as $t) {
                        if (is_string($t) && trim($t) !== '') {
                            $printTypesAcc[trim($t)] = true;
                        }
                    }
                }
                $pgn = $this->nonEmptyString($part['printer_group_name'] ?? $part['printer_group'] ?? null);
                if ($pgn !== null) {
                    $step['printer_group'] = $pgn;
                }
            } elseif ($stepKey === 'سلوفان' && isset($part['slovan']) && is_array($part['slovan'])) {
                $slovan = $part['slovan'];
                $v = $this->nonEmptyString($slovan['value'] ?? $slovan['label'] ?? null);
                if ($v !== null) {
                    $step['type'] = $v;
                }
                $sf = $this->nonEmptyString($part['slovan_faces'] ?? $part['slovanFaces'] ?? null);
                if ($sf !== null) {
                    $step['faces'] = $sf;
                }
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
                $m = $this->nonEmptyString($part['material_name'] ?? $part['material'] ?? null);
                if ($m !== null) {
                    $step['material'] = $m;
                }
            } elseif ($stepKey === 'ريجة' && isset($part['rig']) && is_array($part['rig'])) {
                $rig = $part['rig'];
                $v = $this->nonEmptyString($rig['value'] ?? $rig['label'] ?? null);
                if ($v !== null) {
                    $step['type'] = $v;
                }
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
            } elseif ($stepKey === 'تجليد' && isset($part['binding']) && is_array($part['binding'])) {
                $binding = $part['binding'];
                $v = $this->nonEmptyString($binding['value'] ?? $binding['label'] ?? null);
                if ($v !== null) {
                    $step['type'] = $v;
                }
                $bindColors = $this->nonEmptyString($binding['colors'] ?? null);
                if ($bindColors !== null) {
                    $step['colors'] = $bindColors;
                }
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
            } elseif ($stepKey === 'غلاف' && isset($part['cover']) && is_array($part['cover'])) {
                $cover = $part['cover'];
                $v = $this->nonEmptyString($cover['value'] ?? $cover['label'] ?? null);
                if ($v !== null) {
                    $step['type'] = $v;
                }
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
                $m = $this->nonEmptyString($part['material_name'] ?? $part['material'] ?? null);
                if ($m !== null) {
                    $step['material'] = $m;
                }
            } elseif ($stepKey === 'تغليف') {
                $sz = $this->nonEmptyString($part['size_name'] ?? $part['size'] ?? null);
                if ($sz !== null) {
                    $step['size'] = $sz;
                }
                if (isset($part['quantity']) && is_numeric($part['quantity'])) {
                    $step['quantity'] = (float) $part['quantity'];
                }
            }
        }

        if ($stepKey === 'طباعة') {
            $pg = $this->nonEmptyString($product->printer_group ?? null);
            if ($pg !== null && ! isset($step['printer_group'])) {
                $step['printer_group'] = $pg;
            }
            if ($printTypesAcc !== []) {
                $step['print_types'] = array_keys($printTypesAcc);
            }
            if ($sheetCount !== null && $sheetCount > 0) {
                $step['sheet_count'] = $sheetCount;
            }
        }

        return $this->pruneStepPayload($step);
    }

    /**
     * @param  array<string, mixed>  $step
     * @return array<string, mixed>
     */
    private function pruneStepPayload(array $step): array
    {
        $out = [];
        foreach ($step as $k => $v) {
            if ($v === null) {
                continue;
            }
            if ($v === '') {
                continue;
            }
            if (is_array($v) && $v === []) {
                continue;
            }
            $out[$k] = $v;
        }

        return $out;
    }

    private function nonEmptyString(mixed $v): ?string
    {
        if ($v === null) {
            return null;
        }
        $s = trim((string) $v);

        return $s === '' ? null : $s;
    }

    private function resolvePrinterGroupIdForStep(string $stepKey, Product $product, array $parts, ?int $machineId): ?int
    {
        if ($machineId !== null && $machineId > 0) {
            $m = Machine::query()->find($machineId);
            if ($m && $m->printer_group_id) {
                return (int) $m->printer_group_id;
            }
        }

        if ($stepKey === 'طباعة') {
            $name = trim((string) ($product->printer_group ?? ''));
            if ($name === '' && $parts !== []) {
                $name = trim((string) (collect($parts)->pluck('printer_group')->filter()->first()
                    ?? collect($parts)->pluck('printer_group_name')->filter()->first()));
            }
            if ($name !== '') {
                $id = PrinterGroup::query()->where('name', $name)->value('id');

                return $id ? (int) $id : null;
            }
        }

        return null;
    }

    private function resolveMachineId(string $stepKey, array $parts, Product $product): ?int
    {
        $partKey = self::STEP_PART_KEY[$stepKey] ?? null;

        if ($stepKey === 'طباعة') {
            $printerGroupName = $product->printer_group
                ?? collect($parts)->pluck('printer_group_name')->filter()->first();
            if (! $printerGroupName) {
                return null;
            }
            $machine = Machine::whereHas('printerGroup', fn ($q) => $q->where('name', $printerGroupName))
                ->orWhere('name', 'like', '%'.$printerGroupName.'%')
                ->first();

            return $machine?->id;
        }

        if ($partKey) {
            foreach ($parts as $part) {
                $step = $part[$partKey] ?? null;
                if (is_array($step) && ! empty($step['machine_id'])) {
                    return (int) $step['machine_id'];
                }
            }
        }

        return null;
    }

    private function stepLabel(string $key): string
    {
        return match ($key) {
            'طباعة'  => 'الطباعة',
            'سلوفان' => 'السلوفان',
            'تجليد'  => 'التجليد',
            'ريجة'   => 'الريجة',
            'غلاف'   => 'الغلاف',
            'تغليف'  => 'التغليف',
            default  => $key,
        };
    }
}
