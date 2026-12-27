<?php

namespace App\Http\Controllers;

use App\Exceptions\InsufficientStockException;
use App\Models\Client;
use App\Models\ClientInventory;
use App\Models\MaterialStock;
use App\Models\ProductMaterial;
use App\Models\ProductSize;
use App\Models\StockMovement;
use App\Models\StoreContent;
use App\Models\WorkOrder;
use App\Models\WorkOrderStockLine;
use App\Services\MaterialStockService;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MaterialStockController extends Controller
{
    public function __construct(
        private readonly MaterialStockService $materials,
        private readonly StockService $legacy
    ) {}

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'client_id' => 'nullable|integer|min:0',
        ]);
        $clientId = (int) ($data['client_id'] ?? 0);
        $user = Auth::user();

        return response()->json([
            'success' => true,
            'data' => [
                'rows' => $this->materials->catalog($clientId),
                'permissions' => [
                    'add' => $this->allowed(['operations.inventory.add', 'operations.inventory.edit']),
                    'edit' => $this->allowed(['operations.inventory.edit']),
                ],
                'legacy_count' => count($this->legacyRows()),
            ],
        ]);
    }

    public function change(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product_material_id' => 'required|integer|exists:product_materials,id',
            'product_size_id' => 'present|integer|min:0',
            'client_id' => 'nullable|integer|min:0',
            'action' => 'required|in:add,remove,set,alert',
            'quantity' => 'required|integer|min:0|max:100000000',
            'expected_quantity' => 'nullable|integer',
            'reason' => 'nullable|string|max:500',
        ]);

        $action = $data['action'];
        $permissions = $action === 'add'
            ? ['operations.inventory.add', 'operations.inventory.edit']
            : ['operations.inventory.edit'];
        if (! $this->allowed($permissions)) {
            return response()->json(['success' => false, 'message' => 'ليس لديك صلاحية لتعديل المخزون.'], 403);
        }

        $materialId = (int) $data['product_material_id'];
        $sizeId = (int) $data['product_size_id'];
        $clientId = (int) ($data['client_id'] ?? 0);
        $quantity = (int) $data['quantity'];
        $this->validateTarget($materialId, $sizeId, $clientId);

        if (in_array($action, ['add', 'remove'], true) && $quantity < 1) {
            throw ValidationException::withMessages(['quantity' => 'أدخل كمية أكبر من صفر.']);
        }

        try {
            $row = DB::transaction(function () use ($materialId, $sizeId, $clientId, $quantity, $action, $data) {
                $row = $this->materials->lockOrCreate($materialId, $sizeId, $clientId);
                if ($action === 'alert') {
                    $row->min_alert_quantity = $quantity;
                    $row->save();

                    return $row;
                }

                if ($action === 'set' && isset($data['expected_quantity'])
                    && (int) $data['expected_quantity'] !== (int) $row->quantity) {
                    throw ValidationException::withMessages([
                        'quantity' => 'تغير رصيد الخامة أثناء التعديل. الرصيد الحالي '.$row->quantity.'. راجع الكمية وحاول مرة أخرى.',
                    ]);
                }

                $delta = match ($action) {
                    'add' => $quantity,
                    'remove' => -$quantity,
                    'set' => $quantity - (int) $row->quantity,
                };
                if ($delta === 0) {
                    return $row;
                }

                $defaults = [
                    'add' => 'إضافة مخزون',
                    'remove' => 'صرف يدوي',
                    'set' => 'تسوية جرد',
                ];
                $reason = trim((string) ($data['reason'] ?? '')) ?: $defaults[$action];
                $type = match ($action) {
                    'add' => 'IN',
                    'remove' => 'OUT',
                    'set' => 'ADJUST',
                };

                return $this->materials->apply($row, $delta, $type, Auth::id(), $reason);
            });
        } catch (InsufficientStockException $e) {
            return $this->stockError($e);
        }

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث المخزون',
            'data' => $row,
        ]);
    }

    public function movements(Request $request): JsonResponse
    {
        $data = $request->validate([
            'client_id' => 'nullable|integer|min:0',
            'stock_id' => 'nullable|integer|min:1',
        ]);
        $clientId = (int) ($data['client_id'] ?? 0);
        $stocks = MaterialStock::where('client_id', $clientId)->get()->keyBy('id');
        $ids = ! empty($data['stock_id'])
            ? $stocks->keys()->filter(fn ($id) => (int) $id === (int) $data['stock_id'])->values()
            : $stocks->keys();

        $rows = StockMovement::with('user:id,name')
            ->where('stock_type', MaterialStockService::TYPE)
            ->whereIn('stock_id', $ids)
            ->orderByDesc('id')
            ->limit(300)
            ->get();
        $orders = WorkOrder::whereIn('id', $rows->pluck('work_order_id')->filter()->unique())
            ->pluck('invoice_number', 'id');
        $materials = ProductMaterial::whereIn('id', $stocks->pluck('product_material_id'))->get()->keyBy('id');
        $sizes = ProductSize::pluck('name', 'id');

        return response()->json([
            'success' => true,
            'data' => $rows->map(function (StockMovement $m) use ($stocks, $orders, $materials, $sizes) {
                $stock = $stocks->get($m->stock_id);
                $material = $stock ? $materials->get($stock->product_material_id) : null;
                $label = $stock?->label ?? 'خامة';
                if ($material) {
                    $label = MaterialStockService::materialLabel($material);
                    if ($stock->product_size_id > 0) {
                        $label .= ' / '.($sizes[$stock->product_size_id] ?? '—');
                    }
                }

                return [
                    'id' => $m->id,
                    'label' => $label,
                    'type' => $m->type,
                    'quantity' => (int) $m->quantity,
                    'quantity_before' => (int) $m->quantity_before,
                    'quantity_after' => (int) $m->quantity_after,
                    'work_order_id' => $m->work_order_id,
                    'invoice_number' => $m->work_order_id ? ($orders[$m->work_order_id] ?? null) : null,
                    'user_name' => $m->user?->name,
                    'reason' => $m->reason,
                    'created_at' => optional($m->created_at)->toDateTimeString(),
                ];
            })->values(),
        ]);
    }

    public function legacyIndex(): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $this->legacyRows()]);
    }

    public function resolveLegacy(Request $request): JsonResponse
    {
        if (! $this->allowed(['operations.inventory.edit'])) {
            return response()->json(['success' => false, 'message' => 'ليس لديك صلاحية لتعديل المخزون.'], 403);
        }
        $data = $request->validate([
            'legacy_type' => 'required|in:company_sheet,client_inventory',
            'legacy_id' => 'required|integer|min:1',
            'action' => 'required|in:transfer,archive',
            'product_material_id' => 'required_if:action,transfer|nullable|integer|exists:product_materials,id',
            'product_size_id' => 'required_if:action,transfer|nullable|integer|min:0',
        ]);

        $type = $data['legacy_type'];
        $id = (int) $data['legacy_id'];

        try {
            DB::transaction(function () use ($data, $type, $id) {
                $model = $type === StockService::CLIENT ? ClientInventory::class : StoreContent::class;
                $old = $model::where('id', $id)->lockForUpdate()->firstOrFail();
                if (DB::table('material_stock_legacy_links')->where('legacy_type', $type)->where('legacy_id', $id)->exists()) {
                    throw ValidationException::withMessages(['legacy_id' => 'تمت معالجة هذا الرصيد القديم من قبل.']);
                }

                $clientId = (int) ($old->client_id ?? 0);
                $quantity = (int) $old->quantity;
                $target = null;

                if ($data['action'] === 'transfer') {
                    $materialId = (int) $data['product_material_id'];
                    $sizeId = (int) $data['product_size_id'];
                    $this->validateTarget($materialId, $sizeId, $clientId);
                    $target = $this->materials->lockOrCreate($materialId, $sizeId, $clientId);
                } elseif ($this->legacyHasOpenReferences($type, $old)) {
                    throw ValidationException::withMessages([
                        'legacy_id' => 'هذا الرصيد مرتبط بأوامر شغل لم تنتهِ. انقله إلى خامة حتى تظل تلك الأوامر مرتبطة بالمخزون.',
                    ]);
                }

                $reason = $target
                    ? 'نقل رصيد قديم إلى '.$this->materials->label((int) $target->product_material_id, (int) $target->product_size_id)
                    : 'إغلاق رصيد قديم';

                if ($quantity > 0) {
                    if ($type === StockService::CLIENT) {
                        $this->legacy->adjustClient($id, -$quantity, Auth::id(), mb_substr($reason, 0, 500));
                    } else {
                        $this->legacy->adjustCompany($id, -$quantity, Auth::id(), mb_substr($reason, 0, 500));
                    }
                    if ($target) {
                        $this->materials->apply($target, $quantity, 'IN', Auth::id(), 'نقل من المخزون القديم');
                    }
                } elseif ($quantity < 0) {
                    if ($type === StockService::CLIENT) {
                        $this->legacy->adjustClient($id, -$quantity, Auth::id(), mb_substr($reason, 0, 500));
                    } else {
                        $this->legacy->adjustCompany($id, -$quantity, Auth::id(), mb_substr($reason, 0, 500));
                    }
                    if ($target) {
                        $this->materials->transferShortage($target, $quantity, Auth::id());
                    }
                }

                DB::table('material_stock_legacy_links')->insert([
                    'legacy_type' => $type,
                    'legacy_id' => $id,
                    'material_stock_id' => $target?->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                if ($target) {
                    // Future returns of previous orders go to the material that received this balance.
                    WorkOrderStockLine::where('stock_type', $type)
                        ->where('stock_id', $id)
                        ->whereNull('returned_at')
                        ->update([
                            'stock_type' => MaterialStockService::TYPE,
                            'stock_id' => $target->id,
                        ]);

                    WorkOrder::whereIn('status', ['draft', 'pending'])
                        ->whereNotNull('inventory_deduction')
                        ->chunkById(200, function ($orders) use ($type, $old, $target) {
                            foreach ($orders as $order) {
                                $plan = $order->inventory_deduction;
                                if (! is_array($plan) || $plan === []) {
                                    continue;
                                }
                                $single = ! array_is_list($plan);
                                $lines = $single ? [$plan] : $plan;
                                $changed = false;
                                foreach ($lines as $i => $line) {
                                    if (! is_array($line)) {
                                        continue;
                                    }
                                    $lineType = $line['stock_type'] ?? StockService::COMPANY;
                                    $matches = $type === StockService::CLIENT
                                        ? $lineType === StockService::CLIENT && (int) ($line['stock_id'] ?? 0) === (int) $old->id
                                        : $lineType === StockService::COMPANY
                                            && (string) ($line['farkh_type'] ?? '') === (string) $old->farkh_type
                                            && (int) ($line['product_size_id'] ?? 0) === (int) $old->product_size_id
                                            && (string) ($line['store_type'] ?? 'company') === (string) $old->store_type
                                            && (int) ($line['client_id'] ?? (! empty($line['deduct_from_client']) ? $order->client_id : 0)) === (int) $old->client_id;
                                    if ($matches) {
                                        $lines[$i] = [
                                            'stock_type' => MaterialStockService::TYPE,
                                            'product_material_id' => (int) $target->product_material_id,
                                            'product_size_id' => (int) $target->product_size_id,
                                            'quantity' => (int) ($line['quantity'] ?? $line['sheet_quantity'] ?? 0),
                                            'store_type' => $target->client_id > 0 ? 'client' : 'company',
                                            'client_id' => (int) $target->client_id,
                                            'label' => $target->label,
                                        ];
                                        $changed = true;
                                    }
                                }
                                if ($changed) {
                                    $order->inventory_deduction = $lines;
                                    $order->save();
                                }
                            }
                        });
                }
            });
        } catch (InsufficientStockException $e) {
            return $this->stockError($e);
        }

        return response()->json([
            'success' => true,
            'message' => $data['action'] === 'transfer' ? 'تم نقل الرصيد إلى الخامة' : 'تم إغلاق الرصيد القديم',
        ]);
    }

    private function legacyRows(): array
    {
        $links = DB::table('material_stock_legacy_links')->get()
            ->mapWithKeys(fn ($l) => [$l->legacy_type.':'.$l->legacy_id => true]);
        $sizes = ProductSize::pluck('name', 'id');
        $rows = [];

        foreach (StoreContent::orderBy('id')->get() as $row) {
            if ($links->has(StockService::COMPANY.':'.$row->id)) {
                continue;
            }
            if ((int) $row->quantity === 0 && ! $this->legacyHasOpenReferences(StockService::COMPANY, $row)) {
                continue;
            }
            $rows[] = [
                'legacy_type' => StockService::COMPANY,
                'legacy_id' => (int) $row->id,
                'name' => (string) $row->farkh_type,
                'size_name' => $sizes[$row->product_size_id] ?? '—',
                'product_size_id' => (int) $row->product_size_id,
                'client_id' => (int) $row->client_id,
                'client_name' => $row->client_id ? Client::where('id', $row->client_id)->value('name') : null,
                'quantity' => (int) $row->quantity,
                'unit' => 'ورقة',
            ];
        }

        foreach (ClientInventory::orderBy('id')->get() as $row) {
            if ($links->has(StockService::CLIENT.':'.$row->id)) {
                continue;
            }
            if ((int) $row->quantity === 0 && ! $this->legacyHasOpenReferences(StockService::CLIENT, $row)) {
                continue;
            }
            $rows[] = [
                'legacy_type' => StockService::CLIENT,
                'legacy_id' => (int) $row->id,
                'name' => (string) $row->item_name,
                'size_name' => '—',
                'product_size_id' => null,
                'client_id' => (int) $row->client_id,
                'client_name' => Client::where('id', $row->client_id)->value('name'),
                'quantity' => (int) $row->quantity,
                'unit' => (string) $row->unit,
            ];
        }

        return $rows;
    }

    private function legacyHasOpenReferences(string $type, StoreContent|ClientInventory $old): bool
    {
        $consumed = WorkOrderStockLine::where('stock_type', $type)
            ->where('stock_id', $old->id)
            ->whereNull('returned_at')
            ->where('quantity', '>', 0)
            ->whereIn('work_order_id', WorkOrder::select('id')->whereIn('status', ['confirmed', 'in_production']))
            ->exists();
        if ($consumed) {
            return true;
        }

        foreach (WorkOrder::whereIn('status', ['draft', 'pending'])->whereNotNull('inventory_deduction')->get(['id', 'client_id', 'inventory_deduction']) as $order) {
            $plan = $order->inventory_deduction;
            if (! is_array($plan) || $plan === []) {
                continue;
            }
            $lines = array_is_list($plan) ? $plan : [$plan];
            foreach ($lines as $line) {
                if (! is_array($line)) {
                    continue;
                }
                $lineType = $line['stock_type'] ?? StockService::COMPANY;
                if ($type === StockService::CLIENT && $lineType === $type && (int) ($line['stock_id'] ?? 0) === (int) $old->id) {
                    return true;
                }
                if ($type === StockService::COMPANY && $lineType === $type
                    && (string) ($line['farkh_type'] ?? '') === (string) $old->farkh_type
                    && (int) ($line['product_size_id'] ?? 0) === (int) $old->product_size_id
                    && (int) ($line['client_id'] ?? 0) === (int) $old->client_id) {
                    return true;
                }
            }
        }

        return false;
    }

    private function validateTarget(int $materialId, int $sizeId, int $clientId): void
    {
        $material = ProductMaterial::findOrFail($materialId);
        $allowed = array_column($this->materials->sizesFor($material), 'id');
        $existing = MaterialStock::where([
            'product_material_id' => $materialId,
            'product_size_id' => $sizeId,
            'client_id' => $clientId,
        ])->exists();
        if (! in_array($sizeId, $allowed, true) && ! $existing) {
            throw ValidationException::withMessages([
                'product_size_id' => 'هذا المقاس غير مرتبط بالخامة المختارة.',
            ]);
        }
        if ($clientId > 0 && ! Client::where('id', $clientId)->exists()) {
            throw ValidationException::withMessages(['client_id' => 'العميل غير موجود.']);
        }
    }

    private function allowed(array $permissions): bool
    {
        $user = Auth::user();
        if (! $user) {
            return false;
        }
        if ($user->role === 'admin') {
            return true;
        }
        $names = $user->permission_names;
        foreach ($permissions as $permission) {
            if (in_array($permission, $names, true)) {
                return true;
            }
        }

        return false;
    }

    private function stockError(InsufficientStockException $e): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $e->getMessage(),
            'item' => $e->itemName,
            'available' => $e->available,
            'required' => $e->required,
        ], 422);
    }
}
