<?php

namespace App\Http\Controllers;

use App\Models\Machine;
use App\Models\MachineInventorySlot;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Services\WorkOrderInventoryService;
use App\Services\WorkOrderTelegramNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Log;

/**
 * Public (no-auth) endpoints for scanning work order item barcodes.
 *
 * PR-12345 = Start (بدء) — per-item legacy OR work-order execution (same token for all steps)
 * PD-12345 = Done (إتمام) — same pairing as start
 * DH-01 … DH-999 = Delivery handoff (digits only, 2–3 chars after DH-) — readable CODE128
 *
 * These endpoints NEVER return prices, client PII, or admin-only data.
 */
class WorkOrderItemScanController extends Controller
{
    /**
     * Same rule as MachineController::scopeWorkOrderItemsForMachineScreen:
     * row is for this screen if machine_id matches, or (machine_id empty and printer_group_id matches the machine's group).
     */
    private function workOrderItemMatchesMachineScreen(WorkOrderItem $item, Machine $machine): bool
    {
        return WorkOrderItem::visibleOnMachineScreen($item, $machine);
    }

    /**
     * POST /api/public/items/scan-start/{token}
     * Move item: pending → in_progress
     */
    public function scanStart(Request $request, string $token): JsonResponse
    {
        $token = trim($token);

        $workOrder = Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])
            ? WorkOrder::where('execution_barcode_start', $token)->first()
            : null;
        if ($workOrder) {
            return $this->scanStartViaWorkOrderExecutionBarcode($request, $workOrder);
        }

        $item = WorkOrderItem::where('barcode_start', $token)
            ->with(['workOrder:id,invoice_number,sections', 'machine:id,name'])
            ->first();

        if (! $item) {
            return response()->json([
                'success' => false,
                'message' => 'باركود غير معروف',
            ], 404);
        }

        return $this->startResolvedItem($request, $item);
    }

    /**
     * POST /api/work-order-items/{item}/manual-advance
     * نفس أثر مسح PR ثم PD، من غير باركود: المعلق يبدأ، والجاري يكتمل.
     */
    public function manualAdvance(Request $request, WorkOrderItem $item): JsonResponse
    {
        $item->loadMissing(['workOrder:id,invoice_number,sections', 'machine:id,name,code', 'unlocksItems.machine:id,name']);

        if (WorkOrderItem::isCollectorItem($item)) {
            return response()->json([
                'success' => false,
                'message' => 'التسليم يتأكد من مخزن التسليم، ومش من زر التقدم اليدوي.',
            ], 422);
        }

        $machineCode = trim((string) $request->input('machine_code', ''));
        if ($machineCode === '') {
            $machineCode = trim((string) ($item->machine?->code ?? ''));
        }
        if ($machineCode !== '') {
            $request->query->set('machine_code', $machineCode);
        }

        if ($item->item_status === 'pending') {
            return $this->startResolvedItem($request, $item);
        }

        if ($item->item_status === 'in_progress') {
            return $this->completeResolvedItem($request, $item);
        }

        $msg = match ($item->item_status) {
            'waiting' => 'هذا العنصر في الانتظار — يجب اكتمال المرحلة السابقة أولاً',
            'completed' => 'هذا العنصر مكتمل بالفعل',
            default => 'لا يمكن تقديم هذا العنصر في حالته الحالية: '.$item->item_status,
        };

        return response()->json([
            'success' => false,
            'message' => $msg,
            'item_status' => $item->item_status,
        ], 422);
    }

    private function startResolvedItem(Request $request, WorkOrderItem $item): JsonResponse
    {
        if ($err = $this->assertMachineMatchesRequest($item, $request->query('machine_code'))) {
            return $err;
        }

        // Repeat PR scan while in progress: same success payload so the operator can reopen step instructions.
        if ($item->item_status === 'in_progress') {
            $item->refresh();
            $item->load('workOrder:id,invoice_number,sections');

            return response()->json(array_merge([
                'success' => true,
                'reminder' => true,
                'message' => 'تعليمات المرحلة الحالية',
            ], $this->scanStartStepPayload($item)));
        }

        if ($item->item_status !== 'pending') {
            $msg = match ($item->item_status) {
                'waiting' => 'هذا العنصر في الانتظار — يجب اكتمال المرحلة السابقة أولاً',
                'completed' => 'هذا العنصر مكتمل بالفعل',
                default => 'لا يمكن بدء هذا العنصر في حالته الحالية: '.$item->item_status,
            };

            return response()->json([
                'success' => false,
                'message' => $msg,
                'item_status' => $item->item_status,
            ], 422);
        }

        $this->transactionBeginPendingItemsOnMachine(Collection::make([$item]));

        $item->refresh();
        $item->load('workOrder:id,invoice_number,sections');
        $this->notifyInProgressForItemWorkOrder($item);

        return response()->json(array_merge([
            'success' => true,
            'message' => 'تم بدء التنفيذ',
            'item_status' => 'in_progress',
        ], $this->scanStartStepPayload($item)));
    }

    /**
     * Work-order execution PR barcode: resolve the correct queue row(s) on this machine.
     *
     * يستخدم فلتر «معلق على هذه الماكينة» بدلاً من الحد الأدنى العالمي لـ sort_order،
     * حتى تعمل منتجات متعددة (كتاب + ملزمة) بشكل مستقل في نفس أمر الشغل.
     */
    private function scanStartViaWorkOrderExecutionBarcode(Request $request, WorkOrder $workOrder): JsonResponse
    {
        $machine = $this->resolveMachineFromRequestOrFail($request);
        if ($machine instanceof JsonResponse) {
            return $machine;
        }

        // جلب كل البنود غير المكتملة المرتبطة بهذه الماكينة.
        $allOnMachine = WorkOrderItem::withoutDuplicateSectionRows(
            WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_status', '!=', 'completed')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->filter(fn (WorkOrderItem $it) => $this->workOrderItemMatchesMachineScreen($it, $machine))
        );

        if ($allOnMachine->isEmpty()) {
            // تحقق إن كانت هناك بنود مكتملة على هذه الماكينة (انتهى عملها)
            $doneOnMachine = WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_status', 'completed')
                ->get()
                ->filter(fn (WorkOrderItem $it) => $this->workOrderItemMatchesMachineScreen($it, $machine));

            return response()->json([
                'success' => false,
                'message' => $doneOnMachine->isNotEmpty()
                    ? 'تم إكمال جميع مراحل أمر الشغل على هذه الماكينة.'
                    : 'لا توجد مراحل مخصصة لهذه الماكينة في أمر الشغل.',
            ], 422);
        }

        // البنود الجاري تنفيذها على هذه الماكينة — إعادة تعليمات المرحلة الحالية.
        $inProgressOnMachine = $allOnMachine->where('item_status', 'in_progress')->sortBy('id');
        if ($inProgressOnMachine->isNotEmpty()) {
            /** @var WorkOrderItem $item */
            $item = $inProgressOnMachine->first();
            $item->refresh();
            $item->load('workOrder:id,invoice_number,sections');

            return response()->json(array_merge([
                'success' => true,
                'reminder' => true,
                'message' => 'تعليمات المرحلة الحالية',
            ], $this->scanStartStepPayload($item)));
        }

        // البنود المعلقة على هذه الماكينة — يبدأ بند واحد فقط لكل مسح.
        $pendingOnMachine = $allOnMachine->where('item_status', 'pending')->values();

        if ($pendingOnMachine->isNotEmpty()) {
            // يُختار البند الوحيد التالي: أقل sort_order ثم أقل id (بند واحد فقط لكل مسح).
            /** @var WorkOrderItem $next */
            $next = $pendingOnMachine->sortBy([
                ['sort_order', 'asc'],
                ['id', 'asc'],
            ])->first();

            $this->transactionBeginPendingItemsOnMachine(collect([$next]));

            $next->refresh();
            $next->load('workOrder:id,invoice_number,sections');
            $this->notifyInProgressForItemWorkOrder($next);

            return response()->json(array_merge([
                'success' => true,
                'message' => 'تم بدء التنفيذ',
            ], $this->scanStartStepPayload($next)));
        }

        // بنود «waiting» موجودة لكن تنتظر اكتمال خطوات سابقة في مسارات أخرى.
        return response()->json([
            'success' => false,
            'message' => 'المراحل المعلقة على هذه الماكينة تنتظر اكتمال خطوات سابقة أولاً.',
        ], 422);
    }

    private function resolveMachineFromRequestOrFail(Request $request): Machine|JsonResponse
    {
        $code = $request->query('machine_code');
        $code = is_string($code) ? trim($code) : '';
        if ($code === '') {
            return response()->json([
                'success' => false,
                'message' => 'يجب مسح الباركود من شاشة الماكينة (كود الماكينة مفقود).',
            ], 422);
        }

        $machine = Machine::where('code', $code)->first();
        if (! $machine) {
            return response()->json([
                'success' => false,
                'message' => 'كود الماكينة غير معروف.',
            ], 422);
        }

        return $machine;
    }

    /**
     * @param  Collection<int, WorkOrderItem>  $pendingItems
     */
    private function transactionBeginPendingItemsOnMachine(Collection $pendingItems): void
    {
        if ($pendingItems->isEmpty()) {
            return;
        }

        /** @var WorkOrderItem $first */
        $first = $pendingItems->first();

        DB::transaction(function () use ($pendingItems, $first) {
            $workOrder = WorkOrder::find($first->work_order_id);
            if ($workOrder) {
                app(WorkOrderInventoryService::class)->syncActiveMachineSlots($workOrder);
            }

            $pendingItems = $pendingItems
                ->flatMap(fn (WorkOrderItem $item) => WorkOrderInventoryService::sameManualStageItems($item))
                ->unique('id')
                ->filter(fn (WorkOrderItem $item) => $item->item_status === 'pending')
                ->values();

            foreach ($pendingItems as $item) {
                $item->item_status = 'in_progress';
                // يُجعل أول خطوة غير مكتملة «available» حتى يستطيع المشغّل مسح PD لإتمامها.
                $steps = is_array($item->process_steps) ? $item->process_steps : [];
                foreach ($steps as $si => $step) {
                    if (($step['status'] ?? '') !== 'completed') {
                        $steps[$si]['status'] = 'available';
                        break;
                    }
                }
                $item->process_steps = $steps;
                $item->save();
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function scanStartStepPayload(WorkOrderItem $item): array
    {
        $item->loadMissing(['workOrder:id,invoice_number,sections']);

        $raw = $item->process_steps ?? [];
        $steps = is_array($raw) ? $raw : [];

        // Detail keys embedded by ProductSlotReservationService::buildProcessStep
        $stepDetailKeys = [
            'material', 'size', 'colors', 'faces', 'print_types',
            'printer_group', 'sheet_count', 'type', 'quantity',
        ];

        $normalized = [];
        foreach ($steps as $i => $step) {
            if (! is_array($step)) {
                continue;
            }
            $id = (string) ($step['id'] ?? 'step_'.$i);
            $title = (string) ($step['name'] ?? $step['title'] ?? $id);
            $status = (string) ($step['status'] ?? 'pending');

            $row = ['id' => $id, 'title' => $title, 'status' => $status];

            // Preserve all production-detail fields so the frontend can render them
            foreach ($stepDetailKeys as $key) {
                if (array_key_exists($key, $step) && $step[$key] !== null && $step[$key] !== '') {
                    $row[$key] = $step[$key];
                }
            }

            $normalized[] = $row;
        }

        $current = null;
        foreach ($normalized as $s) {
            if ($s['status'] === 'available' || $s['status'] === 'in_progress') {
                $current = $s;
                break;
            }
        }
        if ($current === null) {
            foreach ($normalized as $s) {
                if ($s['status'] === 'pending') {
                    $current = $s;
                    break;
                }
            }
        }

        $invoiceSections = $item->workOrder?->sections;
        if (is_string($invoiceSections)) {
            $decoded = json_decode($invoiceSections, true);
            $invoiceSections = is_array($decoded) ? $decoded : [];
        } elseif (! is_array($invoiceSections)) {
            $invoiceSections = [];
        }

        $collected = $this->collectInvoiceSectionsForStepSpec($item, $current, $invoiceSections);
        $stepSpecDetails = $collected !== []
            ? ['blocks' => array_map(fn (array $sec) => $this->formatInvoiceSectionForOperator($sec), $collected)]
            : null;

        return [
            'item_id' => $item->id,
            'item_name' => $item->item_name,
            'item_status' => $item->item_status,
            'invoice_number' => $item->workOrder?->invoice_number,
            'machine_slot_label' => $item->machine_slot_label,
            'process_steps' => $normalized,
            'current_step' => $current,
            'step_spec_details' => $stepSpecDetails,
        ];
    }

    /**
     * All invoice sections for this step: primary match + related rows (e.g. الطباعة + ماكينة الطباعة for paper qty).
     *
     * @param  array<int, mixed>  $sections
     * @return array<int, array<string, mixed>>
     */
    private function collectInvoiceSectionsForStepSpec(WorkOrderItem $item, ?array $currentStep, array $sections): array
    {
        $primary = $this->resolveInvoiceSectionForItem($item, $currentStep, $sections);
        if ($primary === null) {
            return [];
        }

        $pt = trim((string) ($primary['sectionTitle'] ?? ''));
        $ct = is_array($currentStep) ? trim((string) ($currentStep['title'] ?? '')) : '';

        $allowedLower = [mb_strtolower($pt)];
        if ($this->isPrintingStepContext($pt, $ct)) {
            $allowedLower[] = mb_strtolower('الطباعة');
            $allowedLower[] = mb_strtolower('ماكينة الطباعة');
        }
        $allowedLower = array_values(array_unique($allowedLower));

        $out = [];
        foreach ($sections as $sec) {
            if (! is_array($sec)) {
                continue;
            }
            $st = trim((string) ($sec['sectionTitle'] ?? ''));
            if ($st === '') {
                continue;
            }
            if (in_array(mb_strtolower($st), $allowedLower, true)) {
                $out[] = $sec;
            }
        }

        return $out;
    }

    private function isPrintingStepContext(string $primaryTitle, string $currentTitle): bool
    {
        foreach ([$primaryTitle, $currentTitle] as $t) {
            if ($t === '') {
                continue;
            }
            $tl = mb_strtolower($t);
            if (str_contains($tl, 'طباعة')) {
                return true;
            }
        }

        return false;
    }

    /**
     * Match work_orders.sections row to this queue item / current process step (e.g. الطباعة vs «ملزمة — الطباعة»).
     * Prefers the active process step title so the operator sees the correct فاتورة block.
     *
     * @param  array<int, mixed>  $sections
     */
    private function resolveInvoiceSectionForItem(WorkOrderItem $item, ?array $currentStep, array $sections): ?array
    {
        if ($sections === []) {
            return null;
        }

        $itemName = trim((string) $item->item_name);
        $currentTitle = '';
        if (is_array($currentStep)) {
            $currentTitle = trim((string) ($currentStep['title'] ?? ''));
        }

        if ($currentTitle !== '') {
            foreach ($sections as $sec) {
                if (! is_array($sec)) {
                    continue;
                }
                $st = trim((string) ($sec['sectionTitle'] ?? ''));
                if ($st !== '' && strcasecmp($st, $currentTitle) === 0) {
                    return $sec;
                }
            }
        }

        foreach ($sections as $sec) {
            if (! is_array($sec)) {
                continue;
            }
            $st = trim((string) ($sec['sectionTitle'] ?? ''));
            if ($st !== '' && $itemName !== '' && strcasecmp($st, $itemName) === 0) {
                return $sec;
            }
        }

        $normalizedName = str_replace(['–', '−'], '—', $itemName);
        $segments = array_map('trim', explode('—', $normalizedName));
        foreach ($segments as $seg) {
            if ($seg === '') {
                continue;
            }
            foreach ($sections as $sec) {
                if (! is_array($sec)) {
                    continue;
                }
                $st = trim((string) ($sec['sectionTitle'] ?? ''));
                if ($st !== '' && strcasecmp($seg, $st) === 0) {
                    return $sec;
                }
            }
        }

        foreach ($sections as $sec) {
            if (! is_array($sec)) {
                continue;
            }
            $st = trim((string) ($sec['sectionTitle'] ?? ''));
            if ($st === '') {
                continue;
            }
            if ($itemName !== '' && (str_contains($itemName, $st) || str_contains($st, $itemName))) {
                return $sec;
            }
        }

        return null;
    }

    /**
     * @return array{section_title: string, parts: array<int, array{label: string, notes: string|null, quantity: float|null, lines: array<int, array{label: string, value: string}>}>}
     */
    private function formatInvoiceSectionForOperator(array $section): array
    {
        $partsOut = [];
        $rawParts = $section['parts'] ?? [];
        if (! is_array($rawParts)) {
            $rawParts = [];
        }
        foreach ($rawParts as $p) {
            if (! is_array($p)) {
                continue;
            }
            $lines = [];
            $linesRaw = $p['descriptionLines'] ?? [];
            if (is_array($linesRaw)) {
                foreach ($linesRaw as $line) {
                    if (! is_array($line)) {
                        continue;
                    }
                    $l = trim((string) ($line['label'] ?? ''));
                    $v = trim((string) ($line['value'] ?? ''));
                    if (($l === '' && $v === '') || str_starts_with($l, 'stock_')) {
                        continue;
                    }
                    $lines[] = [
                        'label' => $l !== '' ? $l : '—',
                        'value' => $v !== '' ? $v : '—',
                    ];
                }
            }

            $label = trim((string) ($p['label'] ?? ''));
            $notes = trim((string) ($p['notes'] ?? ''));
            $qty = $p['quantity'] ?? null;
            $unitPrice = $p['unitPrice'] ?? null;
            $total = $p['total'] ?? null;

            $hasLabel = function (string $needle) use (&$lines): bool {
                $n = mb_strtolower($needle);

                return (bool) array_filter(
                    $lines,
                    fn (array $row) => str_contains(mb_strtolower((string) ($row['label'] ?? '')), $n)
                );
            };

            if ($lines === [] && $label !== '' && $label !== '—') {
                $lines[] = ['label' => 'تفاصيل البند', 'value' => $label];
            }

            if (is_numeric($qty) && ! $hasLabel('كمية')) {
                $q = (float) $qty;
                $lines[] = [
                    'label' => 'الكمية',
                    'value' => abs($q - round($q)) < 0.0001 ? (string) (int) round($q) : rtrim(rtrim(sprintf('%.4f', $q), '0'), '.'),
                ];
            }

            if (is_numeric($unitPrice) && ! $hasLabel('سعر الوحدة')) {
                $lines[] = [
                    'label' => 'سعر الوحدة',
                    'value' => number_format((float) $unitPrice, 2, '.', '').' ج.م',
                ];
            }

            if (is_numeric($total) && ! $hasLabel('إجمالي')) {
                $lines[] = [
                    'label' => 'إجمالي البند',
                    'value' => number_format((float) $total, 2, '.', '').' ج.م',
                ];
            }

            if ($notes !== '' && ! $hasLabel('ملاحظ')) {
                $lines[] = ['label' => 'ملاحظات', 'value' => $notes];
            }

            $partsOut[] = [
                'label' => $label !== '' ? $label : '—',
                'notes' => $notes !== '' ? $notes : null,
                'quantity' => is_numeric($qty) ? (float) $qty : null,
                'lines' => $lines,
            ];
        }

        return [
            'section_title' => trim((string) ($section['sectionTitle'] ?? '')) ?: '—',
            'parts' => $partsOut,
        ];
    }

    /**
     * POST /api/public/items/scan-done/{token}
     * Move item: in_progress → completed (machine slot stays reserved until next start scan on this machine).
     */
    public function scanDone(Request $request, string $token): JsonResponse
    {
        $token = trim($token);

        $workOrder = Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])
            ? WorkOrder::where('execution_barcode_done', $token)->first()
            : null;
        if ($workOrder) {
            return $this->scanDoneViaWorkOrderExecutionBarcode($request, $workOrder);
        }

        $item = WorkOrderItem::where('barcode_done', $token)
            ->with(['workOrder:id,invoice_number', 'unlocksItems.machine:id,name'])
            ->first();

        if (! $item) {
            return response()->json([
                'success' => false,
                'message' => 'باركود غير معروف',
            ], 404);
        }

        return $this->completeResolvedItem($request, $item);
    }

    private function completeResolvedItem(Request $request, WorkOrderItem $item): JsonResponse
    {
        if ($err = $this->assertMachineMatchesRequest($item, $request->query('machine_code'))) {
            return $err;
        }

        if (! in_array($item->item_status, ['in_progress', 'pending'], true)) {
            $msg = match ($item->item_status) {
                'waiting' => 'هذا العنصر في الانتظار — يجب اكتمال المرحلة السابقة أولاً',
                'completed' => 'هذا العنصر مكتمل بالفعل',
                default => 'لا يمكن إتمام هذا العنصر في حالته الحالية: '.$item->item_status,
            };

            return response()->json([
                'success' => false,
                'message' => $msg,
                'item_status' => $item->item_status,
            ], 422);
        }

        $unlockedItems = [];
        $deliveryHandoff = null;

        try {
            DB::transaction(function () use ($item, &$unlockedItems, &$deliveryHandoff) {
                $inventory = app(WorkOrderInventoryService::class);
                $inventory->markWorkOrderItemFullyCompleted($item);
                foreach (WorkOrderInventoryService::sameManualStageItems($item) as $sibling) {
                    if ((int) $sibling->id === (int) $item->id) {
                        continue;
                    }
                    if (in_array($sibling->item_status, ['pending', 'in_progress'], true)) {
                        $inventory->markWorkOrderItemFullyCompleted($sibling);
                    }
                }

                foreach ($item->unlocksItems as $nextItem) {
                    if ($nextItem->item_status === 'waiting') {
                        $nextItem->item_status = 'pending';
                        $nextItem->save();
                        $nextItem->loadMissing('machine:id,name');
                        $unlockedItems[] = [
                            'id' => $nextItem->id,
                            'item_name' => $nextItem->item_name,
                            'machine_slot_label' => $nextItem->machine_slot_label,
                            'machine_name' => $nextItem->machine?->name,
                            'barcode_start' => $nextItem->barcode_start,
                            'barcode_done' => $nextItem->barcode_done,
                            'invoice_number' => $item->workOrder?->invoice_number,
                        ];
                    }
                }

                /** @var WorkOrderInventoryService $inv */
                $inv = app(WorkOrderInventoryService::class);
                $item->refresh();
                $slotUnlocked = $inv->tryUnlockNextSlotAfterItemCompleted($item);
                if ($slotUnlocked !== []) {
                    $unlockedItems = array_merge($unlockedItems, $slotUnlocked);
                }

                $woId = (int) $item->work_order_id;
                $allComplete = ! WorkOrderItem::where('work_order_id', $woId)
                    ->where('item_status', '!=', 'completed')
                    ->exists();

                if ($allComplete) {
                    $wo = WorkOrder::lockForUpdate()->find($woId);
                    if ($wo) {
                        $wo->loadMissing('mainStandCell.stand:id,name');
                        $cell = $wo->mainStandCell;
                        $cellLabel = null;
                        if ($cell) {
                            $cellLabel = trim((string) $cell->row_label).'-'.trim((string) $cell->col_label);
                        }
                        $deliveryHandoff = [
                            'cell_label' => $cellLabel,
                            'message' => $cellLabel
                                ? 'اكتمل أمر الشغل — في مخزن التسليم امسح باركود الإتمام (PD) نفسه في خانة '.$cellLabel.' لتأكيد التسليم.'
                                : 'اكتمل أمر الشغل — في مخزن التسليم امسح باركود الإتمام (PD) نفسه لتأكيد التسليم.',
                        ];
                    }
                }
            });
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $this->notifyItemCompletedForItem($item);

        $payload = [
            'success' => true,
            'message' => 'تم إتمام المرحلة بنجاح',
            'item_id' => $item->id,
            'item_name' => $item->item_name,
            'item_status' => 'completed',
            'slot_released' => null,
            'unlocked_next' => $unlockedItems,
            'invoice_number' => $item->workOrder?->invoice_number,
        ];

        if ($deliveryHandoff !== null) {
            $payload['delivery_handoff'] = $deliveryHandoff;
        }

        return response()->json($payload);
    }

    private function scanDoneViaWorkOrderExecutionBarcode(Request $request, WorkOrder $workOrder): JsonResponse
    {
        $machine = $this->resolveMachineFromRequestOrFail($request);
        if ($machine instanceof JsonResponse) {
            return $machine;
        }

        // البحث عن مرحلة جارية، وإن لم توجد تُغلق المرحلة المعلقة التالية على هذه الماكينة.
        // المسح يتم بعد انتهاء الشغل فقط، بدون باركود استلام.
        $item = WorkOrderItem::withoutDuplicateSectionRows(
            WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_status', 'in_progress')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->with(['workOrder:id,invoice_number', 'unlocksItems.machine:id,name'])
                ->get()
                ->filter(fn (WorkOrderItem $it) => $this->workOrderItemMatchesMachineScreen($it, $machine))
        )->first();

        if (! $item) {
            $item = WorkOrderItem::withoutDuplicateSectionRows(
                WorkOrderItem::where('work_order_id', $workOrder->id)
                    ->where('item_status', 'pending')
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->with(['workOrder:id,invoice_number', 'unlocksItems.machine:id,name'])
                    ->get()
                    ->filter(fn (WorkOrderItem $it) => $this->workOrderItemMatchesMachineScreen($it, $machine))
            )->first();
        }

        if (! $item) {
            $anyLeft = WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_status', '!=', 'completed')
                ->exists();

            $waitingHere = WorkOrderItem::where('work_order_id', $workOrder->id)
                ->where('item_status', 'waiting')
                ->get()
                ->contains(fn (WorkOrderItem $it) => $this->workOrderItemMatchesMachineScreen($it, $machine));

            return response()->json([
                'success' => false,
                'message' => $waitingHere
                    ? 'هذه المرحلة تنتظر اكتمال المرحلة السابقة أولاً.'
                    : ($anyLeft
                        ? 'لا توجد مرحلة على هذه الماكينة لإتمامها.'
                        : 'تم إكمال جميع مراحل أمر الشغل.'),
            ], 422);
        }

        $unlockedItems = [];
        $deliveryHandoff = null;

        try {
            DB::transaction(function () use ($item, &$unlockedItems, &$deliveryHandoff) {
                $inventory = app(WorkOrderInventoryService::class);
                $inventory->markWorkOrderItemFullyCompleted($item);
                foreach (WorkOrderInventoryService::sameManualStageItems($item) as $sibling) {
                    if ((int) $sibling->id === (int) $item->id) {
                        continue;
                    }
                    if (in_array($sibling->item_status, ['pending', 'in_progress'], true)) {
                        $inventory->markWorkOrderItemFullyCompleted($sibling);
                    }
                }

                foreach ($item->unlocksItems as $nextItem) {
                    if ($nextItem->item_status === 'waiting') {
                        $nextItem->item_status = 'pending';
                        $nextItem->save();
                        $nextItem->loadMissing('machine:id,name');
                        $unlockedItems[] = [
                            'id' => $nextItem->id,
                            'item_name' => $nextItem->item_name,
                            'machine_slot_label' => $nextItem->machine_slot_label,
                            'machine_name' => $nextItem->machine?->name,
                            'barcode_start' => $nextItem->barcode_start,
                            'barcode_done' => $nextItem->barcode_done,
                            'invoice_number' => $item->workOrder?->invoice_number,
                        ];
                    }
                }

                /** @var WorkOrderInventoryService $inv */
                $inv = app(WorkOrderInventoryService::class);
                $item->refresh();
                $slotUnlocked = $inv->tryUnlockNextSlotAfterItemCompleted($item);
                if ($slotUnlocked !== []) {
                    $unlockedItems = array_merge($unlockedItems, $slotUnlocked);
                }

                $woId = (int) $item->work_order_id;
                $allComplete = ! WorkOrderItem::where('work_order_id', $woId)
                    ->where('item_status', '!=', 'completed')
                    ->exists();

                if ($allComplete) {
                    $wo = WorkOrder::lockForUpdate()->find($woId);
                    if ($wo) {
                        $wo->loadMissing('mainStandCell.stand:id,name');
                        $cell = $wo->mainStandCell;
                        $cellLabel = null;
                        if ($cell) {
                            $cellLabel = trim((string) $cell->row_label).'-'.trim((string) $cell->col_label);
                        }
                        $deliveryHandoff = [
                            'cell_label' => $cellLabel,
                            'message' => $cellLabel
                                ? 'اكتمل أمر الشغل — في مخزن التسليم امسح باركود الإتمام (PD) نفسه في خانة '.$cellLabel.' لتأكيد التسليم.'
                                : 'اكتمل أمر الشغل — في مخزن التسليم امسح باركود الإتمام (PD) نفسه لتأكيد التسليم.',
                        ];
                    }
                }
            });
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $this->notifyItemCompletedForItem($item);

        $payload = [
            'success' => true,
            'message' => 'تم إتمام المرحلة بنجاح',
            'item_id' => $item->id,
            'item_name' => $item->item_name,
            'item_status' => 'completed',
            'slot_released' => null,
            'unlocked_next' => $unlockedItems,
            'invoice_number' => $item->workOrder?->invoice_number,
        ];

        if ($deliveryHandoff !== null) {
            $payload['delivery_handoff'] = $deliveryHandoff;
        }

        return response()->json($payload);
    }

    /**
     * POST /api/public/work-orders/delivery-handoff-by-done/{token}
     * مخزن التسليم: scan the same PD (or legacy ID-) barcode after every production step is completed.
     */
    public function deliveryHandoffByDoneBarcode(string $token): JsonResponse
    {
        $workOrder = $this->resolveWorkOrderFromDoneBarcodeToken($token);
        if (! $workOrder) {
            return response()->json([
                'success' => false,
                'message' => 'باركود غير معروف',
            ], 404);
        }

        if ($workOrder->delivery_handoff_scanned_at) {
            return response()->json([
                'success' => false,
                'message' => 'تم تسجيل التسليم مسبقاً',
            ], 422);
        }

        try {
            app(\App\Services\WorkOrderExecutionService::class)->confirmDeliveryHandoff($workOrder);
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $woFresh = WorkOrder::find($workOrder->id);

        if ($woFresh?->delivery_handoff_scanned_at) {
            app(WorkOrderTelegramNotifier::class)->notifyDelivered($woFresh);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم التسليم',
            'work_order_id' => (int) $workOrder->id,
            'invoice_number' => $woFresh?->invoice_number,
        ]);
    }

    private function resolveWorkOrderFromDoneBarcodeToken(string $token): ?WorkOrder
    {
        $t = trim($token);
        if ($t === '') {
            return null;
        }
        $upper = strtoupper($t);

        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            $wo = WorkOrder::where('execution_barcode_done', $t)
                ->orWhere('execution_barcode_done', $upper)
                ->first();
            if ($wo) {
                return $wo;
            }
        }

        $item = WorkOrderItem::where('barcode_done', $t)
            ->orWhere('barcode_done', $upper)
            ->first();

        return $item ? WorkOrder::find($item->work_order_id) : null;
    }

    /**
     * POST /api/public/work-orders/delivery-handoff/{token}
     * Legacy DH- barcode (still accepted if printed in the past).
     */
    public function deliveryHandoffScan(string $token): JsonResponse
    {
        $token = strtoupper(trim($token));

        $wo = WorkOrder::with(['mainStandCell'])->where('delivery_handoff_token', $token)->first();
        if (! $wo) {
            return response()->json([
                'success' => false,
                'message' => 'باركود التسليم غير معروف',
            ], 404);
        }

        if ($wo->delivery_handoff_scanned_at) {
            return response()->json([
                'success' => false,
                'message' => 'تم تسجيل التسليم مسبقاً',
            ], 422);
        }

        try {
            app(\App\Services\WorkOrderExecutionService::class)->confirmDeliveryHandoff($wo);
        } catch (\RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $fresh = WorkOrder::find($wo->id);
        if ($fresh?->delivery_handoff_scanned_at) {
            app(WorkOrderTelegramNotifier::class)->notifyDelivered($fresh);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم التسليم',
            'work_order_id' => (int) $wo->id,
        ]);
    }

    /**
     * GET /api/public/items/by-barcode/{token}
     * Lookup barcode type and item info for scan preview.
     */
    public function lookupBarcode(Request $request, string $token): JsonResponse
    {
        $token = trim($token);

        $workOrder = null;
        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            $workOrder = WorkOrder::where('execution_barcode_start', $token)
                ->orWhere('execution_barcode_done', $token)
                ->first(['id', 'invoice_number', 'execution_barcode_start', 'execution_barcode_done']);
        }
        if ($workOrder) {
            $isStart = $workOrder->execution_barcode_start === $token;

            return response()->json([
                'found' => true,
                'scope' => 'work_order',
                'type' => $isStart ? 'start' : 'done',
                'work_order_id' => (int) $workOrder->id,
                'invoice_number' => $workOrder->invoice_number,
            ]);
        }

        $item = WorkOrderItem::where('barcode_start', $token)
            ->orWhere('barcode_done', $token)
            ->with(['workOrder:id,invoice_number', 'machine:id,name'])
            ->first();

        if (! $item) {
            return response()->json(['found' => false, 'message' => 'باركود غير معروف'], 404);
        }

        if ($err = $this->assertMachineMatchesRequest($item, $request->query('machine_code'))) {
            return $err;
        }

        $isStart = $item->barcode_start === $token;

        return response()->json([
            'found' => true,
            'scope' => 'item',
            'type' => $isStart ? 'start' : 'done',
            'item_id' => $item->id,
            'item_name' => $item->item_name,
            'item_status' => $item->item_status,
            'invoice_number' => $item->workOrder?->invoice_number,
            'machine_slot_label' => $item->machine_slot_label,
            'machine_name' => $item->machine?->name,
            'process_steps' => $item->process_steps ?? [],
        ]);
    }

    private function notifyInProgressForItemWorkOrder(WorkOrderItem $item): void
    {
        app(WorkOrderTelegramNotifier::class)->notifyItemStarted($item);
    }

    private function notifyItemCompletedForItem(WorkOrderItem $item): void
    {
        app(WorkOrderTelegramNotifier::class)->notifyItemCompleted($item);
    }

    private function assertMachineMatchesRequest(WorkOrderItem $item, mixed $machineCode): ?JsonResponse
    {
        $code = is_string($machineCode) ? trim($machineCode) : '';
        if ($code === '') {
            return null;
        }

        $machine = Machine::where('code', $code)->first();
        if (! $machine) {
            return null;
        }

        if (WorkOrderItem::visibleOnMachineScreen($item, $machine)) {
            return null;
        }

        $item->loadMissing('machine:id,name');
        $expectedName = $item->machine?->name ?? '—';
        if (! $item->machine_id) {
            return response()->json([
                'success' => false,
                'message' => 'هذا الباركود لا يخص هذه الشاشة.',
            ], 422);
        }

        return response()->json([
            'success' => false,
            'message' => 'هذا الباركود مخصص لماكينة: '.$expectedName.' — لا يمكن مسحه على هذه الشاشة.',
        ], 422);
    }

    private function releaseCompletedMachineSlotsForMachine(int $machineId): void
    {
        $completedItemIds = WorkOrderItem::query()
            ->where('machine_id', $machineId)
            ->where('item_status', 'completed')
            ->pluck('id');

        if ($completedItemIds->isEmpty()) {
            return;
        }

        MachineInventorySlot::where('machine_id', $machineId)
            ->whereIn('work_order_item_id', $completedItemIds)
            ->update([
                'work_order_id' => null,
                'work_order_item_id' => null,
                'work_order_number' => null,
                'is_reserved' => false,
                'reserved_at' => null,
                'released_at' => now(),
            ]);
    }
}
