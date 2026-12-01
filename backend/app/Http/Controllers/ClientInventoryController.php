<?php

namespace App\Http\Controllers;

use App\Exceptions\InsufficientStockException;
use App\Models\Client;
use App\Models\ClientInventory;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class ClientInventoryController extends Controller
{
    public function __construct(private readonly StockService $stock)
    {
    }

    public function index(Client $client): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data'    => $client->clientInventory()->get(),
        ]);
    }

    public function store(Client $client, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'item_name'          => 'required|string|max:255',
            'item_type'          => 'nullable|string|max:100',
            'quantity'           => 'required|integer|min:0',
            'min_alert_quantity' => 'nullable|integer|min:0',
            'unit'               => 'required|string|max:50',
            'notes'              => 'nullable|string|max:1000',
        ]);

        $name = trim($validated['item_name']);
        $duplicate = $client->clientInventory()
            ->whereRaw('LOWER(item_name) = ?', [mb_strtolower($name)])
            ->exists();
        if ($duplicate) {
            throw ValidationException::withMessages([
                'item_name' => 'هذه الخامة مسجلة بالفعل لهذا العميل.',
            ]);
        }

        $opening = (int) $validated['quantity'];
        $item = $client->clientInventory()->create([
            'item_name' => $name,
            'item_type' => $validated['item_type'] ?? null,
            'quantity' => 0,
            'min_alert_quantity' => $validated['min_alert_quantity'] ?? 50,
            'unit' => trim($validated['unit']),
            'notes' => $validated['notes'] ?? null,
        ]);

        if ($opening > 0) {
            $item = $this->stock->receiveClient($item, $opening, Auth::id(), 'رصيد افتتاحي');
        }

        return response()->json(['success' => true, 'data' => $item], 201);
    }

    public function update(Client $client, ClientInventory $item, Request $request): JsonResponse
    {
        $this->assertOwned($client, $item);

        $validated = $request->validate([
            'item_name'          => 'sometimes|string|max:255',
            'item_type'          => 'nullable|string|max:100',
            'quantity'           => 'sometimes|integer|min:0',
            'min_alert_quantity' => 'nullable|integer|min:0',
            'unit'               => 'sometimes|required|string|max:50',
            'notes'              => 'nullable|string|max:1000',
            'reason'             => 'required_with:quantity|string|max:500',
        ]);

        if (isset($validated['item_name'])) {
            $name = trim($validated['item_name']);
            $duplicate = $client->clientInventory()
                ->where('id', '!=', $item->id)
                ->whereRaw('LOWER(item_name) = ?', [mb_strtolower($name)])
                ->exists();
            if ($duplicate) {
                throw ValidationException::withMessages([
                    'item_name' => 'هذه الخامة مسجلة بالفعل لهذا العميل.',
                ]);
            }
            $validated['item_name'] = $name;
        }

        $quantity = $validated['quantity'] ?? null;
        unset($validated['quantity'], $validated['reason']);
        if ($validated !== []) {
            $item->update($validated);
        }

        if ($quantity !== null && (int) $quantity !== (int) $item->quantity) {
            try {
                $item = $this->stock->adjustClient(
                    $item->id,
                    (int) $quantity - (int) $item->quantity,
                    Auth::id(),
                    (string) $request->input('reason')
                );
            } catch (InsufficientStockException $e) {
                return $this->stockError($e);
            }
        }

        return response()->json(['success' => true, 'data' => $item->fresh()]);
    }

    public function adjust(Client $client, ClientInventory $item, Request $request): JsonResponse
    {
        if (Auth::user()?->role !== 'admin') {
            return response()->json([
                'success' => false,
                'message' => 'تسوية المخزون مسموحة للمدير فقط.',
            ], 403);
        }

        $this->assertOwned($client, $item);

        $validated = $request->validate([
            'direction' => 'required|in:increase,decrease',
            'quantity' => 'required|integer|min:1',
            'reason' => 'required|string|max:500',
        ]);

        $delta = $validated['direction'] === 'increase'
            ? (int) $validated['quantity']
            : -1 * (int) $validated['quantity'];

        try {
            $updated = $this->stock->adjustClient($item->id, $delta, Auth::id(), $validated['reason']);
        } catch (InsufficientStockException $e) {
            return $this->stockError($e);
        }

        return response()->json(['success' => true, 'data' => $updated]);
    }

    public function destroy(Client $client, ClientInventory $item): JsonResponse
    {
        $this->assertOwned($client, $item);

        if ((int) $item->quantity !== 0) {
            return response()->json([
                'success' => false,
                'message' => 'صفّر الكمية بتسوية وسبب قبل حذف الخامة.',
            ], 422);
        }

        $item->delete();

        return response()->json(['success' => true, 'message' => 'تم الحذف']);
    }

    private function assertOwned(Client $client, ClientInventory $item): void
    {
        if ((int) $item->client_id !== (int) $client->id) {
            abort(response()->json([
                'success' => false,
                'message' => 'هذه الخامة لا تخص هذا العميل.',
            ], 403));
        }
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
