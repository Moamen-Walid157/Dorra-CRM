<?php

namespace App\Http\Controllers;

use App\Exceptions\InsufficientStockException;
use App\Models\StoreContent;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class StoreContentController extends Controller
{
    public function __construct(private readonly StockService $stock)
    {
    }

    /**
     * Get store contents. Optional: ?store_type=company|client&client_id= for client inventory.
     */
    public function index(Request $request)
    {
        $query = StoreContent::orderBy('farkh_type')->orderBy('product_size_id');

        $storeType = $request->query('store_type');
        $clientId = $request->query('client_id');

        if ($storeType === 'company') {
            $query->where('store_type', 'company')->where('client_id', 0);
        } elseif ($storeType === 'client' && $clientId) {
            $query->where('store_type', 'client')->where('client_id', (int) $clientId);
        }

        $rows = $query->get();

        return response()->json([
            'success' => true,
            'data' => $rows->map(fn ($r) => $this->present($r)),
        ]);
    }

    /**
     * Get all store contents for a client (مخزون العميل).
     */
    public function byClient(int $clientId)
    {
        $rows = StoreContent::where('store_type', 'client')
            ->where('client_id', $clientId)
            ->orderBy('farkh_type')
            ->orderBy('product_size_id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rows->map(fn ($r) => $this->present($r)),
        ]);
    }

    /**
     * Add quantities. Body: store_type (company|client), client_id (required if store_type=client), farkh_type, additions.
     */
    public function add(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'store_type' => 'required|string|in:company,client',
            'client_id' => 'required_if:store_type,client|nullable|integer|exists:clients,id',
            'farkh_type' => 'required|string|max:50',
            'reason' => 'nullable|string|max:500',
            'min_alert_quantity' => 'nullable|integer|min:0',
            'additions' => 'required|array',
            'additions.*.product_size_id' => 'required|integer|exists:product_sizes,id',
            'additions.*.quantity' => 'required|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $storeType = $request->store_type;
        $clientId = $storeType === 'client' ? (int) $request->client_id : 0;
        $farkhType = $request->farkh_type;
        $reason = trim((string) ($request->input('reason') ?: 'إضافة مخزون'));
        $minAlert = $request->exists('min_alert_quantity') ? (int) $request->input('min_alert_quantity') : null;

        foreach ($request->additions as $item) {
            $productSizeId = (int) $item['product_size_id'];
            $quantity = (int) $item['quantity'];
            if ($quantity <= 0) {
                continue;
            }
            $this->stock->receiveCompany(
                $farkhType,
                $productSizeId,
                $quantity,
                Auth::id(),
                $reason,
                $storeType,
                $clientId,
                $minAlert
            );
        }

        if ($clientId === 0) {
            $rows = StoreContent::where('farkh_type', $farkhType)->where('store_type', 'company')->where('client_id', 0)->get();
        } else {
            $rows = StoreContent::where('farkh_type', $farkhType)->where('store_type', 'client')->where('client_id', $clientId)->get();
        }

        return response()->json([
            'success' => true,
            'message' => 'تمت الإضافة',
            'data' => $rows->map(fn ($r) => $this->present($r)),
        ]);
    }

    /**
     * Subtract quantities (bundle extraction).
     * Same request shape as add(), but decrements each size — never below zero.
     * Body: store_type, client_id (if client), farkh_type, additions[{product_size_id, quantity}]
     */
    public function subtract(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'store_type'                    => 'required|string|in:company,client',
            'client_id'                     => 'required_if:store_type,client|nullable|integer|exists:clients,id',
            'farkh_type'                    => 'required|string|max:50',
            'reason'                        => 'required|string|max:500',
            'additions'                     => 'required|array',
            'additions.*.product_size_id'   => 'required|integer|exists:product_sizes,id',
            'additions.*.quantity'          => 'required|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors'  => $validator->errors(),
            ], 422);
        }

        $storeType = $request->store_type;
        $clientId  = $storeType === 'client' ? (int) $request->client_id : 0;
        $farkhType = $request->farkh_type;
        $reason = trim((string) $request->input('reason'));

        try {
            DB::transaction(function () use ($request, $farkhType, $storeType, $clientId, $reason) {
            foreach ($request->additions as $item) {
                $productSizeId = (int) $item['product_size_id'];
                $quantity      = (int) $item['quantity'];
                if ($quantity <= 0) {
                    continue;
                }
                $row = StoreContent::where('farkh_type', $farkhType)
                    ->where('product_size_id', $productSizeId)
                    ->where('store_type', $storeType)
                    ->where('client_id', $clientId)
                    ->first();
                if (! $row) {
                    throw new InsufficientStockException($farkhType, 0, $quantity);
                }
                $this->stock->adjustCompany($row->id, -$quantity, Auth::id(), $reason);
            }
            });
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
            ], 422);
        }

        if ($clientId === 0) {
            $rows = StoreContent::where('farkh_type', $farkhType)->where('store_type', 'company')->where('client_id', 0)->get();
        } else {
            $rows = StoreContent::where('farkh_type', $farkhType)->where('store_type', 'client')->where('client_id', $clientId)->get();
        }

        return response()->json([
            'success' => true,
            'message' => 'تم السحب',
            'data'    => $rows->map(fn ($r) => $this->present($r)),
        ]);
    }

    public function adjust(int $id, Request $request): JsonResponse
    {
        if (Auth::user()?->role !== 'admin') {
            return response()->json([
                'success' => false,
                'message' => 'تسوية المخزون مسموحة للمدير فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'direction' => 'required|in:increase,decrease',
            'quantity' => 'required|integer|min:1',
            'reason' => 'required|string|max:500',
        ]);

        $delta = $validated['direction'] === 'increase'
            ? (int) $validated['quantity']
            : -1 * (int) $validated['quantity'];

        try {
            $row = $this->stock->adjustCompany($id, $delta, Auth::id(), $validated['reason']);
        } catch (InsufficientStockException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'item' => $e->itemName,
                'available' => $e->available,
                'required' => $e->required,
            ], 422);
        }

        return response()->json([
            'success' => true,
            'data' => $this->present($row),
        ]);
    }

    private function present(StoreContent $row): array
    {
        return [
            'id' => $row->id,
            'store_type' => $row->store_type,
            'client_id' => (int) $row->client_id === 0 ? null : $row->client_id,
            'farkh_type' => $row->farkh_type,
            'product_size_id' => $row->product_size_id,
            'quantity' => (int) $row->quantity,
            'min_alert_quantity' => (int) ($row->min_alert_quantity ?? 0),
            'is_low_stock' => (bool) $row->is_low_stock,
        ];
    }
}
