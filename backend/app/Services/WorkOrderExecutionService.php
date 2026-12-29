<?php

namespace App\Services;

use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use App\Mail\WorkOrderReadyMail;
use App\Services\WorkOrderInventoryService;
use App\Services\WorkOrderTelegramNotifier;
use App\Support\WorkOrderStepGenerator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class WorkOrderExecutionService
{
    /**
     * Initialize execution tracking for a work order.
     * - If items exist and each has a single process step: flat section_* steps_progress (invoice UI) + item queue.
     * - Else if items exist with multi-step process_steps: per-item summary (item_* in steps_progress).
     * - If no items: legacy flat steps from sections only.
     */
    public function initializeWorkOrderSteps(int $workOrderId): WorkOrder
    {
        $this->ensureExecutionColumns();

        $workOrder = DB::transaction(function () use ($workOrderId) {
            $workOrder = WorkOrder::lockForUpdate()->findOrFail($workOrderId);

            $currentStatus = trim((string) ($workOrder->execution_status ?? ''));
            if ($currentStatus === '') {
                $currentStatus = 'not_started';
            }

            if ($currentStatus !== 'not_started') {
                throw new \RuntimeException('تم بدء التنفيذ بالفعل');
            }

            $items = WorkOrderItem::where('work_order_id', $workOrderId)
                ->orderBy('sort_order')
                ->get();

            $useFlatWithItems = $items->isNotEmpty()
                && $items->every(fn (WorkOrderItem $i) => count($i->process_steps ?? []) === 1);

            if ($items->isNotEmpty()) {
                if ($useFlatWithItems) {
                    $stepsProgress = $this->buildLegacyStepsProgress($workOrder);

                    // جميع الخطوات تبدأ بحالة 'pending' (أحمر).
                    // المشغّل يمسح PR ليبدأ البند (يتحول أصفر)، ثم PD لإتمامه (يتحول أخضر).
                    foreach ($items as $item) {
                        $steps = $item->process_steps ?? [];
                        if (empty($steps)) {
                            continue;
                        }

                        $initialized = array_map(function ($step) {
                            return array_merge($step, [
                                'status'       => 'pending',
                                'completed_at' => null,
                                'completed_by' => null,
                            ]);
                        }, $steps);

                        $item->update([
                            'process_steps' => $initialized,
                            'started_at'    => null,
                            // item_status تُحدَّد لاحقاً بواسطة initializeItems
                        ]);
                    }
                } else {
                    // ── PER-ITEM TRACKING (multi-step items) ─────────────────
                    /** @var WorkOrderInventoryService $invMulti */
                    $invMulti = app(WorkOrderInventoryService::class);
                    foreach ($items as $item) {
                        $steps = $item->process_steps ?? [];
                        if (empty($steps)) {
                            continue;
                        }

                        $isAsm = WorkOrderInventoryService::isAssemblyPartItem($item);
                        $initialized = array_map(function ($step, $i) {
                            return array_merge($step, [
                                'status'       => 'pending',
                                'completed_at' => null,
                                'completed_by' => null,
                            ]);
                        }, $steps, array_keys($steps));

                        $item->update([
                            'process_steps' => $initialized,
                            'item_status'   => $isAsm ? 'waiting' : 'pending',
                            'started_at'    => null,
                        ]);
                    }

                    $invMulti->reconcileMultiStepWavesForWorkOrder($workOrderId);

                    $stepsProgress = WorkOrderItem::where('work_order_id', $workOrderId)
                        ->orderBy('sort_order')
                        ->get()
                        ->map(function (WorkOrderItem $it) {
                            $allDone = collect($it->process_steps ?? [])->every(fn ($s) => $s['status'] === 'completed');

                            return [
                                'id'         => 'item_'.$it->id,
                                'item_id'    => $it->id,
                                'item_name'  => $it->item_name,
                                'machine_id' => $it->machine_id,
                                'title'      => $it->item_name,
                                'status'     => $allDone ? 'completed' : ($it->item_status ?? 'in_progress'),
                                'steps'      => $it->process_steps ?? [],
                            ];
                        })->toArray();
                }
            } else {
                $stepsProgress = $this->buildLegacyStepsProgress($workOrder);
            }

            $workOrder->steps_progress       = $stepsProgress;
            $workOrder->execution_status     = 'in_progress';
            $workOrder->execution_started_at = now();
            if ($workOrder->status === 'confirmed') {
                $workOrder->status = 'in_production';
            }
            $workOrder->save();

            $workOrder->refresh();
            if (! $workOrder->items_initialized) {
                $this->initializeItems($workOrder);
                $workOrder->items_initialized = true;
                $this->ensureCollectorItem($workOrder->fresh());

                $refreshedItems = WorkOrderItem::where('work_order_id', $workOrder->id)
                    ->orderBy('sort_order')
                    ->get();

                if ($useFlatWithItems && $refreshedItems->isNotEmpty()) {
                    // جميع البنود تبدأ بحالة 'pending' (أحمر — بانتظار مسح PR من المشغّل).
                    // لا نضعها 'in_progress' تلقائياً؛ سيغيّرها transactionBeginPendingItemsOnMachine عند المسح.
                    $workOrder->refresh();
                    $workOrder->steps_progress = $this->buildLegacyStepsProgress($workOrder);
                } elseif ($refreshedItems->isNotEmpty() && ! $useFlatWithItems) {
                    $workOrder->steps_progress = $refreshedItems->map(function (WorkOrderItem $it) {
                        return [
                            'id'         => 'item_'.$it->id,
                            'item_id'    => $it->id,
                            'item_name'  => $it->item_name,
                            'machine_id' => $it->machine_id,
                            'title'      => $it->item_name,
                            'status'     => $it->item_status,
                            'steps'      => $it->process_steps ?? [],
                        ];
                    })->toArray();
                }

                WorkOrderItem::where('work_order_id', $workOrder->id)
                    ->whereIn('item_status', ['pending', 'waiting'])
                    ->update(['started_at' => null]);

                if ($useFlatWithItems) {
                    WorkOrderItem::where('work_order_id', $workOrder->id)
                        ->where('item_status', 'in_progress')
                        ->update(['started_at' => now()]);
                }

                $workOrder->save();
            }

            return $workOrder->fresh(['client', 'creator:id,name,email', 'productionSteps']);
        });

        app(WorkOrderTelegramNotifier::class)->notifyStarted($workOrder);

        return $workOrder;
    }

    /**
     * Complete one step.
     * - Per-item stepId format: "item_{itemId}_step_{originalStepId}"
     * - Legacy flat stepId: "start", "section_N"
     */
    public function completeWorkOrderStep(int $workOrderId, string $stepId): WorkOrder
    {
        $this->ensureExecutionColumns();

        return DB::transaction(function () use ($workOrderId, $stepId) {
            $workOrder     = WorkOrder::lockForUpdate()->findOrFail($workOrderId);
            $stepsProgress = is_array($workOrder->steps_progress) ? $workOrder->steps_progress : [];

            if (preg_match('/^item_(\d+)_step_(.+)$/', $stepId, $matches)) {
                $itemId     = (int) $matches[1];
                $itemStepId = $matches[2];

                $item = WorkOrderItem::where('id', $itemId)
                    ->where('work_order_id', $workOrderId)
                    ->lockForUpdate()
                    ->firstOrFail();

                /** @var WorkOrderInventoryService $invService */
                $invService = app(WorkOrderInventoryService::class);
                $invService->completeItemStep($item, $itemStepId);

                $allCompleted = WorkOrderItem::where('work_order_id', $workOrderId)
                    ->where('item_status', '!=', 'completed')
                    ->doesntExist();

                $executionStatus = $allCompleted ? 'completed' : 'in_progress';

                $freshItems = WorkOrderItem::where('work_order_id', $workOrderId)
                    ->orderBy('sort_order')
                    ->get();

                $newProgress = $freshItems->map(function (WorkOrderItem $it) {
                    $allDone = collect($it->process_steps ?? [])->every(fn ($s) => $s['status'] === 'completed');

                    return [
                        'id'         => 'item_'.$it->id,
                        'item_id'    => $it->id,
                        'item_name'  => $it->item_name,
                        'machine_id' => $it->machine_id,
                        'title'      => $it->item_name,
                        'status'     => $allDone ? 'completed' : 'in_progress',
                        'steps'      => $it->process_steps ?? [],
                    ];
                })->toArray();

                $workOrder->update([
                    'steps_progress'   => $newProgress,
                    'execution_status' => $executionStatus,
                ]);

                return $workOrder->fresh(['client', 'creator:id,name,email', 'productionSteps']);
            }

            return $this->completeLegacyStep($workOrder, $stepId, $stepsProgress);
        });
    }

    private function buildLegacyStepsProgress(WorkOrder $workOrder): array
    {
        $generated = WorkOrderStepGenerator::generateWorkOrderSteps($workOrder);
        $result    = [];
        foreach ($generated as $index => $step) {
            $result[] = [
                'id'          => (string) $step['id'],
                'title'       => (string) $step['title'],
                'status'      => $index === 0 ? 'available' : 'pending',
                'completedAt' => null,
            ];
        }

        return $result;
    }

    private function completeLegacyStep(WorkOrder $workOrder, string $stepId, array $stepsProgress): WorkOrder
    {
        if (count($stepsProgress) === 0) {
            throw new \RuntimeException('لا توجد خطوات متاحة لهذا الأمر');
        }

        if ($stepId === 'collector') {
            throw new \RuntimeException('أكمل خطوة المجمّع بمسح الباركود في خانة التسليم النهائي.');
        }

        $targetIndex = null;
        foreach ($stepsProgress as $index => $step) {
            if ((string) ($step['id'] ?? '') === $stepId) {
                $targetIndex = $index;
                break;
            }
        }

        if ($targetIndex === null) {
            throw new \RuntimeException('الخطوة غير موجودة');
        }

        $targetStatus = (string) ($stepsProgress[$targetIndex]['status'] ?? 'pending');
        if ($targetStatus !== 'available') {
            throw new \RuntimeException('لا يمكن إتمام هذه الخطوة الآن');
        }

        $stepsProgress[$targetIndex]['status']      = 'completed';
        $stepsProgress[$targetIndex]['completedAt'] = now()->toISOString();

        $nextIndex = $targetIndex + 1;
        if (isset($stepsProgress[$nextIndex])) {
            $stepsProgress[$nextIndex]['status'] = 'available';
        }
        $workOrder->execution_status = 'in_progress';

        $workOrder->steps_progress = $stepsProgress;
        $workOrder->save();

        $this->syncWorkOrderItemsWithLegacySectionStep((int) $workOrder->id, $stepId);
        $this->ensureExecutionCompletedAndNotifyReadyForPickup((int) $workOrder->id);
        $workOrder->refresh();

        if (($workOrder->execution_status ?? '') === 'completed') {
            $completedId = (int) $workOrder->id;
            DB::afterCommit(static function () use ($completedId) {
                \App\Support\HpDfeImpressionsSync::afterResponse($completedId);
            });
        }

        return $workOrder->fresh(['client', 'creator:id,name,email', 'productionSteps']);
    }

    /**
     * When completing a flat section_* step, mirror completion onto work_order_items by sort_order.
     */
    private function syncWorkOrderItemsWithLegacySectionStep(int $workOrderId, string $stepId): void
    {
        $itemIndex = $this->getLegacyFlatItemIndexFromStepId($stepId);
        if ($itemIndex === null) {
            return;
        }

        $orderedItems = WorkOrderItem::where('work_order_id', $workOrderId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $item = $orderedItems->get($itemIndex);
        if (! $item) {
            return;
        }

        $stageItems = collect([$item]);
        $lane = WorkOrderInventoryService::manualFileLaneKey($item);
        if ($lane !== null) {
            $stage = WorkOrderInventoryService::itemStageKey($item);
            $stageItems = WorkOrderItem::where('work_order_id', $workOrderId)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->filter(function (WorkOrderItem $candidate) use ($lane, $stage) {
                    return WorkOrderInventoryService::manualFileLaneKey($candidate) === $lane
                        && WorkOrderInventoryService::itemStageKey($candidate) === $stage;
                })
                ->values();
        }

        foreach ($stageItems as $stageItem) {
            $ps = $stageItem->process_steps ?? [];
            if (isset($ps[0])) {
                $ps[0]['status']       = 'completed';
                $ps[0]['completed_at'] = now()->toISOString();
                $ps[0]['completed_by'] = auth()->user()->name ?? null;
            }
            $stageItem->update([
                'process_steps' => $ps,
                'item_status'     => 'completed',
                'completed_at'    => now(),
            ]);
        }

        /** @var WorkOrderInventoryService $inv */
        $inv = app(WorkOrderInventoryService::class);
        $unlocked = $inv->tryUnlockNextSlotAfterItemCompleted($stageItems->last()->fresh());

        foreach ($unlocked as $row) {
            $nextId = (int) ($row['id'] ?? 0);
            if ($nextId <= 0) {
                continue;
            }
            $next = WorkOrderItem::where('work_order_id', $workOrderId)->find($nextId);
            if (! $next || $next->item_status !== 'pending') {
                continue;
            }
            $nps = $next->process_steps ?? [];
            if (isset($nps[0])) {
                $nps[0]['status'] = 'available';
            }
            $next->update([
                'process_steps' => $nps,
                'item_status'   => 'in_progress',
                'started_at'    => now(),
            ]);
        }

        $this->tryUnlockCollectorIfReady($workOrderId);
    }

    /**
     * section_N matches the Nth production row in the same order as WorkOrderStepGenerator (بدأ التنفيذ ثم بند لكل جزء).
     */
    private function getLegacyFlatItemIndexFromStepId(string $stepId): ?int
    {
        if ($stepId === 'start') {
            return null;
        }
        if (preg_match('/^section_(\d+)$/', $stepId, $m)) {
            return (int) $m[1] - 1;
        }

        return null;
    }

    private function ensureExecutionColumns(): void
    {
        if (! Schema::hasColumns('work_orders', ['steps_progress', 'execution_status', 'execution_started_at'])) {
            throw new \RuntimeException('تحديث قاعدة البيانات مطلوب لتتبع التنفيذ. يرجى تشغيل php artisan migrate');
        }
    }

    /**
     * Assign barcode tokens and set item statuses (pending / waiting).
     */
    private function initializeItems(WorkOrder $workOrder): void
    {
        DB::transaction(function () use ($workOrder) {
            $items = WorkOrderItem::where('work_order_id', $workOrder->id)
                ->orderBy('sort_order')
                ->lockForUpdate()
                ->get();

            if ($items->isEmpty()) {
                return;
            }

            $reservations = is_array($workOrder->product_slot_reservations)
                ? $workOrder->product_slot_reservations
                : [];

            $products = $reservations['products'] ?? [];

            $chainedItemIds = [];

            foreach ($products as $productReservation) {
                $steps = $productReservation['steps'] ?? [];
                $stepItemIds = array_values(array_filter(array_column($steps, 'item_id')));

                if (empty($stepItemIds)) {
                    continue;
                }

                $bySortOrder = [];
                foreach ($stepItemIds as $itemId) {
                    $item = $items->firstWhere('id', (int) $itemId);
                    if (! $item) {
                        continue;
                    }
                    $so = (int) $item->sort_order;
                    if (! isset($bySortOrder[$so])) {
                        $bySortOrder[$so] = [];
                    }
                    $bySortOrder[$so][] = $item;
                }
                ksort($bySortOrder, SORT_NUMERIC);
                $orderKeys = array_keys($bySortOrder);
                $firstOrder = $orderKeys[0] ?? null;

                foreach ($bySortOrder as $slotOrder => $slotItems) {
                    foreach ($slotItems as $item) {
                        $chainedItemIds[] = (int) $item->id;

                        if (WorkOrderInventoryService::isAssemblyPartItem($item)) {
                            $item->item_status = 'waiting';
                        } elseif ($firstOrder !== null && (int) $slotOrder === (int) $firstOrder) {
                            $item->item_status = 'pending';
                        } else {
                            $item->item_status = 'waiting';
                        }
                        $item->unlocked_by_item_id = null;

                        $item->save();
                    }
                }
            }

            // حساب أدنى sort_order لكل مسار (lane) على حدة حتى تبدأ كل المنتجات فوراً.
            $laneMinOrders = [];
            $firstFileStage = [];
            foreach ($items as $item) {
                if (WorkOrderInventoryService::isAssemblyPartItem($item)) {
                    continue;
                }
                if (WorkOrderInventoryService::isQualityControlPartItem($item)) {
                    continue;
                }
                $fileLane = WorkOrderInventoryService::manualFileLaneKey($item);
                if ($fileLane !== null) {
                    $so = (int) $item->sort_order;
                    if (! isset($firstFileStage[$fileLane]) || $so < $firstFileStage[$fileLane]['sort']) {
                        $firstFileStage[$fileLane] = [
                            'sort' => $so,
                            'stage' => WorkOrderInventoryService::itemStageKey($item),
                        ];
                    }
                    continue;
                }
                $lk = WorkOrderInventoryService::itemProductionLaneKey($item);
                $so = (int) $item->sort_order;
                if (! isset($laneMinOrders[$lk]) || $so < $laneMinOrders[$lk]) {
                    $laneMinOrders[$lk] = $so;
                }
            }

            // حساب أول sort_order للبنود البسيطة (بدون شرطة «—» في الاسم = مسار يدوي بسيط).
            // البنود البسيطة تُشكّل خطاً تسلسلياً عالمياً واحداً بدلاً من مسارات مستقلة.
            $firstSimpleSortOrder = null;
            foreach ($items as $item) {
                if (in_array($item->id, $chainedItemIds, true)) {
                    continue;
                }
                if (WorkOrderInventoryService::isAssemblyPartItem($item)) {
                    continue;
                }
                if (WorkOrderInventoryService::isQualityControlPartItem($item)) {
                    continue;
                }
                if (WorkOrderItem::isCollectorItem($item)) {
                    continue;
                }
                if (WorkOrderInventoryService::manualFileLaneKey($item) !== null) {
                    continue; // ملف يدوي: مساره مستقل عن الخط التسلسلي العام
                }
                if (WorkOrderInventoryService::itemProductionProductPrefix($item) !== null) {
                    continue; // بند ذو منتج كامل — يتبع منطق المسارات
                }
                $so = (int) $item->sort_order;
                if ($firstSimpleSortOrder === null || $so < $firstSimpleSortOrder) {
                    $firstSimpleSortOrder = $so;
                }
            }

            foreach ($items as $item) {
                if (in_array($item->id, $chainedItemIds, true)) {
                    continue;
                }
                $isAsm = WorkOrderInventoryService::isAssemblyPartItem($item);
                if ($isAsm) {
                    $item->item_status = 'waiting';
                } else {
                    $fileLane = WorkOrderInventoryService::manualFileLaneKey($item);
                    $prefix = WorkOrderInventoryService::itemProductionProductPrefix($item);
                    $so     = (int) $item->sort_order;
                    if ($fileLane !== null) {
                        $item->item_status = (($firstFileStage[$fileLane]['stage'] ?? null) === WorkOrderInventoryService::itemStageKey($item))
                            ? 'pending'
                            : 'waiting';
                    } elseif ($prefix === null) {
                        // بند بسيط: يُفتح فقط إذا كان الأول في الخط التسلسلي العام
                        $item->item_status = ($firstSimpleSortOrder !== null && $so === $firstSimpleSortOrder)
                            ? 'pending'
                            : 'waiting';
                    } else {
                        // بند منتج كامل: يتبع منطق المسار الخاص به
                        $lk              = WorkOrderInventoryService::itemProductionLaneKey($item);
                        $isFirstInLane   = isset($laneMinOrders[$lk]) && $so === $laneMinOrders[$lk];
                        $item->item_status = $isFirstInLane ? 'pending' : 'waiting';
                    }
                }
                $item->unlocked_by_item_id = null;
                $item->save();
            }
        });

        if (Schema::hasColumns('work_orders', ['execution_barcode_start', 'execution_barcode_done'])) {
            WorkOrderItemBarcodeService::assignExecutionBarcodes($workOrder->fresh());
        }
    }

    /**
     * يصحّح انتظار/جاهزية مسارات الملفات المفتوحة من غير ما يلمس بند جاري أو مكتمل.
     */
    public function resequenceManualFileLanes(WorkOrder $workOrder): void
    {
        if (($workOrder->execution_status ?? '') !== 'in_progress') {
            return;
        }

        $items = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $lanes = [];
        foreach ($items as $item) {
            $lane = WorkOrderInventoryService::manualFileLaneKey($item);
            if ($lane === null) {
                continue;
            }
            $lanes[$lane][] = $item;
        }

        foreach ($lanes as $laneItems) {
            $stages = [];
            foreach ($laneItems as $item) {
                $stage = WorkOrderInventoryService::itemStageKey($item);
                $stages[$stage][] = $item;
            }

            uasort($stages, function (array $a, array $b) {
                $ao = min(array_map(fn (WorkOrderItem $item) => (int) $item->sort_order, $a));
                $bo = min(array_map(fn (WorkOrderItem $item) => (int) $item->sort_order, $b));

                return $ao <=> $bo;
            });

            $currentStageOpen = false;
            foreach ($stages as $stageItems) {
                $stageDone = true;
                foreach ($stageItems as $item) {
                    if ($item->item_status !== 'completed') {
                        $stageDone = false;
                        break;
                    }
                }
                if ($stageDone) {
                    continue;
                }

                foreach ($stageItems as $item) {
                    if (in_array($item->item_status, ['completed', 'in_progress'], true)) {
                        continue;
                    }
                    $next = $currentStageOpen ? 'waiting' : 'pending';
                    if ($item->item_status !== $next) {
                        $item->item_status = $next;
                        $item->save();
                    }
                }
                $currentStageOpen = true;
            }
        }
    }

    /**
     * When every non-collector work_order_item is completed, unlock the final collector item (pending).
     */
    public function tryUnlockCollectorIfReady(int $workOrderId): void
    {
        if (! Schema::hasColumn('work_order_items', 'is_collector')) {
            return;
        }

        $allProductionDone = ! WorkOrderItem::where('work_order_id', $workOrderId)
            ->where('is_collector', false)
            ->where('item_status', '!=', 'completed')
            ->exists();

        if (! $allProductionDone) {
            return;
        }

        WorkOrderItem::where('work_order_id', $workOrderId)
            ->where('is_collector', true)
            ->where('item_status', 'waiting')
            ->update(['item_status' => 'pending']);
    }

    /**
     * Finalize work order and execution after the collector work_order_item is fully completed.
     */
    public function finalizeWorkOrderAfterCollector(WorkOrderItem $item): void
    {
        if (! Schema::hasColumn('work_order_items', 'is_collector') || ! $item->is_collector) {
            return;
        }

        $finalized = false;

        DB::transaction(function () use ($item, &$finalized) {
            $wo = WorkOrder::lockForUpdate()->find((int) $item->work_order_id);
            if (! $wo) {
                return;
            }
            if (($wo->execution_status ?? '') === 'completed') {
                return;
            }

            $wo->execution_status = 'completed';
            if (in_array($wo->status, ['confirmed', 'in_production', 'completed'], true)) {
                $wo->status = 'completed';
            }
            $this->mergeCollectorStepIntoProgress($wo, true, $item);
            $wo->save();

            app(WorkOrderInventoryService::class)->releaseMachineAndMainSlotsForDelivery((int) $item->work_order_id);
            $finalized = true;
        });

        if ($finalized) {
            $woFresh = WorkOrder::with('client')->find((int) $item->work_order_id);
            if ($woFresh) {
                app(WorkOrderTelegramNotifier::class)->notifyCompleted($woFresh);
                $this->queueWorkOrderReadyMail($woFresh);
                \App\Support\HpDfeImpressionsSync::afterResponse((int) $woFresh->id);
            }
        }
    }

    /**
     * Called after any work-order item completes (via DB::afterCommit).
     * If ALL non-collector production items are done:
     * - mark the work order ready / completed for notifications
     * - free machine shelves so they can take new work
     * - KEEP main inventory (مخزن التسليم) reserved until PD delivery handoff
     */
    public function ensureExecutionCompletedAndNotifyReadyForPickup(int $woId): void
    {
        $anyIncomplete = WorkOrderItem::where('work_order_id', $woId)
            ->where('is_collector', false)
            ->get()
            ->contains(static fn (WorkOrderItem $i) =>
                $i->item_status !== 'completed'
                && ! WorkOrderInventoryService::isQualityControlPartItem($i)
            );

        if ($anyIncomplete) {
            return;
        }

        $finalized = false;

        DB::transaction(function () use ($woId, &$finalized) {
            $wo = WorkOrder::lockForUpdate()->find($woId);
            if (! $wo) {
                return;
            }
            if (($wo->execution_status ?? '') === 'completed') {
                // Still ensure machine shelves are free; never drop مخزن التسليم here.
                app(WorkOrderInventoryService::class)->releaseMachineSlotsAfterProduction($woId);
                $this->ensureCollectorItem($wo);
                $this->tryUnlockCollectorIfReady($woId);

                return;
            }

            $wo->execution_status = 'completed';
            if (in_array($wo->status, ['confirmed', 'in_production', 'completed'], true)) {
                $wo->status = 'completed';
            }
            $wo->save();

            // Free machines only — مخزن التسليم stays occupied until delivery PD scan.
            app(WorkOrderInventoryService::class)->releaseMachineSlotsAfterProduction($woId);
            $this->ensureCollectorItem($wo->fresh());
            $this->tryUnlockCollectorIfReady($woId);
            $finalized = true;
        });

        if ($finalized) {
            $woFresh = WorkOrder::with('client')->find($woId);
            if ($woFresh) {
                app(WorkOrderTelegramNotifier::class)->notifyCompleted($woFresh);
                $this->queueWorkOrderReadyMail($woFresh);
                \App\Support\HpDfeImpressionsSync::afterResponse((int) $woFresh->id);
            }
        }
    }

    /**
     * تسجيل تسليم مخزن التسليم: إكمال المجمّع، تحرير الرف والخانات، وتعليم الأمر مسلَّماً.
     */
    public function confirmDeliveryHandoff(WorkOrder $workOrder): void
    {
        $incomplete = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('item_status', '!=', 'completed')
            ->get()
            ->first(static fn (WorkOrderItem $item) =>
                ! WorkOrderInventoryService::isQualityControlPartItem($item)
                && ! WorkOrderItem::isCollectorItem($item)
            );

        if ($incomplete) {
            throw new \RuntimeException('لم يكتمل تنفيذ أمر الشغل بعد على الماكينات — أكمل جميع مراحل الإنتاج أولاً ثم أكّد التسليم.');
        }

        DB::transaction(function () use ($workOrder) {
            $wo = WorkOrder::lockForUpdate()->find($workOrder->id);
            if (! $wo) {
                throw new \RuntimeException('أمر الشغل غير موجود');
            }
            if ($wo->delivery_handoff_scanned_at) {
                throw new \RuntimeException('تم تسجيل التسليم مسبقاً');
            }

            app(WorkOrderInventoryService::class)->completeQualityControlItemsForWorkOrder((int) $wo->id);

            if (Schema::hasColumn('work_order_items', 'is_collector')) {
                WorkOrderItem::where('work_order_id', $wo->id)
                    ->where('is_collector', true)
                    ->whereIn('item_status', ['waiting', 'pending', 'in_progress'])
                    ->update([
                        'item_status' => 'completed',
                        'completed_at' => now(),
                    ]);
            }

            $wo->delivery_handoff_scanned_at = now();

            if ($wo->main_stand_cell_id && Schema::hasTable('inventory_stand_cells')) {
                $cell = \App\Models\InventoryStandCell::lockForUpdate()->find($wo->main_stand_cell_id);
                if ($cell) {
                    $cell->release();
                }
            }
            $wo->main_stand_cell_id = null;
            $wo->execution_status = 'completed';
            if (in_array($wo->status, ['confirmed', 'in_production', 'completed'], true)) {
                $wo->status = 'completed';
            }
            $wo->save();

            app(WorkOrderInventoryService::class)->releaseMachineAndMainSlotsForDelivery((int) $wo->id);

            $handoffWoId = (int) $wo->id;
            DB::afterCommit(function () use ($handoffWoId): void {
                $this->queueDeliveryThankYouMail(WorkOrder::with('client')->find($handoffWoId));
            });
        });
    }

    private function queueDeliveryThankYouMail(?WorkOrder $workOrder): void
    {
        if (! config('services.work_order_thank_you.enabled', true)) {
            return;
        }
        if (! $workOrder || $workOrder->delivery_handoff_scanned_at === null) {
            return;
        }

        $client = $workOrder->client;
        if (! $client?->email || trim((string) $client->email) === '') {
            return;
        }

        $addr = trim((string) $client->email);
        if (! filter_var($addr, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        try {
            Mail::to($addr)->queue(new \App\Mail\WorkOrderThankYouMail($workOrder));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Work order delivery thank-you email failed', [
                'work_order_id' => $workOrder->id,
                'client_id' => $client->id,
                'message' => $e->getMessage(),
            ]);
        }
    }

    public function ensureCollectorItem(WorkOrder $workOrder): void
    {
        if (! Schema::hasColumn('work_order_items', 'is_collector')) {
            return;
        }

        $hasProd = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('is_collector', false)
            ->exists();
        if (! $hasProd) {
            return;
        }

        $exists = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('is_collector', true)
            ->exists();
        if ($exists) {
            return;
        }

        $maxSortOrder = (int) (WorkOrderItem::where('work_order_id', $workOrder->id)
            ->where('is_collector', false)
            ->max('sort_order') ?? 0);

        $collector = WorkOrderItem::create([
            'work_order_id'    => $workOrder->id,
            'machine_id'       => null,
            'printer_group_id' => null,
            'item_name'        => 'المجمّع — التسليم النهائي',
            'quantity'         => 1,
            'process_steps'    => [
                [
                    'id'           => 'step_1',
                    'name'         => 'استلام جميع الأجزاء وتسليمها للستاند',
                    'status'       => 'pending',
                    'completed_at' => null,
                ],
            ],
            'item_status'   => 'waiting',
            'sort_order'    => $maxSortOrder + 1,
            'is_collector'  => true,
        ]);

        WorkOrderItemBarcodeService::generateTokens($collector);

        try {
            app(WorkOrderItemIdentityService::class)->syncWorkOrder($workOrder);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Collector identity sync failed', [
                'work_order_id' => $workOrder->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function mergeCollectorStepIntoProgress(WorkOrder $wo, bool $completed, WorkOrderItem $collectorItem): void
    {
        if (! $this->hasProgressColumn($wo)) {
            return;
        }

        $steps = is_array($wo->steps_progress) ? $wo->steps_progress : [];
        if ($steps === []) {
            return;
        }

        $collectorKey = 'item_'.$collectorItem->id;
        $changed     = false;
        foreach ($steps as $i => $step) {
            if (! is_array($step)) {
                continue;
            }
            $sid = (string) ($step['id'] ?? '');
            if ($sid !== 'collector' && $sid !== $collectorKey) {
                continue;
            }
            if ($completed) {
                if ($sid === 'collector') {
                    $steps[$i]['status'] = 'completed';
                    $steps[$i]['completedAt'] = now()->toIso8601String();
                } else {
                    $steps[$i]['status'] = 'completed';
                }
            }
            $changed = true;
            break;
        }

        if ($changed) {
            $wo->steps_progress = $steps;
        }
    }

    private function hasProgressColumn(WorkOrder $wo): bool
    {
        return Schema::hasColumns('work_orders', ['steps_progress']);
    }

    private function queueWorkOrderReadyMail(WorkOrder $workOrder): void
    {
        $workOrder->loadMissing(['client', 'workOrderItems']);
        $email = $workOrder->client?->email;
        if (! is_string($email) || trim($email) === '') {
            return;
        }

        Mail::to(trim($email))->queue(new WorkOrderReadyMail($workOrder));
    }
}
