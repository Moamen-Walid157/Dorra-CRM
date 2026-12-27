<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\MaterialStock;
use App\Models\ProductMaterial;
use App\Models\ProductSize;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MaterialStockService
{
    public const TYPE = 'material';

    public static function materialLabel(ProductMaterial $material): string
    {
        return $material->weight_grams != null
            ? $material->name.' - '.$material->weight_grams.' جرام'
            : $material->name.' - —';
    }

    public static function unit(?ProductMaterial $material): string
    {
        $type = (string) ($material?->material_type ?? 'ورق');

        if (in_array($type, ['ورق', '1', ''], true)) {
            return 'ورقة';
        }

        return in_array($type, ['رول', '2'], true) ? 'رول' : 'قطعة';
    }

    /** Sizes offered for a material, matching the work-order form. */
    public function sizesFor(ProductMaterial $material, $allSizes = null): array
    {
        $allSizes = collect($allSizes ?? ProductSize::orderBy('name')->get());
        if ($allSizes->isEmpty()) {
            return [['id' => 0, 'name' => 'بدون مقاس']];
        }
        $selected = array_values(array_filter(array_map(
            fn ($s) => trim((string) $s),
            is_array($material->selected_sizes) ? $material->selected_sizes : []
        ), fn ($s) => $s !== ''));

        $sizes = $allSizes;
        if ($selected !== []) {
            $filtered = $allSizes->filter(fn ($s) => in_array(trim((string) $s->name), $selected, true));
            if ($filtered->isNotEmpty()) {
                $sizes = $filtered;
            }
        }

        return $sizes->map(fn ($s) => ['id' => (int) $s->id, 'name' => (string) $s->name])->values()->all();
    }

    public function label(int $materialId, int $sizeId): string
    {
        $material = ProductMaterial::find($materialId);
        $name = $material ? self::materialLabel($material) : 'خامة محذوفة #'.$materialId;
        if ($sizeId > 0) {
            $size = ProductSize::find($sizeId);
            $name .= ' / '.($size?->name ?? ('مقاس #'.$sizeId));
        }

        return mb_substr($name, 0, 500);
    }

    public function catalog(int $clientId = 0): array
    {
        $sizes = ProductSize::orderBy('name')->get();
        $sizeNames = $sizes->pluck('name', 'id');
        $stocks = MaterialStock::where('client_id', $clientId)->get()
            ->keyBy(fn ($s) => $s->product_material_id.':'.$s->product_size_id);
        $rows = [];

        foreach (ProductMaterial::orderBy('name')->orderBy('weight_grams')->get() as $material) {
            $available = $this->sizesFor($material, $sizes);
            $ids = array_column($available, 'id');

            // Keep showing a size that still holds stock after the material settings changed.
            foreach ($stocks as $stock) {
                if ((int) $stock->product_material_id === (int) $material->id
                    && (int) $stock->quantity !== 0
                    && ! in_array((int) $stock->product_size_id, $ids, true)) {
                    $available[] = [
                        'id' => (int) $stock->product_size_id,
                        'name' => $sizeNames[$stock->product_size_id] ?? 'بدون مقاس',
                    ];
                }
            }

            foreach ($available as $size) {
                $stock = $stocks->get($material->id.':'.$size['id']);
                $quantity = (int) ($stock?->quantity ?? 0);
                $min = (int) ($stock?->min_alert_quantity ?? 20);
                $rows[] = [
                    'key' => $material->id.':'.$size['id'],
                    'id' => $stock?->id,
                    'product_material_id' => (int) $material->id,
                    'product_size_id' => (int) $size['id'],
                    'client_id' => $clientId,
                    'material_name' => $material->name,
                    'material_type' => $material->material_type,
                    'weight_grams' => $material->weight_grams,
                    'material_label' => self::materialLabel($material),
                    'size_name' => $size['name'],
                    'unit' => self::unit($material),
                    'quantity' => $quantity,
                    'min_alert_quantity' => $min,
                    'is_low_stock' => $quantity <= $min,
                ];
            }
        }

        return $rows;
    }

    /** Returns a reason when a material or size cannot be deleted safely. */
    public function deletionBlocker(string $field, int $id): ?string
    {
        if (! \Illuminate\Support\Facades\Schema::hasTable('material_stocks')) {
            return null;
        }
        $stocks = MaterialStock::where($field, $id)->get();
        if ($stocks->contains(fn ($s) => (int) $s->quantity !== 0)) {
            return 'لا يمكن الحذف لوجود رصيد في المخزون. اصرف الرصيد أو سوِّه إلى صفر أولاً.';
        }

        foreach (\App\Models\WorkOrder::whereIn('status', ['draft', 'pending'])
            ->whereNotNull('inventory_deduction')->get(['id', 'inventory_deduction']) as $order) {
            foreach ((array) $order->inventory_deduction as $line) {
                if (is_array($line) && ($line['stock_type'] ?? '') === self::TYPE
                    && (int) ($line[$field] ?? 0) === $id) {
                    return 'لا يمكن الحذف لوجود أوامر شغل مسودة أو معلقة تستخدم هذا الصنف.';
                }
            }
        }

        if ($stocks->isNotEmpty()) {
            $open = \App\Models\WorkOrderStockLine::where('stock_type', self::TYPE)
                ->whereIn('stock_id', $stocks->pluck('id'))
                ->whereNull('returned_at')
                ->where('quantity', '>', 0)
                ->whereIn('work_order_id', \App\Models\WorkOrder::select('id')->whereIn('status', ['confirmed', 'in_production']))
                ->exists();
            if ($open) {
                return 'لا يمكن الحذف لوجود أوامر شغل لم تنتهِ تستخدم هذا الصنف من المخزون.';
            }
        }

        return null;
    }

    public function lockOrCreate(int $materialId, int $sizeId, int $clientId): MaterialStock
    {
        $key = [
            'product_material_id' => $materialId,
            'product_size_id' => $sizeId,
            'client_id' => $clientId,
        ];
        $row = MaterialStock::where($key)->lockForUpdate()->first();
        if ($row) {
            return $row;
        }
        DB::table('material_stocks')->insertOrIgnore($key + [
            'quantity' => 0,
            'min_alert_quantity' => 20,
            'label' => $this->label($materialId, $sizeId),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return MaterialStock::where($key)->lockForUpdate()->firstOrFail();
    }

    public function change(
        int $stockId,
        int $delta,
        string $type,
        ?int $userId,
        string $reason,
        ?int $workOrderId = null
    ): MaterialStock {
        return DB::transaction(function () use ($stockId, $delta, $type, $userId, $reason, $workOrderId) {
            $row = MaterialStock::where('id', $stockId)->lockForUpdate()->firstOrFail();

            return $this->apply($row, $delta, $type, $userId, $reason, $workOrderId);
        });
    }

    public function transferShortage(MaterialStock $row, int $quantity, ?int $userId): MaterialStock
    {
        return $this->apply($row, $quantity, 'ADJUST', $userId, 'نقل عجز من المخزون القديم', null, true);
    }

    public function apply(
        MaterialStock $row,
        int $delta,
        string $type,
        ?int $userId,
        string $reason,
        ?int $workOrderId = null,
        bool $transferShortage = false
    ): MaterialStock {
        $before = (int) $row->quantity;
        $after = $before + $delta;
        $label = $this->label((int) $row->product_material_id, (int) $row->product_size_id);
        if ($after < 0 && $delta < 0 && ! $transferShortage) {
            $display = $label.((int) $row->client_id > 0 ? ' (مخزون العميل)' : ' (مخزون الشركة)');
            if (! \App\Support\WorkOrderStockOverride::permit($display, $before, abs($delta), $workOrderId)) {
                throw new InsufficientStockException($display, $before, abs($delta));
            }
            $reason = \App\Support\WorkOrderStockOverride::reason($reason, $before, $after);
        }
        $row->quantity = $after;
        if (ProductMaterial::where('id', $row->product_material_id)->exists()) {
            $row->label = $label;
        }
        $row->save();

        StockMovement::create([
            'stock_type' => self::TYPE,
            'stock_id' => $row->id,
            'type' => $type,
            'quantity' => abs($delta),
            'quantity_before' => $before,
            'quantity_after' => $after,
            'work_order_id' => $workOrderId,
            'user_id' => $userId,
            'reason' => mb_substr($reason, 0, 500),
        ]);

        return $row;
    }

    public function issue(array $line, int $quantity, ?int $userId, string $reason, ?int $workOrderId, string $type = 'OUT'): MaterialStock
    {
        return DB::transaction(function () use ($line, $quantity, $userId, $reason, $workOrderId, $type) {
            $materialId = (int) $line['product_material_id'];
            $sizeId = (int) ($line['product_size_id'] ?? 0);
            $clientId = (int) ($line['client_id'] ?? 0);
            $row = MaterialStock::where([
                'product_material_id' => $materialId,
                'product_size_id' => $sizeId,
                'client_id' => $clientId,
            ])->lockForUpdate()->first();

            if (! $row) {
                $label = $this->label($materialId, $sizeId);
                $label .= $clientId > 0 ? ' (مخزون العميل)' : ' (مخزون الشركة)';
                if (! $workOrderId) {
                    throw new InsufficientStockException($label, 0, $quantity);
                }
                $row = $this->lockOrCreate($materialId, $sizeId, $clientId);
            }

            return $this->apply($row, -$quantity, $type, $userId, $reason, $workOrderId);
        });
    }

    /**
     * Derive stock requirements from the printing lines of a work order.
     *
     * @return array<int, array<string, mixed>>
     */
    public function planFromSections(array $sections, int $clientId, bool $allFromClient = false): array
    {
        $materials = null;
        $sizes = null;
        $merged = [];

        foreach ($sections as $si => $section) {
            foreach (($section['parts'] ?? []) as $pi => $part) {
                $lines = [];
                foreach (($part['descriptionLines'] ?? []) as $line) {
                    if (is_array($line) && isset($line['label'])) {
                        $lines[(string) $line['label']] = trim((string) ($line['value'] ?? ''));
                    }
                }

                $hasIds = ! empty($lines['stock_material_id']);
                $hasLegacy = isset($lines['خامة - وزن']);
                if (! $hasIds && ! $hasLegacy) {
                    continue;
                }

                $materials ??= ProductMaterial::all();
                $sizes ??= ProductSize::all();

                if ($hasIds) {
                    $material = $materials->firstWhere('id', (int) $lines['stock_material_id']);
                } else {
                    $material = $materials->first(fn ($m) => self::materialLabel($m) === $lines['خامة - وزن']
                        || ($m->weight_grams == null && $m->name === $lines['خامة - وزن']));
                }

                if (! $material) {
                    throw ValidationException::withMessages([
                        'sections' => 'الخامة المحددة في أمر الشغل غير موجودة في إعدادات ما قبل الانتاج: '.($lines['خامة - وزن'] ?? $lines['خامة'] ?? ''),
                    ]);
                }

                if (isset($lines['stock_size_id'])) {
                    $sizeId = (int) $lines['stock_size_id'];
                } else {
                    $sizeName = $lines['المقاس'] ?? $lines['مقاس'] ?? '';
                    $size = $sizes->first(fn ($s) => trim((string) $s->name) === $sizeName);
                    if (! $size) {
                        $clean = trim((string) preg_replace('/\s*\([^)]*\)\s*$/u', '', $sizeName));
                        $size = $sizes->first(fn ($s) => trim((string) $s->name) === $clean);
                    }
                    if (! $size && $sizes->isNotEmpty()) {
                        throw ValidationException::withMessages([
                            'sections' => 'المقاس المحدد في أمر الشغل غير موجود في مقاسات الخامات: '.$sizeName,
                        ]);
                    }
                    $sizeId = $size ? (int) $size->id : 0;
                }

                $rawQty = $lines['stock_quantity'] ?? $lines['كمية الورق الفعلي'] ?? $lines['عدد الورق'] ?? '0';
                $quantity = is_numeric($rawQty) ? (int) ceil((float) $rawQty) : 0;
                if ($quantity <= 0) {
                    continue;
                }

                $fromClient = $allFromClient || (($lines['stock_source'] ?? '') === 'client');
                $owner = $fromClient ? $clientId : 0;
                $key = $material->id.':'.$sizeId.':'.$owner;
                if (! isset($merged[$key])) {
                    $merged[$key] = [
                        'stock_type' => self::TYPE,
                        'product_material_id' => (int) $material->id,
                        'product_size_id' => $sizeId,
                        'quantity' => 0,
                        'store_type' => $fromClient ? 'client' : 'company',
                        'client_id' => $owner,
                        'label' => $this->label((int) $material->id, $sizeId),
                    ];
                }
                $merged[$key]['quantity'] += $quantity;
            }
        }

        return array_values($merged);
    }
}
