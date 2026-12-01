<?php

namespace App\Support;

use App\Models\WorkOrder;
use App\Services\WorkOrderInventoryService;

class WorkOrderStepGenerator
{
    public static function generateWorkOrderSteps(WorkOrder $workOrder): array
    {
        $steps = [
            ['id' => 'start', 'title' => 'بدأ التنفيذ'],
        ];

        $sections = is_array($workOrder->sections) ? $workOrder->sections : [];
        $stepIndex = 1;

        foreach (WorkOrderProductionSyncPlanner::sectionSegments($sections) as $segment) {
            if ($segment['type'] === 'product') {
                $planned = WorkOrderProductionSyncPlanner::orderedProductRows($segment['sections'], 0);
                foreach ($planned['rows'] as $row) {
                    $section = $row['section'];
                    $part = $row['part'];
                    $sectionTitle = trim((string) ($section['sectionTitle'] ?? ''));
                    $stepLabel = trim((string) ($part['label'] ?? ''));
                    $title = ($stepLabel !== '' && $stepLabel !== $sectionTitle)
                        ? $sectionTitle.($sectionTitle !== '' ? ' — ' : '').$stepLabel
                        : ($sectionTitle !== '' ? $sectionTitle : $stepLabel);
                    $steps[] = [
                        'id' => 'section_'.$stepIndex,
                        'title' => $title,
                    ];
                    $stepIndex++;
                }

                continue;
            }

            $section = $segment['section'];
            $sectionTitle = trim((string) ($section['sectionTitle'] ?? ''));
            $parts = $section['parts'] ?? [];

            if ($sectionTitle === '' || ! is_array($parts) || count($parts) === 0) {
                continue;
            }

            if (! WorkOrderInventoryService::isProductSelectorSection($section)) {
                $steps[] = [
                    'id' => 'section_'.$stepIndex,
                    'title' => $sectionTitle,
                ];
                $stepIndex++;
            }
        }

        return $steps;
    }
}
