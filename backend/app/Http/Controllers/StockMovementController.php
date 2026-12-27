<?php

namespace App\Http\Controllers;

use App\Models\StockMovement;
use App\Models\WorkOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StockMovementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'stock_type' => 'required|in:company_sheet,client_inventory',
            'stock_id' => 'required|integer|min:1',
        ]);

        $rows = StockMovement::query()
            ->with('user:id,name')
            ->where('stock_type', $validated['stock_type'])
            ->where('stock_id', (int) $validated['stock_id'])
            ->orderByDesc('id')
            ->limit(200)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rows->map(fn (StockMovement $row) => $this->present($row))->values(),
        ]);
    }

    public function forWorkOrder(int $id): JsonResponse
    {
        if (! WorkOrder::where('id', $id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'الفاتورة غير موجودة',
            ], 404);
        }

        $rows = StockMovement::query()
            ->with('user:id,name')
            ->where('work_order_id', $id)
            ->orderByDesc('id')
            ->limit(200)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rows->map(fn (StockMovement $row) => $this->present($row))->values(),
        ]);
    }

    private function present(StockMovement $row): array
    {
        $label = null;
        if ($row->stock_type === \App\Services\MaterialStockService::TYPE) {
            $stock = \App\Models\MaterialStock::find($row->stock_id);
            if ($stock) {
                $label = app(\App\Services\MaterialStockService::class)->label(
                    (int) $stock->product_material_id,
                    (int) $stock->product_size_id
                );
                if (! \App\Models\ProductMaterial::where('id', $stock->product_material_id)->exists()) {
                    $label = $stock->label;
                }
                $label .= $stock->client_id > 0 ? ' (مخزون العميل)' : ' (مخزون الشركة)';
            }
        }

        return [
            'label' => $label,
            'id' => $row->id,
            'stock_type' => $row->stock_type,
            'stock_id' => $row->stock_id,
            'type' => $row->type,
            'quantity' => (int) $row->quantity,
            'quantity_before' => (int) $row->quantity_before,
            'quantity_after' => (int) $row->quantity_after,
            'work_order_id' => $row->work_order_id,
            'user_id' => $row->user_id,
            'user_name' => $row->user?->name,
            'reason' => $row->reason,
            'created_at' => optional($row->created_at)->toDateTimeString(),
        ];
    }
}
