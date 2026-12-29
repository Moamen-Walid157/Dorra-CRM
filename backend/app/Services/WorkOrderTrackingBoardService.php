<?php

namespace App\Services;

use App\Models\Product;
use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Collection;

/**
 * يبني لوحة تتبع أوامر الشغل: قائمة خفيفة للأوامر، وشجرة لكل أمر
 * (منتج ← أجزاء ← مراحل) مع لون كل دايرة محسوباً من حالة البند.
 *
 * ألوان الدواير:
 *  done        أخضر  المرحلة خلصت
 *  running     أصفر  المرحلة جاري تنفيذها
 *  ready       أحمر  المرحلة جاهزة ودورها جه
 *  not_reached رمادي المرحلة لسه ما جاش دورها أو الأمر ما بدأش
 */
class WorkOrderTrackingBoardService
{
    private const PRICE_LABEL_PATTERN = '/^(سعر|إجمالي|تسعير)|سعر الوحدة|كلكة/u';

    public function __construct(private readonly WorkOrderItemIdentityService $identity)
    {
    }

    /**
     * @param  Collection<int, WorkOrder>  $orders
     * @return list<array<string, mixed>>
     */
    public function summarize(Collection $orders): array
    {
        if ($orders->isEmpty()) {
            return [];
        }

        $itemsByOrder = WorkOrderItem::query()
            ->whereIn('work_order_id', $orders->pluck('id')->all())
            ->get([
                'id', 'work_order_id', 'item_status', 'is_collector', 'is_section_header',
                'product_id', 'part_label', 'stage_label',
            ])
            ->groupBy('work_order_id');

        return $orders->map(function (WorkOrder $order) use ($itemsByOrder) {
            $items = WorkOrderItem::withoutDuplicateSectionRows($itemsByOrder->get($order->id) ?? collect())
                ->filter(fn (WorkOrderItem $item) => ! $this->isHeader($item))
                ->values();
            $units = $this->mergeDuplicateStages($items);
            $total = count($units);
            $done = count(array_filter(
                $units,
                fn (array $unit) => collect($unit['items'])->every(fn (WorkOrderItem $i) => $i->item_status === 'completed')
            ));

            $summary = $this->orderSummary($order);
            $summary['board_status'] = $this->statusFromProgress($order, $total, $done);

            return $summary + [
                'stages_total' => $total,
                'stages_done' => $done,
                'progress_pct' => $total > 0 ? (int) round($done * 100 / $total) : 0,
            ];
        })->values()->all();
    }

    /**
     * @param  Collection<int, WorkOrder>  $orders
     * @return list<array<string, mixed>>
     */
    public function trees(Collection $orders): array
    {
        if ($orders->isEmpty()) {
            return [];
        }

        $orders->each(fn (WorkOrder $order) => $order->loadMissing(['client:id,name,company']));
        $itemsByOrder = $this->loadBoardItems($orders);

        $synced = false;
        $inventory = app(WorkOrderInventoryService::class);
        foreach ($orders as $order) {
            $items = $itemsByOrder->get($order->id) ?? collect();
            if ($this->needsIdentitySync($items)) {
                $this->identity->syncWorkOrder($order);
                $synced = true;
            }
            if ($inventory->dropDuplicateManualSectionItems($order) > 0) {
                $synced = true;
            }
        }

        if ($synced) {
            $itemsByOrder = $this->loadBoardItems($orders);
        }

        $productNames = $this->productNames($itemsByOrder->flatten(1));

        return $orders->map(function (WorkOrder $order) use ($itemsByOrder, $productNames) {
            $items = WorkOrderItem::withoutDuplicateSectionRows($itemsByOrder->get($order->id) ?? collect())
                ->filter(fn (WorkOrderItem $item) => ! $this->isHeader($item))
                ->values();

            return $this->buildTree($order, $items, $productNames);
        })->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function tree(WorkOrder $order): array
    {
        return $this->trees(collect([$order]))[0] ?? $this->orderSummary($order);
    }

    /**
     * @param  Collection<int, WorkOrderItem>  $items
     * @param  array<int, string>  $productNames
     * @return array<string, mixed>
     */
    private function buildTree(WorkOrder $order, Collection $items, array $productNames): array
    {
        $started = ($order->execution_status ?? 'not_started') !== 'not_started'
            && ($order->execution_status ?? '') !== '';

        $sections = is_array($order->sections) ? $order->sections : [];

        $groups = [];
        $collector = null;
        $manualIndex = 0;
        $openManualKey = null;

        foreach ($this->mergeDuplicateStages($items) as $unit) {
            /** @var WorkOrderItem $item */
            $item = $unit['item'];
            if (WorkOrderItem::isCollectorItem($item)) {
                $collector = $unit;
                continue;
            }

            $fileLane = WorkOrderInventoryService::manualFileLaneKey($item);
            if ($fileLane !== null) {
                // كل ملف شغل أيتم مستقل بمساره، حتى لو الاسم اتكرر في نفس الأمر.
                $key = $fileLane;
                $openManualKey = null;
            } elseif ($item->product_id) {
                $key = 'p'.$item->product_id.'-'.(int) ($item->product_line ?? 0);
                $openManualKey = null;
            } else {
                // الأقسام اليدوية المتتالية بلا ملف (طباعة ثم خدمات مثلاً) تظهر كسطر واحد بمراحله.
                if ($openManualKey === null) {
                    $manualIndex++;
                    $openManualKey = 'm'.$manualIndex;
                }
                $key = $openManualKey;
            }

            if (! isset($groups[$key])) {
                $groups[$key] = [
                    'key' => $key,
                    'product_id' => $item->product_id ? (int) $item->product_id : null,
                    'units' => [],
                ];
            }
            $groups[$key]['units'][] = $unit;
        }

        $products = [];
        foreach ($groups as $group) {
            $products[] = $this->buildProduct($group, $started, $sections, $productNames, $order);
        }

        $delivery = null;
        if ($collector) {
            $delivery = $this->stagePayload($collector, $started, $sections, $order);
            $delivery['label'] = 'التسليم';
            if ($order->delivery_handoff_scanned_at) {
                $delivery['state'] = 'done';
            }
        }

        $allStages = collect($products)->flatMap(fn ($p) => collect($p['parts'])->flatMap(fn ($part) => $part['stages'])
            ->merge($p['assembly'])
            ->merge($p['quality']));
        if ($delivery) {
            $allStages->push($delivery);
        }
        $total = $allStages->count();
        $done = $allStages->where('state', 'done')->count();

        $summary = $this->orderSummary($order);
        $summary['board_status'] = $this->statusFromProgress($order, $total, $done);

        return $summary + [
            'stages_total' => $total,
            'stages_done' => $done,
            'progress_pct' => $total > 0 ? (int) round($done * 100 / $total) : 0,
            'products' => $products,
            'delivery' => $delivery,
            'delivered_at' => optional($order->delivery_handoff_scanned_at)->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function orderSummary(WorkOrder $order): array
    {
        return [
            'id' => (int) $order->id,
            'invoice_number' => $order->invoice_number,
            'barcode_value' => $order->barcode_value,
            'client_name' => $order->client?->name ?: ($order->client?->company ?: '—'),
            'delivery_date' => optional($order->delivery_date)->toDateString(),
            'status' => $order->status,
            'execution_status' => $order->execution_status ?: 'not_started',
            'execution_started_at' => optional($order->execution_started_at)->toIso8601String(),
            'created_at' => optional($order->created_at)->toIso8601String(),
            'has_pdf' => ! empty($order->pdf_file_path),
            'board_status' => $this->boardStatus($order),
        ];
    }

    private function boardStatus(WorkOrder $order): string
    {
        return $this->statusFromProgress($order, 0, 0);
    }

    /**
     * حالة الأمر تُحسب من الدواير الظاهرة، حتى لا يظهر «مكتمل» والأمر لسه فيه مرحلة مفتوحة.
     */
    private function statusFromProgress(WorkOrder $order, int $total, int $done): string
    {
        if ($total > 0 && $done >= $total) {
            return 'completed';
        }
        if ($total === 0 && (($order->execution_status ?: '') === 'completed' || $order->status === 'completed')) {
            return 'completed';
        }

        $execution = $order->execution_status ?: 'not_started';
        $started = $execution !== 'not_started' && $execution !== '';
        if (! $started) {
            return 'not_started';
        }
        if ($order->execution_started_at && $order->execution_started_at->diffInMinutes(now()) >= 60) {
            return 'overdue';
        }

        return 'in_progress';
    }

    /**
     * بعض الأوامر القديمة فيها بندان لنفس المرحلة: بند القسم وبند «القسم — الملف».
     * ندمجهما في دايرة واحدة لا تكتمل إلا باكتمال البندين.
     *
     * @param  Collection<int, WorkOrderItem>  $items
     * @return list<array{item: WorkOrderItem, items: list<WorkOrderItem>}>
     */
    private function mergeDuplicateStages(Collection $items): array
    {
        $units = [];
        $indexByKey = [];

        foreach ($items as $item) {
            $key = null;
            if (! $item->product_id && ! WorkOrderItem::isCollectorItem($item) && $item->stage_label) {
                $file = WorkOrderInventoryService::manualFileNameFromItem($item) ?? '';
                $key = mb_strtolower(trim((string) $item->stage_label).'|'.trim((string) ($item->part_label ?? '')).'|'.$file, 'UTF-8');
            }

            if ($key !== null && isset($indexByKey[$key])) {
                $units[$indexByKey[$key]]['items'][] = $item;
                continue;
            }

            if ($key !== null) {
                $indexByKey[$key] = count($units);
            }
            $units[] = ['item' => $item, 'items' => [$item]];
        }

        return $units;
    }

    /**
     * @param  array{key: string, product_id: int|null, units: list<array{item: WorkOrderItem, items: list<WorkOrderItem>}>}  $group
     * @param  array<int, string>  $productNames
     * @param  array<int, mixed>  $sections
     * @return array<string, mixed>
     */
    private function buildProduct(array $group, bool $started, array $sections, array $productNames, WorkOrder $order): array
    {
        $units = $group['units'];
        $items = collect($units)->map(fn ($unit) => $unit['item']);
        $productId = $group['product_id'];

        $parts = [];
        $assembly = [];
        $quality = [];

        foreach ($units as $unit) {
            $item = $unit['item'];
            $stage = $this->stagePayload($unit, $started, $sections, $order);

            if ($productId && WorkOrderInventoryService::isQualityControlPartItem($item)) {
                $quality[] = $stage;
                continue;
            }
            if ($productId && ($item->is_assembly || WorkOrderInventoryService::isAssemblyPartItem($item))) {
                $assembly[] = $stage;
                continue;
            }

            $partKey = $productId ? 'part-'.(int) ($item->part_index ?? 0) : 'single';
            if (! isset($parts[$partKey])) {
                $parts[$partKey] = [
                    'key' => $partKey,
                    'part_index' => $productId ? (int) ($item->part_index ?? 0) : null,
                    'label' => $productId ? ($item->part_label ?: 'جزء') : null,
                    'stages' => [],
                ];
            }
            $parts[$partKey]['stages'][] = $stage;
        }

        $sortStages = function (array $stages): array {
            usort($stages, function ($a, $b) {
                $ao = $a['pipeline_stage'] ?? $a['sort_order'];
                $bo = $b['pipeline_stage'] ?? $b['sort_order'];

                return $ao <=> $bo ?: $a['item_id'] <=> $b['item_id'];
            });

            return $stages;
        };

        $parts = array_values($parts);
        usort($parts, fn ($a, $b) => ($a['part_index'] ?? 0) <=> ($b['part_index'] ?? 0));
        foreach ($parts as $i => $part) {
            $parts[$i]['stages'] = $sortStages($part['stages']);
        }

        $first = $items->first();
        $allItems = collect($units)->flatMap(fn ($unit) => $unit['items']);
        $quantityItem = $allItems->first(function (WorkOrderItem $item) {
            return str_contains((string) $item->item_name, ' — ')
                && WorkOrderInventoryService::manualFileNameFromItem($item) !== null;
        }) ?? $first;
        if ($productId) {
            $name = $productNames[$productId] ?? $this->productPrefix((string) $first->item_name) ?? 'منتج';
            $fileLabel = null;
        } else {
            $fileLabel = $this->manualFileName($items);
            $name = $fileLabel ?: $this->manualItemName($items);
        }

        return [
            'key' => $group['key'],
            'product_id' => $productId,
            'name' => $name,
            'quantity' => (int) ($quantityItem->quantity ?? 1),
            'file_label' => $fileLabel,
            'parts' => $parts,
            'assembly' => $sortStages($assembly),
            'quality' => $sortStages($quality),
        ];
    }

    /**
     * @param  array{item: WorkOrderItem, items: list<WorkOrderItem>}  $unit
     * @param  array<int, mixed>  $sections
     * @return array<string, mixed>
     */
    private function stagePayload(array $unit, bool $started, array $sections, WorkOrder $order): array
    {
        $item = $unit['item'];
        $states = array_map(fn (WorkOrderItem $i) => $this->circleState($i, $started), $unit['items']);
        $state = 'done';
        foreach (['running', 'ready', 'not_reached', 'done'] as $candidate) {
            if (in_array($candidate, $states, true)) {
                $state = $candidate;
                break;
            }
        }

        // البند المعروض في التفاصيل هو البند الذي عليه الدور الآن.
        $active = $item;
        foreach ($unit['items'] as $candidate) {
            if ($candidate->item_status !== 'completed') {
                $active = $candidate;
                break;
            }
        }
        $item = $active;

        $sortOrder = min(array_map(fn (WorkOrderItem $stageItem) => (int) $stageItem->sort_order, $unit['items']));
        $pipelineStages = array_values(array_filter(
            array_map(fn (WorkOrderItem $stageItem) => $stageItem->pipeline_stage, $unit['items']),
            fn ($value) => $value !== null
        ));

        return [
            'item_id' => (int) $item->id,
            'label' => $unit['item']->stage_label ?: $unit['item']->item_name,
            'state' => $state,
            'item_status' => $state === 'done' ? 'completed' : $item->item_status,
            'pipeline_stage' => $pipelineStages !== [] ? (int) min($pipelineStages) : null,
            'sort_order' => $sortOrder,
            'machine_name' => $item->machine?->name,
            'machine_color' => $item->machine?->color,
            'detail' => [
                'id' => (int) $item->id,
                'item_name' => $item->item_name,
                'item_status' => $item->item_status,
                'quantity' => (int) $item->quantity,
                'machine_slot_label' => $item->machine_slot_label,
                'work_order_id' => (int) $item->work_order_id,
                'invoice_number' => $order->invoice_number,
                'client_name' => $order->client?->name,
                'main_slot_label' => null,
                'barcode_start' => $item->barcode_start,
                'barcode_done' => $item->barcode_done,
                'process_steps' => $item->process_steps,
                'sort_order' => (int) $item->sort_order,
                'step_spec_details' => ['blocks' => $this->specBlocks($item, $sections)],
            ],
        ];
    }

    private function circleState(WorkOrderItem $item, bool $started): string
    {
        if ($item->item_status === 'completed') {
            return 'done';
        }
        if (! $started) {
            return 'not_reached';
        }

        return match ($item->item_status) {
            'in_progress' => 'running',
            'pending' => 'ready',
            default => 'not_reached',
        };
    }

    /**
     * تفاصيل المرحلة من أقسام الفاتورة بدون أسعار، للوحة تفاصيل المرحلة.
     *
     * @param  array<int, mixed>  $sections
     * @return list<array<string, mixed>>
     */
    private function specBlocks(WorkOrderItem $item, array $sections): array
    {
        $name = (string) $item->item_name;
        $blocks = [];

        foreach ($sections as $section) {
            if (! is_array($section)) {
                continue;
            }
            $title = trim((string) ($section['sectionTitle'] ?? ''));
            if ($title === '' || ($title !== $name && ! str_starts_with($name, $title.' — ') && ! str_contains($name, $title))) {
                continue;
            }

            $parts = [];
            foreach (($section['parts'] ?? []) as $part) {
                if (! is_array($part)) {
                    continue;
                }
                $lines = [];
                foreach (($part['descriptionLines'] ?? []) as $line) {
                    $label = trim((string) ($line['label'] ?? ''));
                    $value = trim((string) ($line['value'] ?? ''));
                    if ($label === '' || $value === '' || str_starts_with($label, '_') || preg_match('/_id$/', $label)) {
                        continue;
                    }
                    if (preg_match(self::PRICE_LABEL_PATTERN, $label) || preg_match('/ج\.?\s*م/u', $value)) {
                        continue;
                    }
                    $lines[] = ['label' => $label, 'value' => $value];
                }
                $parts[] = ['label' => (string) ($part['label'] ?? ''), 'lines' => $lines];
            }

            $blocks[] = ['section_title' => $title, 'parts' => $parts];
        }

        return $blocks;
    }

    /**
     * @param  Collection<int, WorkOrderItem>  $items
     * @return array<int, string>
     */
    private function productNames(Collection $items): array
    {
        $ids = $items->pluck('product_id')->filter()->unique()->values()->all();
        if ($ids === []) {
            return [];
        }

        return Product::query()->whereIn('id', $ids)->pluck('name', 'id')->map(fn ($n) => (string) $n)->all();
    }

    private function productPrefix(string $name): ?string
    {
        foreach ([' — ', ' – ', ' - '] as $separator) {
            $pos = mb_strpos($name, $separator, 0, 'UTF-8');
            if ($pos !== false) {
                return trim(mb_substr($name, 0, $pos, 'UTF-8'));
            }
        }

        return null;
    }

    /**
     * البند اليدوي اسمه ملف الشغل مرة واحدة. أسماء المراحل ظاهرة في الدواير، ومش جزء من اسم الأيتم.
     *
     * @param  Collection<int, WorkOrderItem>  $items
     */
    private function manualFileName(Collection $items): ?string
    {
        $files = [];
        foreach ($items as $item) {
            foreach ([(string) $item->part_label, (string) $item->item_name] as $raw) {
                $file = $this->extractFileName($raw);
                if ($file !== null) {
                    $files[$file] = true;
                }
            }
        }

        $names = array_keys($files);
        if (count($names) === 1) {
            return $names[0];
        }

        return null;
    }

    /**
     * @param  Collection<int, WorkOrderItem>  $items
     */
    private function manualItemName(Collection $items): string
    {
        $first = $items->first();
        $label = trim((string) ($first?->part_label ?: $first?->stage_label ?: $first?->item_name));

        return $label !== '' ? $label : 'بند';
    }

    private function extractFileName(string $value): ?string
    {
        return WorkOrderInventoryService::extractManualFileName($value);
    }

    /**
     * @param  Collection<int, WorkOrder>  $orders
     * @return Collection<int, Collection<int, WorkOrderItem>>
     */
    private function loadBoardItems(Collection $orders): Collection
    {
        return WorkOrderItem::query()
            ->whereIn('work_order_id', $orders->pluck('id')->all())
            ->with(['machine:id,name,code,color'])
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->groupBy('work_order_id');
    }

    /**
     * @param  Collection<int, WorkOrderItem>  $items
     */
    private function needsIdentitySync(Collection $items): bool
    {
        if (! WorkOrderItemIdentityService::columnsReady() || $items->isEmpty()) {
            return false;
        }

        return $items->contains(function (WorkOrderItem $item) {
            if (WorkOrderItem::isCollectorItem($item) || (bool) ($item->is_section_header ?? false)) {
                return false;
            }

            if (blank($item->stage_label)) {
                return true;
            }

            return WorkOrderInventoryService::extractManualFileName((string) $item->stage_label) !== null;
        });
    }

    private function isHeader(WorkOrderItem $item): bool
    {
        return WorkOrderItemIdentityService::columnsReady() && (bool) ($item->is_section_header ?? false);
    }
}
