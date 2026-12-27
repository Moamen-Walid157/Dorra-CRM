<?php
namespace App\Services;

use App\Models\Machine;
use App\Models\MachineInventorySlot;
use App\Models\MainInventorySlot;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class WorkOrderInventoryService
{
    /**
     * جزء التجميع (أو التغليف ضمن مسار التجميع) — لا يبدأ حتى تكتمل كل الأجزاء الأساسية.
     */
    public static function isAssemblyPartItem(WorkOrderItem $item): bool
    {
        $name = trim((string) ($item->item_name ?? ''));
        if ($name === '') {
            return false;
        }
        foreach ([' — ', ' – ', ' - '] as $sep) {
            $p = mb_strpos($name, $sep);
            if ($p !== false) {
                $sub = trim(mb_substr($name, $p + mb_strlen($sep)));
                // «تجميع» و«التجميع» — نمط \b لا يعمل موثوقاً مع العربية فيعطي إيجابيات خاطئة.
                if ($sub !== '' && mb_strpos($sub, 'تجميع', 0, 'UTF-8') !== false) {
                    return true;
                }
            }
        }

        return mb_strpos($name, 'تجميع', 0, 'UTF-8') !== false;
    }

    /**
     * بند مرحلة «رقابة الجودة» — يُكمَل تلقائياً عند تأكيد التسليم من مخزن التسليم النهائي.
     */
    public static function isQualityControlPartItem(WorkOrderItem $item): bool
    {
        $name = trim((string) ($item->item_name ?? ''));
        if ($name === '') {
            return false;
        }

        return mb_stripos($name, 'رقابة الجودة', 0, 'UTF-8') !== false;
    }

    /**
     * مفتاح المسار داخل أمر الشغل: فرع «غلاف داخل» vs «غلاف خارجي» vs خط إنتاج واحد (منتج — خطوات متتالية).
     * يمنع قفلاً خاطئاً: ألا ينتظر جزء 1 الخطوة 2 اكتمال جزء 2 على نفس موجات sort_order.
     */
    public static function itemProductionLaneKey(WorkOrderItem $item): string
    {
        $name = trim((string) ($item->item_name ?? ''));
        if ($name === '') {
            return '_';
        }

        foreach ([' — ', ' – ', ' - '] as $sep) {
            if (mb_strpos($name, $sep) === false) {
                continue;
            }
            $parts = array_values(array_map('trim', explode($sep, $name)));
            if (count($parts) >= 3) {
                // Include product prefix so lanes of different products are fully independent.
                // «كتاب — طباعة غلاف داخل — الطباعة» → «كتاب::طباعة غلاف داخل»
                $product = mb_strtolower($parts[0], 'UTF-8');
                $lane    = mb_strtolower($parts[1], 'UTF-8');
                return $product . '::' . $lane;
            }
            if (count($parts) === 2) {
                return '__pipeline__:'.mb_strtolower(trim($parts[0]));
            }
        }

        return '_'.mb_strtolower($name);
    }

    /**
     * اسم المنتج (البادئة قبل أول «—») من اسم بند الإنتاج.
     * «كتاب — طباعة غلاف داخل — الطباعة» → «كتاب»
     */
    public static function itemProductionProductPrefix(WorkOrderItem $item): ?string
    {
        $name = trim((string) ($item->item_name ?? ''));
        foreach ([' — ', ' – ', ' - '] as $sep) {
            $i = mb_strpos($name, $sep, 0, 'UTF-8');
            if ($i !== false) {
                return mb_strtolower(trim(mb_substr($name, 0, $i, 'UTF-8')), 'UTF-8');
            }
        }
        return null;
    }

    /**
     * تسجيل كل خطوات process_steps كمكتملة + حالة البند (مسح PD أو إكمال تلقائي عند التسليم).
     */
    public function markWorkOrderItemFullyCompleted(WorkOrderItem $item): void
    {
        $steps = $item->process_steps ?? [];
        if (is_array($steps) && $steps !== []) {
            $now = now()->toISOString();
            $by = auth()->user()->name ?? null;
            foreach ($steps as $i => $step) {
                if (! is_array($step)) {
                    continue;
                }
                $steps[$i]['status'] = 'completed';
                if (empty($steps[$i]['completed_at'])) {
                    $steps[$i]['completed_at'] = $now;
                }
                if ($by && empty($steps[$i]['completed_by'])) {
                    $steps[$i]['completed_by'] = $by;
                }
            }
            $item->process_steps = $steps;
        }

        $item->item_status = 'completed';
        if (Schema::hasColumn('work_order_items', 'completed_at') && $item->completed_at === null) {
            $item->completed_at = now();
        }
        $item->save();
    }

    /**
     * عند تأكيد تسليم أمر الشغل: إكمال بنود رقابة الجودة دون مسح إضافي على الماكينة.
     */
    public function completeQualityControlItemsForWorkOrder(int $workOrderId): void
    {
        $items = WorkOrderItem::where('work_order_id', $workOrderId)->get();
        foreach ($items as $item) {
            if (! self::isQualityControlPartItem($item)) {
                continue;
            }
            if ($item->item_status === 'completed') {
                continue;
            }
            $this->markWorkOrderItemFullyCompleted($item);
        }
    }

    public static function allNonAssemblyItemsCompleted(int $workOrderId): bool
    {
        return self::allNonAssemblyItemsCompletedForProduct($workOrderId, null);
    }

    /**
     * يتحقق من اكتمال كل بنود الإنتاج الأساسية (غير التجميع وغير رقابة الجودة) لنفس المنتج.
     *
     * @param  string|null  $productPrefix  اسم المنتج (أول جزء من item_name)؛ null = تحقق شامل لكل الأمر
     */
    public static function allNonAssemblyItemsCompletedForProduct(int $workOrderId, ?string $productPrefix): bool
    {
        $items = WorkOrderItem::where('work_order_id', $workOrderId)->get();
        foreach ($items as $item) {
            if (Schema::hasColumn('work_order_items', 'is_collector') && (bool) ($item->is_collector ?? false)) {
                continue;
            }
            if (self::isAssemblyPartItem($item)) {
                continue;
            }
            if (self::isQualityControlPartItem($item)) {
                continue;
            }
            if ($productPrefix !== null) {
                $prefix = self::itemProductionProductPrefix($item);
                if ($prefix !== $productPrefix) {
                    continue;
                }
            }
            if ($item->item_status !== 'completed') {
                return false;
            }
        }

        return true;
    }

    /**
     * Called immediately when a work order is submitted.
     *
     * Each persisted {@see WorkOrderItem} is the production-stage / queue row for مراحل الانتاج:
     * machine assignment, process_steps, optional printer_group_id (ماكينة الطباعة / مجموعة الطابعات).
     *
     * $itemsData rows:
     *   machine_id         => int
     *   item_name          => string
     *   quantity           => int
     *   process_steps      => string[]  (auto-derived section titles from the frontend)
     *   sort_order         => int
     *   printer_group_id   => int|null (optional)
     *
     * @param  bool  $deferPhysicalSlots  If true, only create work order items; call {@see reservePhysicalSlotsForWorkOrder} when execution starts.
     * @throws ValidationException with Arabic message if no slot is available
     */
    public function reserveAll(WorkOrder $workOrder, array $itemsData, bool $deferPhysicalSlots = false): void
    {
        if ($deferPhysicalSlots) {
            $this->createWorkOrderItemsOnly($workOrder, $itemsData);

            return;
        }

        DB::transaction(function () use ($workOrder, $itemsData) {
            $this->createWorkOrderItemsOnly($workOrder, $itemsData);
            $this->reservePhysicalSlotsForWorkOrder($workOrder);
        });
    }

    /**
     * Persist work order items from the new-invoice payload without reserving machine / main slots.
     * Used when saving the invoice; slots are reserved on "بدأ التنفيذ".
     */
    private function createWorkOrderItemsOnly(WorkOrder $workOrder, array $itemsData): void
    {
        $trackedItems = array_values(array_filter(
            $itemsData,
            fn ($d) => ! empty($d['machine_id']) && (int) $d['machine_id'] > 0
        ));
        $groupOnlyItems = array_values(array_filter(
            $itemsData,
            fn ($d) => (empty($d['machine_id']) || (int) $d['machine_id'] === 0)
                    && ! empty($d['printer_group_id'])
        ));

        foreach ($trackedItems as $itemData) {
            WorkOrderItem::create(
                $this->buildItemData($workOrder->id, $itemData) + [
                    'machine_slot_id'    => null,
                    'machine_slot_label' => null,
                ]
            );
        }

        foreach ($groupOnlyItems as $itemData) {
            WorkOrderItem::create(
                $this->buildItemData($workOrder->id, $itemData) + [
                    'machine_slot_id'    => null,
                    'machine_slot_label' => null,
                ]
            );
        }
    }

    /**
     * Reserve one machine slot per machine used by the work order, plus one main inventory slot.
     * Called when the user clicks "بدأ التنفيذ".
     *
     * @throws ValidationException
     */
    public function reservePhysicalSlotsForWorkOrder(WorkOrder $workOrder): void
    {
        DB::transaction(function () use ($workOrder) {
            $workOrder->refresh();
            $this->assignMachinesForPrinterGroupItems($workOrder);

            $trackedItems = WorkOrderItem::where('work_order_id', $workOrder->id)
                ->whereNotNull('machine_id')
                ->whereNull('machine_slot_id')
                ->orderBy('sort_order')
                ->lockForUpdate()
                ->get();

            if ($trackedItems->isEmpty()) {
                return;
            }

            $lockedSlotIds = [];

            foreach ($trackedItems as $item) {
                $machineId = (int) $item->machine_id;

                // One work order occupies one machine pocket, even when the invoice
                // created both a section row and a file row for the same press.
                $slot = MachineInventorySlot::where('machine_id', $machineId)
                    ->where('work_order_id', $workOrder->id)
                    ->lockForUpdate()
                    ->first();

                if (! $slot) {
                    $slot = MachineInventorySlot::where('machine_id', $machineId)
                        ->where('is_reserved', false)
                        ->whereNull('work_order_id')
                        ->when(! empty($lockedSlotIds), fn ($q) => $q->whereNotIn('id', $lockedSlotIds))
                        ->lockForUpdate()
                        ->first();
                }

                if (! $slot) {
                    $machine = Machine::find($machineId);
                    $machineName = $machine ? $machine->name : "ID:{$machineId}";
                    if (! \App\Support\WorkOrderStockOverride::slotsAllowed()) {
                        throw new \App\Exceptions\InsufficientInventorySlotsException("لا توجد خانات متاحة في مخزن {$machineName}");
                    }
                    \Illuminate\Support\Facades\Log::warning("WorkOrder {$workOrder->id}: started without a machine slot after confirmation.", [
                        'machine_id' => $machineId,
                        'user_id' => auth()->id(),
                    ]);
                    continue;
                }

                $lockedSlotIds[] = $slot->id;

                $item->machine_slot_id = $slot->id;
                $item->machine_slot_label = $slot->slot_label;
                $item->save();

                if (! $slot->is_reserved || (int) $slot->work_order_id !== (int) $workOrder->id) {
                    $slot->update([
                        'is_reserved'        => true,
                        'work_order_id'      => $workOrder->id,
                        'work_order_item_id' => $item->id,
                        'work_order_number'  => $workOrder->invoice_number,
                        'reserved_at'        => now(),
                        'released_at'        => null,
                    ]);
                }
            }

            $mainExists = MainInventorySlot::where('work_order_id', $workOrder->id)->exists();
            if (! $mainExists) {
                $mainSlot = MainInventorySlot::where('is_reserved', false)
                    ->lockForUpdate()
                    ->first();

                if (! $mainSlot) {
                    if (! \App\Support\WorkOrderStockOverride::slotsAllowed()) {
                        throw new \App\Exceptions\InsufficientInventorySlotsException('لا توجد خانات متاحة في المخزن الرئيسي');
                    }
                    \Illuminate\Support\Facades\Log::warning("WorkOrder {$workOrder->id}: started without a main inventory slot after confirmation.", [
                        'user_id' => auth()->id(),
                    ]);
                } else {
                    $mainSlot->update([
                        'is_reserved'       => true,
                        'work_order_id'     => $workOrder->id,
                        'work_order_number' => $workOrder->invoice_number,
                        'reserved_at'       => now(),
                        'released_at'       => null,
                    ]);
                }
            }
        });
    }

    /**
     * يربط بنود «ماكينة الطباعة» (printer_group_id فقط) بماكينة HP/الطباعة قبل حجز الخانات وبعد التنفيذ.
     */
    public function assignMachinesForPrinterGroupItems(WorkOrder $workOrder): void
    {
        $items = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->whereNotNull('printer_group_id')
            ->where(function ($q) {
                $q->whereNull('machine_id')->orWhere('machine_id', 0);
            })
            ->get();

        foreach ($items as $item) {
            $pgId = (int) $item->printer_group_id;

            // Try to resolve via PrinterGroup record first.
            $m = PrinterGroupMachineResolver::resolveDefaultMachineForPrinterGroupId($pgId);

            // Fallback: printer_groups table is empty and the stored value is actually a machine_id
            // (happens when the frontend ماكينة الطباعة select falls back to the machines list).
            if ($m === null) {
                $m = Machine::where('id', $pgId)->where('is_active', true)->first();
            }

            if ($m) {
                $item->machine_id = $m->id;
                $item->saveQuietly();
            }
        }
    }

    /**
     * Build the shared work_order_item creation array from item data.
     */
    private function buildItemData(int $workOrderId, array $itemData): array
    {
        $machineId = !empty($itemData['machine_id']) && (int) $itemData['machine_id'] > 0
            ? (int) $itemData['machine_id']
            : null;

        $stepNames = [];
        foreach ((array) ($itemData['process_steps'] ?? []) as $step) {
            if (is_array($step)) {
                $stepName = trim((string) ($step['name'] ?? $step['title'] ?? ''));
            } else {
                $stepName = trim((string) $step);
            }
            if ($stepName !== '') {
                $stepNames[] = $stepName;
            }
        }
        $processSteps = [];
        foreach ($stepNames as $i => $stepName) {
            $processSteps[] = [
                'id'           => 'step_' . ($i + 1),
                'name'         => $stepName,
                'order'        => $i + 1,
                'status'       => $i === 0 ? 'available' : 'pending',
                'completed_at' => null,
                'completed_by' => null,
            ];
        }

        return [
            'work_order_id'    => $workOrderId,
            'machine_id'       => $machineId,
            'item_name'        => $itemData['item_name'],
            'quantity'         => (int) ($itemData['quantity'] ?? 1),
            'process_steps'    => $processSteps,
            'item_status'      => 'pending',
            'sort_order'       => (int) ($itemData['sort_order'] ?? 0),
            'printer_group_id' => !empty($itemData['printer_group_id'])
                ? (int) $itemData['printer_group_id']
                : null,
        ];
    }

    /**
     * Sections built from the product selector store machine_id in descriptionLines
     * (handled by generateItemsFromProductSections — not legacy printer-group rows).
     */
    public static function isProductSelectorSection(array $section): bool
    {
        foreach ($section['parts'] ?? [] as $part) {
            foreach ($part['descriptionLines'] ?? [] as $line) {
                if (($line['label'] ?? '') === 'machine_id') {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Legacy «مراحل الانتاج» row: one item per section that matches printer group by name
     * (ماكينة الطباعة / الطباعة). Returns true if a new row was created.
     *
     * @param  \Illuminate\Support\Collection<string, array<string, mixed>>  $groupMap
     */
    public function tryCreateLegacyPrinterItem(WorkOrder $workOrder, array $section, int $sortOrder, $groupMap): bool
    {
        if (self::isProductSelectorSection($section)) {
            return false;
        }

        $sectionTitle = $section['sectionTitle'] ?? '';
        $parts        = $section['parts'] ?? [];

        $printerGroupId = null;

        if ($sectionTitle === 'ماكينة الطباعة' && ! empty($parts[0]['label'])) {
            $name = trim(explode('—', $parts[0]['label'])[0]);
            $printerGroupId = $groupMap->get($name)['id'] ?? null;
        }

        if (
            $printerGroupId === null &&
            (str_contains($sectionTitle, 'الطباعة') && ! str_contains($sectionTitle, 'ماكينة'))
        ) {
            foreach ($parts[0]['descriptionLines'] ?? [] as $line) {
                if (($line['label'] ?? '') === 'ماكينة الطباعة' && ! empty($line['value'])) {
                    $name = trim(explode('—', $line['value'])[0]);
                    $printerGroupId = $groupMap->get($name)['id'] ?? null;
                    break;
                }
            }
        }

        if ($printerGroupId === null) {
            return false;
        }

        $alreadyExists = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('item_name', $sectionTitle)
            ->where('printer_group_id', $printerGroupId)
            ->exists();

        if ($alreadyExists) {
            return false;
        }

        $qty = array_sum(array_column($parts, 'quantity')) ?: 1;

        WorkOrderItem::create([
            'work_order_id'      => $workOrder->id,
            'machine_id'         => null,
            'item_name'          => $sectionTitle,
            'quantity'           => $qty,
            'process_steps'      => [[
                'id'           => 'step_1',
                'name'         => $sectionTitle,
                'order'        => 1,
                'status'       => 'available',
                'completed_at' => null,
                'completed_by' => null,
            ]],
            'item_status'        => 'pending',
            'machine_slot_id'    => null,
            'machine_slot_label' => null,
            'sort_order'         => $sortOrder,
            'printer_group_id'   => $printerGroupId,
        ]);

        return true;
    }

    /**
     * Create group-only tracking items for a work order from its stored sections.
     * Used to register existing work orders into مراحل الانتاج retroactively.
     */
    public function registerProductionItems(WorkOrder $workOrder, array $printerGroups): int
    {
        $sections = $workOrder->sections ?? [];
        if (empty($sections)) {
            return 0;
        }

        $groupMap = collect($printerGroups)->keyBy(fn ($g) => trim((string) ($g['name'] ?? '')));

        $created = 0;

        foreach ($sections as $idx => $section) {
            if (self::isProductSelectorSection($section)) {
                continue;
            }
            if ($this->tryCreateLegacyPrinterItem($workOrder, $section, (int) $idx, $groupMap)) {
                $created++;
            }
        }

        return $created;
    }

    /**
     * لكل بند متعدد الخطوات (في صف واحد): موجات متتابعة **داخل البند فقط** — لا تربط بين جزء وآخر.
     */
    public function reconcileMultiStepWavesForWorkOrder(int $workOrderId): void
    {
        $items = WorkOrderItem::where('work_order_id', $workOrderId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $multi = $items->filter(function (WorkOrderItem $i) {
            return count($i->process_steps ?? []) > 1 && ! self::isAssemblyPartItem($i);
        });

        foreach ($multi as $item) {
            $steps = $item->process_steps ?? [];
            $n = count($steps);
            if ($n <= 1) {
                continue;
            }

            $firstOpenWave = null;
            for ($w = 0; $w < $n; $w++) {
                if (($steps[$w]['status'] ?? '') !== 'completed') {
                    $firstOpenWave = $w;
                    break;
                }
            }

            if ($firstOpenWave === null) {
                continue;
            }

            for ($j = $firstOpenWave; $j < $n; $j++) {
                if (($steps[$j]['status'] ?? '') === 'completed') {
                    continue;
                }
                if ($j === $firstOpenWave) {
                    $internalOk = true;
                    for ($p = 0; $p < $firstOpenWave; $p++) {
                        if (($steps[$p]['status'] ?? '') !== 'completed') {
                            $internalOk = false;
                            break;
                        }
                    }
                    $steps[$j]['status'] = $internalOk ? 'available' : 'pending';
                } else {
                    $steps[$j]['status'] = 'pending';
                }
            }

            $allDone = collect($steps)->every(fn ($s) => ($s['status'] ?? '') === 'completed');
            $anyAvail = collect($steps)->contains(fn ($s) => ($s['status'] ?? '') === 'available');
            $anyDone = collect($steps)->contains(fn ($s) => ($s['status'] ?? '') === 'completed');
            $st = $allDone
                ? 'completed'
                : (($anyAvail || $anyDone) ? 'in_progress' : 'pending');

            $startedAt = $item->started_at;
            if ($st === 'in_progress' && $startedAt === null) {
                $startedAt = now();
            }

            $item->update([
                'process_steps' => $steps,
                'item_status' => $st,
                'started_at' => $startedAt,
            ]);
        }
    }

    /**
     * Advance one process step. Sequential — only an 'available' step can be completed.
     *
     * @throws ValidationException
     */
    public function completeItemStep(WorkOrderItem $item, string $stepId): WorkOrderItem
    {
        return DB::transaction(function () use ($item, $stepId) {
            $steps = $item->process_steps ?? [];

            $targetIndex = null;
            foreach ($steps as $i => $step) {
                if ($step['id'] === $stepId) {
                    $targetIndex = $i;
                    break;
                }
            }

            if ($targetIndex === null) {
                throw ValidationException::withMessages(['step' => 'الخطوة غير موجودة.']);
            }

            if ($steps[$targetIndex]['status'] !== 'available') {
                throw ValidationException::withMessages(['step' => 'لا يمكن إكمال هذه الخطوة الآن. أكمل الخطوة السابقة أولاً.']);
            }

            $steps[$targetIndex]['status']       = 'completed';
            $steps[$targetIndex]['completed_at'] = now()->toISOString();
            $steps[$targetIndex]['completed_by'] = auth()->user()->name ?? null;

            $allDone    = collect($steps)->every(fn ($s) => $s['status'] === 'completed');
            $itemStatus = $allDone ? 'completed' : 'in_progress';

            $item->update(['process_steps' => $steps, 'item_status' => $itemStatus]);

            $this->reconcileMultiStepWavesForWorkOrder((int) $item->work_order_id);

            $fresh = $item->fresh(['machine', 'machineSlot']);
            if ($fresh->item_status === 'completed') {
                $this->tryUnlockNextSlotAfterItemCompleted($fresh);
            }

            return $fresh;
        });
    }

    /**
     * بعد إكمال بند: يفتح المرحلة التالية **ضمن نفس مسار الجزء** (نفس «الجسر») فقط —
     * لا ينتظر اكتمال أجزاء متوازية أخرى على نفس sort_order (غلاف داخل vs غلاف خارجي).
     *
     * @return array<int, array<string, mixed>> Unlocked items (for scan-done API payloads)
     */
    public function tryUnlockNextSlotAfterItemCompleted(WorkOrderItem $completedItem): array
    {
        $woId = (int) $completedItem->work_order_id;

        DB::afterCommit(function () use ($woId): void {
            app(WorkOrderExecutionService::class)->ensureExecutionCompletedAndNotifyReadyForPickup($woId);
        });

        if (WorkOrderItem::isCollectorItem($completedItem) && $completedItem->item_status === 'completed') {
            app(WorkOrderExecutionService::class)->finalizeWorkOrderAfterCollector($completedItem);

            return [];
        }

        $slotOrder = (int) $completedItem->sort_order;
        $lane = self::itemProductionLaneKey($completedItem);

        $allInWo = WorkOrderItem::where('work_order_id', $woId)->get();

        $sameLaneSameOrder = $allInWo->filter(function (WorkOrderItem $i) use ($lane, $slotOrder) {
            if (self::isQualityControlPartItem($i)) {
                return false;
            }
            if (WorkOrderItem::isCollectorItem($i)) {
                return false;
            }

            return self::itemProductionLaneKey($i) === $lane && (int) $i->sort_order === $slotOrder;
        });

        $allDone = $sameLaneSameOrder->every(fn (WorkOrderItem $i) => $i->item_status === 'completed');
        if (! $allDone) {
            app(WorkOrderExecutionService::class)->tryUnlockCollectorIfReady($woId);

            return [];
        }

        $nextOrder = $allInWo
            ->filter(function (WorkOrderItem $i) use ($lane, $slotOrder) {
                if (self::isQualityControlPartItem($i)) {
                    return false;
                }
                if (WorkOrderItem::isCollectorItem($i)) {
                    return false;
                }

                return self::itemProductionLaneKey($i) === $lane && (int) $i->sort_order > $slotOrder;
            })
            ->min('sort_order');

        $out = [];
        $invoiceNumber = $completedItem->workOrder?->invoice_number;

        // مفتاح المنتج لهذا البند — يُستخدم لإتاحة التجميع للمنتج نفسه فقط.
        $productPrefix = self::itemProductionProductPrefix($completedItem);

        if ($nextOrder !== null) {
            $nextItems = $allInWo->filter(function (WorkOrderItem $i) use ($lane, $nextOrder) {
                return self::itemProductionLaneKey($i) === $lane
                    && (int) $i->sort_order === (int) $nextOrder
                    && $i->item_status === 'waiting';
            });

            // التجميع في نفس المسار: يُفتح فقط إذا اكتملت كل خطوات نفس المنتج.
            $canStartAssembly = self::allNonAssemblyItemsCompletedForProduct($woId, $productPrefix);

            foreach ($nextItems as $next) {
                if (self::isAssemblyPartItem($next) && ! $canStartAssembly) {
                    continue;
                }
                $next->item_status = 'pending';
                $next->save();
                $next->loadMissing('machine:id,name');
                $out[] = [
                    'id' => $next->id,
                    'item_name' => $next->item_name,
                    'machine_slot_label' => $next->machine_slot_label,
                    'machine_name' => $next->machine?->name,
                    'barcode_start' => $next->barcode_start,
                    'barcode_done' => $next->barcode_done,
                    'invoice_number' => $invoiceNumber,
                ];
            }
        } elseif ($productPrefix === null) {
            // بند بسيط (بدون بادئة منتج): خط تسلسلي يدوي —
            // ابحث عن البند التالي الأول في الانتظار بترتيب sort_order العام.
            $nextSimple = $allInWo
                ->filter(function (WorkOrderItem $i) use ($slotOrder) {
                    if (self::isQualityControlPartItem($i)) {
                        return false;
                    }
                    if (WorkOrderItem::isCollectorItem($i)) {
                        return false;
                    }
                    if (self::itemProductionProductPrefix($i) !== null) {
                        return false; // بند منتج كامل، له منطقه الخاص
                    }

                    return (int) $i->sort_order > $slotOrder && $i->item_status === 'waiting';
                })
                ->sortBy('sort_order')
                ->first();

            if ($nextSimple) {
                $nextSimple->item_status = 'pending';
                $nextSimple->save();
                $nextSimple->loadMissing('machine:id,name');
                $out[] = [
                    'id'                 => $nextSimple->id,
                    'item_name'          => $nextSimple->item_name,
                    'machine_slot_label' => $nextSimple->machine_slot_label,
                    'machine_name'       => $nextSimple->machine?->name,
                    'barcode_start'      => $nextSimple->barcode_start,
                    'barcode_done'       => $nextSimple->barcode_done,
                    'invoice_number'     => $invoiceNumber,
                ];
            }
        }

        // فتح مرحلة التجميع للمنتج نفسه عند اكتمال كل خطواته الأساسية.
        if (self::allNonAssemblyItemsCompletedForProduct($woId, $productPrefix)) {
            $asmWaiting = WorkOrderItem::where('work_order_id', $woId)
                ->where('item_status', 'waiting')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->filter(function (WorkOrderItem $i) use ($productPrefix) {
                    if (! self::isAssemblyPartItem($i)) {
                        return false;
                    }
                    // يُطابق المنتج نفسه فقط
                    if ($productPrefix !== null) {
                        return self::itemProductionProductPrefix($i) === $productPrefix;
                    }
                    return true;
                });
            if ($asmWaiting->isNotEmpty()) {
                $minA = (int) $asmWaiting->min('sort_order');
                foreach ($asmWaiting->where('sort_order', $minA)->values() as $next) {
                    $next->item_status = 'pending';
                    $next->save();
                    $next->loadMissing('machine:id,name');
                    $out[] = [
                        'id' => $next->id,
                        'item_name' => $next->item_name,
                        'machine_slot_label' => $next->machine_slot_label,
                        'machine_name' => $next->machine?->name,
                        'barcode_start' => $next->barcode_start,
                        'barcode_done' => $next->barcode_done,
                        'invoice_number' => $invoiceNumber,
                    ];
                }
            }
        }

        app(WorkOrderExecutionService::class)->tryUnlockCollectorIfReady($woId);

        return $out;
    }

    /**
     * Free machine shelf slots when production finishes so machines can take new work.
     * Does NOT free مخزن التسليم (main inventory) — that stays until delivery PD handoff.
     */
    public function releaseMachineSlotsAfterProduction(int $workOrderId): void
    {
        DB::transaction(function () use ($workOrderId) {
            MachineInventorySlot::where('work_order_id', $workOrderId)->update([
                'is_reserved'        => false,
                'work_order_id'      => null,
                'work_order_item_id' => null,
                'work_order_number'  => null,
                'reserved_at'        => null,
                'released_at'        => now(),
            ]);

            WorkOrderItem::where('work_order_id', $workOrderId)->update([
                'machine_slot_id'    => null,
                'machine_slot_label' => null,
            ]);
        });
    }

    /**
     * Release machine + main digital inventory slots when delivery is confirmed (DH/PD barcode scan).
     * Call after releasing the physical stand cell so مخزن التسليم + main warehouse grid free together.
     */
    public function releaseMachineAndMainSlotsForDelivery(int $workOrderId): void
    {
        DB::transaction(function () use ($workOrderId) {
            MachineInventorySlot::where('work_order_id', $workOrderId)->update([
                'is_reserved'        => false,
                'work_order_id'      => null,
                'work_order_item_id' => null,
                'work_order_number'  => null,
                'reserved_at'        => null,
                'released_at'        => now(),
            ]);

            WorkOrderItem::where('work_order_id', $workOrderId)->update([
                'machine_slot_id'    => null,
                'machine_slot_label' => null,
            ]);

            MainInventorySlot::where('work_order_id', $workOrderId)->update([
                'is_reserved'       => false,
                'work_order_id'     => null,
                'work_order_number' => null,
                'reserved_at'       => null,
                'released_at'       => now(),
            ]);
        });
    }

    /**
     * Release all inventory reservations for a work order (on cancel / delete).
     */
    public function releaseAll(WorkOrder $workOrder): void
    {
        DB::transaction(function () use ($workOrder) {
            MachineInventorySlot::where('work_order_id', $workOrder->id)->update([
                'is_reserved'        => false,
                'work_order_id'      => null,
                'work_order_item_id' => null,
                'work_order_number'  => null,
                'reserved_at'        => null,
                'released_at'        => now(),
            ]);

            MainInventorySlot::where('work_order_id', $workOrder->id)->update([
                'is_reserved'       => false,
                'work_order_id'     => null,
                'work_order_number' => null,
                'reserved_at'       => null,
                'released_at'       => now(),
            ]);
        });
    }
}
