<?php

namespace App\Services;

use App\Models\Machine;
use App\Models\PrinterGroup;
use Illuminate\Support\Collection;

/**
 * يربط مجموعات الطابعات بماكينات الشاشات — نفس منطق «مراحل الإنتاج» وإدارة المجموعات.
 * يُستخدم عندما يكون بند الطباعة مُخزَّناً بـ printer_group_id فقط بدون machine_id (ماكينة الطباعة في الفاتورة).
 */
final class PrinterGroupMachineResolver
{
    /** @var array<int, Collection<int, int>> */
    private static array $printerGroupIdsForMachineCache = [];

    /**
     * @return Collection<int, int>
     */
    public static function machineIdsForPrinterGroup(PrinterGroup $printerGroup): Collection
    {
        $name    = trim((string) $printerGroup->name);
        $escaped = str_replace(['%', '_'], ['\\%', '\\_'], $name);
        $slug    = $name !== '' ? Machine::makeCode($name) : '';
        $ascii   = strtolower(preg_replace('/[^a-z0-9]/i', '', $name));

        return Machine::query()
            ->where(function ($q) use ($printerGroup, $name, $escaped, $slug, $ascii) {
                $q->where('printer_group_id', $printerGroup->id);

                if ($name === '') {
                    return;
                }

                $q->orWhere('name', $name)
                    ->orWhere('name', 'like', '%'.$escaped.'%');

                if ($slug !== '') {
                    $eSlug = str_replace(['%', '_'], ['\\%', '\\_'], $slug);
                    $q->orWhere('code', $slug)
                        ->orWhereRaw('LOWER(code) = ?', [mb_strtolower($slug)])
                        ->orWhere('code', 'like', '%'.$eSlug.'%');
                }

                if ($ascii !== '' && $ascii !== $slug) {
                    $eAscii = str_replace(['%', '_'], ['\\%', '\\_'], $ascii);
                    $q->orWhere('code', $ascii)
                        ->orWhere('code', 'like', '%'.$eAscii.'%');
                }

                if ($ascii !== '') {
                    $q->orWhere('code', 'like', '%'.str_replace(['%', '_'], ['\\%', '\\_'], $ascii).'%');
                }
            })
            ->pluck('id')
            ->unique()
            ->values();
    }

    /**
     * كل مجموعات الطابعات التي تُعرَض بنودها على شاشة هذه الماكينة (حتى لو لم يُضبط machines.printer_group_id).
     *
     * @return Collection<int, int>
     */
    public static function printerGroupIdsForMachine(Machine $machine): Collection
    {
        $cacheKey = (int) $machine->id;
        if (isset(self::$printerGroupIdsForMachineCache[$cacheKey])) {
            return self::$printerGroupIdsForMachineCache[$cacheKey];
        }

        $ids = collect();
        if ($machine->printer_group_id) {
            $ids->push((int) $machine->printer_group_id);
        }

        foreach (PrinterGroup::query()->orderBy('id')->get(['id', 'name']) as $pg) {
            if (self::machineIdsForPrinterGroup($pg)->contains($machine->id)) {
                $ids->push((int) $pg->id);
            }
        }

        $out = $ids->unique()->values();
        self::$printerGroupIdsForMachineCache[$cacheKey] = $out;

        return $out;
    }

    /**
     * ماكينة افتراضية لاستلام بنود الطباعة (تعبئة machine_id عند الحفظ أو بدء التنفيذ).
     */
    public static function resolveDefaultMachineForPrinterGroupId(int $printerGroupId): ?Machine
    {
        $direct = Machine::query()
            ->where('printer_group_id', $printerGroupId)
            ->where('is_active', true)
            ->orderBy('id')
            ->first();
        if ($direct) {
            return $direct;
        }

        $pg = PrinterGroup::find($printerGroupId);
        if ($pg === null) {
            return null;
        }

        $machineIds = self::machineIdsForPrinterGroup($pg);
        if ($machineIds->isEmpty()) {
            return null;
        }

        $printing = Machine::query()
            ->whereIn('id', $machineIds)
            ->where('is_active', true)
            ->where('step_type', 'طباعة')
            ->orderBy('id')
            ->first();
        if ($printing) {
            return $printing;
        }

        $any = Machine::query()
            ->whereIn('id', $machineIds)
            ->where('is_active', true)
            ->orderBy('id')
            ->first();

        return $any ?? Machine::query()->whereIn('id', $machineIds)->orderBy('id')->first();
    }
}
