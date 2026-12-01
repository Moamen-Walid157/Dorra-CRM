<?php

namespace App\Http\Controllers;

use App\Models\CoverSizePricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

/** تسعير الغلاف — مقاس الغلاف + السعر (نفس إعدادات تسعير التجليد) */
class CoverSizePricingController extends Controller
{
    public function index()
    {
        $items = CoverSizePricing::orderBy('size_id')->orderBy('quantity_from')->get()
            ->map(fn ($item) => [
                'id' => (string) $item->id,
                'sizeId' => $item->size_id,
                'sizeLabel' => $item->size_id,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'size_id' => 'required|string|max:20',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
            'price' => 'required|numeric|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $item = CoverSizePricing::create([
            'size_id' => $request->size_id,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
            'price' => $request->price,
        ]);
        return response()->json([
            'success' => true,
            'message' => 'Created',
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size_id,
                'sizeLabel' => $item->size_id,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = CoverSizePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size_id,
                'sizeLabel' => $item->size_id,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = CoverSizePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'size_id' => 'sometimes|string|max:20',
            'quantity_from' => 'sometimes|numeric|min:0',
            'quantity_to' => 'sometimes|numeric|min:0',
            'price' => 'sometimes|numeric|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        if ($request->has('size_id')) $item->size_id = $request->size_id;
        if ($request->has('quantity_from')) $item->quantity_from = $request->quantity_from;
        if ($request->has('quantity_to')) $item->quantity_to = $request->quantity_to;
        if ($request->has('price')) $item->price = $request->price;
        $item->save();
        return response()->json([
            'success' => true,
            'message' => 'Updated',
            'data' => [
                'id' => (string) $item->id,
                'sizeId' => $item->size_id,
                'sizeLabel' => $item->size_id,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = CoverSizePricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
