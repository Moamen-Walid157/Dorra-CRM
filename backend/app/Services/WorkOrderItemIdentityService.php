<?php

namespace App\Services;

use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Facades\Schema;

/**
 * يربط كل بند إنتاج بالمنتج والجزء والمرحلة التي جاء منها، حتى تعرض لوحة التتبع
 * المنتجات وأجزاءها (غلاف / داخلي) ومراحل التجميع بشكل صحيح.
 *
 * المصدر الأول أقسام الفاتورة المخزّنة، ثم product_slot_reservations، ثم تحليل اسم البند.
 */
class WorkOrderItemIdentityService
{
    private const SEPARATORS = [' — ', ' – ', ' - '];

    private static ?bool $columnsReady = null;

    public static function columnsReady(): bool
    {
        if (self::$columnsReady === null) {
            self::$columnsReady = Schema::hasTable('work_order_items')
                && Schema::hasColumns('work_order_items', [
                    'product_id', 'product_line', 'part_index', 'part_label',
                    'stage_label', 'pipeline_stage', 'is_assembly', 'is_section_header',
                ]);
        }

        return self::$columnsReady;
    }

    public function syncWorkOrder(WorkOrder $workOrder): void
    {
        if (! self::columnsReady()) {
            return;
        }

        $items = WorkOrderItem::where('work_order_id', $workOrder->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        if ($items->isEmpty()) {
            return;
        }

        $sections = is_array($workOrder->sections) ? $workOrder->sections : [];
        $rows = $this->sectionRows($sections);
        $reservations = $this->reservationRows($workOrder);
        $claimed = [];
        $claimedReservations = [];
        $lineByProduct = [];
        $nextLine = 0;

        foreach ($items as $item) {
            if (WorkOrderItem::isCollectorItem($item)) {
                $this->store($item, [
                    'product_id' => null,
                    'product_line' => null,
                    'part_index' => null,
                    'part_label' => null,
                    'stage_label' => 'التسليم',
                    'pipeline_stage' => null,
                    'is_assembly' => false,
                    'is_section_header' => false,
                ]);
                continue;
            }

            $name = trim((string) $item->item_name);
            $identity = $this->matchSectionRow($rows, $claimed, $name)
                ?? $this->matchReservation($reservations, $claimedReservations, (int) $item->id)
                ?? $this->fromName($name);

            if ($identity['product_id'] !== null && $identity['product_line'] === null) {
                $pid = $identity['product_id'];
                if (! isset($lineByProduct[$pid])) {
                    $lineByProduct[$pid] = $nextLine++;
                }
                $identity['product_line'] = $lineByProduct[$pid];
            } elseif ($identity['product_line'] !== null) {
                $nextLine = max($nextLine, $identity['product_line'] + 1);
            }

            $this->store($item, $identity);
        }
    }

    /**
     * صف واحد لكل مرحلة في أقسام الفاتورة، مع اسم البند الذي يُنشأ منها.
     *
     * @param  array<int, mixed>  $sections
     * @return list<array<string, mixed>>
     */
    private function sectionRows(array $sections): array
    {
        $rows = [];
        $line = -1;
        $lineProductId = null;

        foreach ($sections as $section) {
            if (! is_array($section)) {
                continue;
            }

            $title = trim((string) ($section['sectionTitle'] ?? ''));
            $parts = is_array($section['parts'] ?? null) ? $section['parts'] : [];
            $isProduct = WorkOrderInventoryService::isProductSelectorSection($section);
            $sectionProductId = $isProduct
                ? $this->metaFromLines($parts[0]['descriptionLines'] ?? [])['product_id']
                : null;

            // نفس المنتج مرتين في أمر واحد: الأجزاء تبدأ من part_index = 0 من جديد.
            if ($sectionProductId !== null) {
                $firstMeta = $this->metaFromLines($parts[0]['descriptionLines'] ?? []);
                $startsNewLine = $sectionProductId !== $lineProductId
                    || (! $firstMeta['is_assembly'] && (int) ($firstMeta['part_index'] ?? 0) === 0 && $this->lineHasPartZero($rows, $line));
                if ($startsNewLine) {
                    $line++;
                    $lineProductId = $sectionProductId;
                }
            }

            foreach ($parts as $part) {
                if (! is_array($part)) {
                    continue;
                }

                $label = trim((string) ($part['label'] ?? ''));
                $meta = $this->metaFromLines($part['descriptionLines'] ?? []);

                if ($isProduct && $meta['product_id'] !== null) {
                    $stage = $label !== '' ? $label : $title;
                    $rows[] = [
                        'expected' => ($label !== '' && $label !== $title)
                            ? $title.($title !== '' ? ' — ' : '').$label
                            : ($title !== '' ? $title : $label),
                        'header' => false,
                        'product_id' => $meta['product_id'],
                        'part_index' => $meta['is_assembly'] ? null : $meta['part_index'],
                        'part_label' => $meta['is_assembly'] ? 'التجميع' : $this->partLabelFromTitle($title),
                        'stage_label' => $stage,
                        'pipeline_stage' => $meta['pipeline_stage'],
                        'is_assembly' => $meta['is_assembly'],
                        'product_line' => max(0, $line),
                    ];
                    continue;
                }

                // قسم يدوي: بند واحد باسم «القسم — الملف» إذا كان الجزء ملفاً، وإلا بند القسم وحده.
                if ($label === '' || $label === $title || WorkOrderInventoryService::extractManualFileName($label) === null) {
                    $rows[] = [
                        'expected' => $title,
                        'header' => false,
                        'product_id' => null,
                        'part_index' => null,
                        'part_label' => ($label !== '' && $label !== $title) ? $label : null,
                        'stage_label' => $title !== '' ? $title : $label,
                        'pipeline_stage' => null,
                        'is_assembly' => false,
                        'product_line' => null,
                    ];
                }
                if ($label !== '' && $label !== $title) {
                    $file = WorkOrderInventoryService::extractManualFileName($label);
                    $rows[] = [
                        'expected' => WorkOrderInventoryService::manualFileDisplayName($title, $label),
                        'header' => false,
                        'product_id' => null,
                        'part_index' => null,
                        'part_label' => $file ?? $label,
                        'stage_label' => $title,
                        'pipeline_stage' => null,
                        'is_assembly' => false,
                        'product_line' => null,
                    ];
                }
            }

            if ($isProduct && $title !== '') {
                $meta = $this->metaFromLines($parts[0]['descriptionLines'] ?? []);
                if ($meta['product_id'] !== null) {
                    $rows[] = [
                        'expected' => $title,
                        'header' => true,
                        'product_id' => $meta['product_id'],
                        'part_index' => $meta['is_assembly'] ? null : $meta['part_index'],
                        'part_label' => $meta['is_assembly'] ? 'التجميع' : $this->partLabelFromTitle($title),
                        'stage_label' => null,
                        'pipeline_stage' => null,
                        'is_assembly' => $meta['is_assembly'],
                        'product_line' => max(0, $line),
                    ];
                }
            }
        }

        return $rows;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     */
    private function lineHasPartZero(array $rows, int $line): bool
    {
        foreach ($rows as $row) {
            if (($row['product_line'] ?? null) === $line && ($row['part_index'] ?? null) === 0) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<int, true>  $claimed
     * @return array<string, mixed>|null
     */
    private function matchSectionRow(array $rows, array &$claimed, string $name): ?array
    {
        foreach ($rows as $index => $row) {
            if (isset($claimed[$index]) || $row['expected'] !== $name) {
                continue;
            }
            $claimed[$index] = true;

            return [
                'product_id' => $row['product_id'],
                'product_line' => $row['product_line'] ?? null,
                'part_index' => $row['part_index'],
                'part_label' => $row['part_label'],
                'stage_label' => $row['stage_label'],
                'pipeline_stage' => $row['pipeline_stage'],
                'is_assembly' => $row['is_assembly'],
                'is_section_header' => $row['header'],
            ];
        }

        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function reservationRows(WorkOrder $workOrder): array
    {
        $map = $workOrder->product_slot_reservations;
        if (! is_array($map) || empty($map['products']) || ! is_array($map['products'])) {
            return [];
        }

        $rows = [];
        foreach ($map['products'] as $product) {
            $productId = (int) ($product['product_id'] ?? 0);
            $productName = trim((string) ($product['product_name'] ?? ''));
            foreach (($product['steps'] ?? []) as $step) {
                $itemId = (int) ($step['item_id'] ?? 0);
                if ($itemId <= 0 || $productId <= 0) {
                    continue;
                }
                $rows[] = [
                    'item_id' => $itemId,
                    'product_id' => $productId,
                    'product_name' => $productName,
                    'stage_label' => trim((string) ($step['step_label'] ?? $step['step_key'] ?? '')),
                ];
            }
        }

        return $rows;
    }

    /**
     * بنود المنتجات الجاهزة القديمة: «اسم المنتج — المرحلة» ومعرّف البند محفوظ في الحجز.
     *
     * @param  list<array<string, mixed>>  $rows
     * @param  array<int, true>  $claimed
     * @return array<string, mixed>|null
     */
    private function matchReservation(array $rows, array &$claimed, int $itemId): ?array
    {
        foreach ($rows as $index => $row) {
            if (isset($claimed[$index]) || $row['item_id'] !== $itemId) {
                continue;
            }
            $claimed[$index] = true;

            return [
                'product_id' => $row['product_id'],
                'product_line' => null,
                'part_index' => null,
                'part_label' => null,
                'stage_label' => $row['stage_label'] !== '' ? $row['stage_label'] : null,
                'pipeline_stage' => null,
                'is_assembly' => false,
                'is_section_header' => false,
            ];
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function fromName(string $name): array
    {
        $segments = $this->splitName($name);
        $base = [
            'product_id' => null,
            'product_line' => null,
            'part_index' => null,
            'part_label' => null,
            'stage_label' => $name,
            'pipeline_stage' => null,
            'is_assembly' => false,
            'is_section_header' => false,
        ];

        if (count($segments) >= 3) {
            $base['part_label'] = $segments[1];
            $base['stage_label'] = $segments[count($segments) - 1];
            $base['is_assembly'] = mb_strpos($segments[1], 'تجميع', 0, 'UTF-8') !== false;
        } elseif (count($segments) === 2) {
            $file = WorkOrderInventoryService::extractManualFileName($segments[1]);
            if ($file !== null) {
                $base['part_label'] = $file;
                $base['stage_label'] = $segments[0];
            } else {
                $base['part_label'] = null;
                $base['stage_label'] = $segments[1];
            }
            $base['is_assembly'] = mb_strpos($segments[1], 'تجميع', 0, 'UTF-8') !== false;
        }

        return $base;
    }

    /**
     * @param  array<string, mixed>  $identity
     */
    private function store(WorkOrderItem $item, array $identity): void
    {
        $dirty = false;
        foreach ($identity as $column => $value) {
            $current = $item->getAttribute($column);
            if (in_array($column, ['is_assembly', 'is_section_header'], true)) {
                $current = (bool) $current;
            } elseif (in_array($column, ['product_id', 'product_line', 'part_index', 'pipeline_stage'], true)) {
                $current = $current === null ? null : (int) $current;
            }
            if ($current !== $value) {
                $item->setAttribute($column, $value);
                $dirty = true;
            }
        }

        if ($dirty) {
            $item->saveQuietly();
        }
    }

    /**
     * @return array{product_id: int|null, part_index: int|null, pipeline_stage: int|null, is_assembly: bool}
     */
    private function metaFromLines(mixed $lines): array
    {
        $meta = ['product_id' => null, 'part_index' => null, 'pipeline_stage' => null, 'is_assembly' => false];
        if (! is_array($lines)) {
            return $meta;
        }

        foreach ($lines as $line) {
            if (! is_array($line)) {
                continue;
            }
            $label = trim((string) ($line['label'] ?? ''));
            $value = trim((string) ($line['value'] ?? ''));
            if ($label === 'product_id' && ctype_digit($value)) {
                $meta['product_id'] = (int) $value;
            } elseif ($label === 'part_index' && ctype_digit($value)) {
                $meta['part_index'] = (int) $value;
            } elseif ($label === 'pipeline_stage' && ctype_digit($value)) {
                $meta['pipeline_stage'] = (int) $value;
            } elseif ($label === 'is_assembly' && ($value === '1' || strcasecmp($value, 'true') === 0)) {
                $meta['is_assembly'] = true;
            }
        }

        return $meta;
    }

    private function partLabelFromTitle(string $title): string
    {
        $segments = $this->splitName($title);

        return count($segments) >= 2 ? $segments[1] : $title;
    }

    /**
     * @return list<string>
     */
    private function splitName(string $name): array
    {
        foreach (self::SEPARATORS as $separator) {
            if (mb_strpos($name, $separator, 0, 'UTF-8') !== false) {
                return array_values(array_filter(array_map('trim', explode($separator, $name)), fn ($s) => $s !== ''));
            }
        }

        return $name === '' ? [] : [$name];
    }
}
