<?php

namespace App\Http\Controllers;

use App\Http\Resources\InventoryStandResource;
use App\Models\InventoryStand;
use App\Models\InventoryStandCell;
use Illuminate\Http\Request;

class InventoryStandController extends Controller
{
    /** GET /api/inventory-stands */
    public function index()
    {
        $stands = InventoryStand::query()
            ->with(['cells' => function ($q) {
                $q->orderBy('row_label')->orderBy('col_label');
            }])
            ->orderBy('type')
            ->orderBy('name')
            ->get();

        return response()->json([
            'success' => true,
            'data' => InventoryStandResource::collection($stands),
        ]);
    }

    /** GET /api/inventory-stands/{id} */
    public function show(int $id)
    {
        $stand = InventoryStand::query()
            ->with(['cells' => function ($q) {
                $q->orderBy('row_label')->orderBy('col_label');
            }])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => new InventoryStandResource($stand),
        ]);
    }

    /** POST /api/inventory-stands/{id}/release-cell/{cellId} */
    public function releaseCell(Request $request, int $id, int $cellId)
    {
        $user = $request->user();
        if (!$user || $user->role !== 'admin') {
            return response()->json([
                'success' => false,
                'message' => 'غير مصرح',
            ], 403);
        }

        $cell = InventoryStandCell::query()
            ->where('stand_id', $id)
            ->where('id', $cellId)
            ->firstOrFail();

        $cell->release();

        return response()->json([
            'success' => true,
            'data' => null,
        ]);
    }
}

