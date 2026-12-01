<?php

namespace App\Http\Controllers;

use App\Models\DoubleFacePricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DoubleFacePricingController extends Controller
{
    public function index()
    {
        $items = DoubleFacePricing::orderBy('size')->orderBy('quantity_from')
            ->get()
            ->map(function ($item) {
                return [
                    'id' => (string) $item->id,
                    'sizeId' => $item->size,
                    'sizeLabel' => $item->size,
                    'from' => (string) $item->quantity_from,
                    'to' => (string) $item->quantity_to,
                    'price' => (string) $item->price,
                ];
            });

        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'size' => 'required|string|max:50',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        $item = DoubleFacePricing::create([
            'size' => $request->size,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
            'price' => $request->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Double face pricing created successfully',
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = DoubleFacePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Double face pricing not found'], 404);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = DoubleFacePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Double face pricing not found'], 404);
        }

        $validator = Validator::make($request->all(), [
            'size' => 'sometimes|required|string|max:50',
            'quantity_from' => 'sometimes|required|numeric|min:0',
            'quantity_to' => 'sometimes|required|numeric|min:0',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        if ($request->has('size')) $item->size = $request->size;
        if ($request->has('quantity_from')) $item->quantity_from = $request->quantity_from;
        if ($request->has('quantity_to')) $item->quantity_to = $request->quantity_to;
        if ($request->has('price')) $item->price = $request->price;
        $item->save();

        return response()->json([
            'success' => true,
            'message' => 'Double face pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = DoubleFacePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Double face pricing not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Double face pricing deleted successfully']);
    }
}
