<?php

namespace App\Support;

use App\Services\WorkOrderInventoryService;

/**
 * يحدد ترتيب بنود مراحل الإنتاج وموجاتها (parallel) من أقسام أمر الشغل.
 *
 * قاعدة: كل المراحل التي لها نفس pipeline_stage داخل نفس المنتج تُنفَّذ معاً (نفس sort_order).
 * كل جزء يكمل مراحله بالتسلسل داخل نفس المنتج؛ الموجة التالية لا تبدأ حتى يكتمل كل بنود الموجة الحالية.
 */
class WorkOrderProductionSyncPlanner
{
    /**
     * تقسم أقسام أمر الشغل إلى مقاطع: كتل متصلة من أقسام المنتج، ثم أقسام قديمة (طابعة) بينها.
     *
     * @param  array<int, array<string, mixed>>  $sections
     * @return list<array{type: 'product', sections: list<array<string, mixed>>}|array{type: 'legacy', section: array<string, mixed>}>
     */
    public static function sectionSegments(array $sections): array
    {
        $out = [];
        $buf = [];
        foreach ($sections as $section) {
            if (WorkOrderInventoryService::isProductSelectorSection($section)) {
                $buf[] = $section;
                continue;
            }
            if ($buf !== []) {
                $out[] = ['type' => 'product', 'sections' => $buf];
                $buf = [];
            }
            $out[] = ['type' => 'legacy', 'section' => $section];
        }
        if ($buf !== []) {
            $out[] = ['type' => 'product', 'sections' => $buf];
        }

        return $out;
    }

    /**
     * @param  array<int, array<string, mixed>>  $sections  مقطع متصل من أقسام المنتج (قد يتضمن عدة أجزاء/تجميع)
     * @return array{
     *   rows: array<int, array<string, mixed>>,
     *   next_sort_order: int,
     * }
     */
    public static function orderedProductRows(array $sections, int $sortOrderStart): array
    {
        $raw = [];
        foreach ($sections as $secIdx => $section) {
            if (! WorkOrderInventoryService::isProductSelectorSection($section)) {
                continue;
            }

            $parts = $section['parts'] ?? [];
            foreach ($parts as $rowIdx => $part) {
                $meta = self::parsePartMeta($section, $part, $rowIdx);
                $raw[] = [
                    'section' => $section,
                    'part' => $part,
                    'product_id' => $meta['product_id'],
                    'pipeline_stage' => $meta['pipeline_stage'],
                    'is_assembly' => $meta['is_assembly'],
                    'legacy_section_idx' => $secIdx,
                ];
            }
        }

        $essential = array_values(array_filter($raw, fn ($r) => ! $r['is_assembly']));
        $assembly = array_values(array_filter($raw, fn ($r) => $r['is_assembly']));

        $sortOrder = $sortOrderStart;
        $out = array_merge(
            self::assignSortOrdersGrouped($essential, $sortOrder),
            self::assignSortOrdersGrouped($assembly, $sortOrder)
        );

        usort($out, function ($a, $b) {
            if ($a['sort_order'] !== $b['sort_order']) {
                return $a['sort_order'] <=> $b['sort_order'];
            }

            return ($a['_tie'] ?? 0) <=> ($b['_tie'] ?? 0);
        });

        foreach ($out as $k => $_) {
            unset($out[$k]['_tie']);
        }

        return ['rows' => $out, 'next_sort_order' => $sortOrder];
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @return array<int, array<string, mixed>>
     */
    private static function assignSortOrdersGrouped(array $rows, int &$sortOrder): array
    {
        if ($rows === []) {
            return [];
        }

        /** @var array<string, list<array<string, mixed>>> */
        $groups = [];
        /** @var list<string> */
        $groupOrder = [];
        $tie = 0;

        foreach ($rows as $r) {
            $pid = $r['product_id'];

            if ($pid !== null) {
                $gkey = 'product_'.$pid;
            } else {
                $gkey = 'legacy_sec_'.$r['legacy_section_idx'];
            }

            if (! isset($groups[$gkey])) {
                $groups[$gkey] = [];
                $groupOrder[] = $gkey;
            }

            $r['_tie'] = $tie++;
            $groups[$gkey][] = $r;
        }

        $out = [];
        foreach ($groupOrder as $gkey) {
            $group = $groups[$gkey];
            $maxStage = max(array_map(fn ($x) => (int) $x['pipeline_stage'], $group));

            foreach ($group as &$gr) {
                $gr['sort_order'] = $sortOrder + (int) $gr['pipeline_stage'];
            }
            unset($gr);

            $sortOrder += (int) $maxStage + 1;
            foreach ($group as $gr) {
                $out[] = $gr;
            }
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $section
     * @param  array<string, mixed>  $part
     * @return array{product_id: int|null, pipeline_stage: int, is_assembly: bool}
     */
    private static function parsePartMeta(array $section, array $part, int $rowIdxWithinSection): array
    {
        $lines = $part['descriptionLines'] ?? [];

        $productId = null;
        $pipelineStage = null;
        $isAssemblyFlag = false;

        foreach ($lines as $line) {
            $label = trim((string) ($line['label'] ?? ''));
            $value = trim((string) ($line['value'] ?? ''));
            if ($label === 'product_id' && $value !== '' && ctype_digit($value)) {
                $productId = (int) $value;
            }
            if ($label === 'pipeline_stage' && $value !== '' && is_numeric($value)) {
                $pipelineStage = (int) $value;
            }
            if ($label === 'is_assembly' && ($value === '1' || strcasecmp($value, 'true') === 0)) {
                $isAssemblyFlag = true;
            }
        }

        $sectionTitle = trim((string) ($section['sectionTitle'] ?? ''));

        $isAssembly = $isAssemblyFlag
            || mb_strpos($sectionTitle, 'تجميع', 0, 'UTF-8') !== false
            || (isset($part['label']) && mb_strpos((string) $part['label'], 'تجميع', 0, 'UTF-8') !== false);

        if ($pipelineStage === null) {
            $pipelineStage = $rowIdxWithinSection;
        }

        return [
            'product_id' => $productId,
            'pipeline_stage' => $pipelineStage,
            'is_assembly' => $isAssembly,
        ];
    }
}
