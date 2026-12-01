<?php

namespace App\Http\Controllers;

use App\Models\SharsharaPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class SharsharaPricingController extends Controller
{
    public function index()
    {
        $labels = SharsharaPricing::typeLabels();
        $items = SharsharaPricing::orderBy('type')->orderBy('size')
            ->get()
            ->map(function ($item) use ($labels) {
                return [
                    'id' => (string) $item->id,
                    'bookTypeId' => $item->type,
                    'bookTypeLabel' => $labels[$item->type] ?? $item->type,
                    'bookCountId' => $item->book_count,
                    'bookCountLabel' => $item->book_count,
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
            'type' => 'required|string|in:22,23,24,25,26',
            'book_count' => 'required|string|max:20',
            'size' => 'required|string|max:50',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        $item = SharsharaPricing::create([
            'type' => $request->type,
            'book_count' => $request->book_count,
            'size' => $request->size,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
            'price' => $request->price,
        ]);

        $labels = SharsharaPricing::typeLabels();

        return response()->json([
            'success' => true,
            'message' => 'Sharshara pricing created successfully',
            'data' => [
                'id' => (string) $item->id,
                'bookTypeId' => $item->type,
                'bookTypeLabel' => $labels[$item->type] ?? $item->type,
                'bookCountId' => $item->book_count,
                'bookCountLabel' => $item->book_count,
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
        $item = SharsharaPricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Sharshara pricing not found'], 404);
        }
        $labels = SharsharaPricing::typeLabels();
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'bookTypeId' => $item->type,
                'bookTypeLabel' => $labels[$item->type] ?? $item->type,
                'bookCountId' => $item->book_count,
                'sizeId' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = SharsharaPricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Sharshara pricing not found'], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|required|string|in:22,23,24,25,26',
            'book_count' => 'sometimes|required|string|max:20',
            'size' => 'sometimes|required|string|max:50',
            'quantity_from' => 'sometimes|required|numeric|min:0',
            'quantity_to' => 'sometimes|required|numeric|min:0',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        if ($request->has('type')) $item->type = $request->type;
        if ($request->has('book_count')) $item->book_count = $request->book_count;
        if ($request->has('size')) $item->size = $request->size;
        if ($request->has('quantity_from')) $item->quantity_from = $request->quantity_from;
        if ($request->has('quantity_to')) $item->quantity_to = $request->quantity_to;
        if ($request->has('price')) $item->price = $request->price;
        $item->save();

        $labels = SharsharaPricing::typeLabels();

        return response()->json([
            'success' => true,
            'message' => 'Sharshara pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'bookTypeId' => $item->type,
                'bookTypeLabel' => $labels[$item->type] ?? $item->type,
                'bookCountId' => $item->book_count,
                'bookCountLabel' => $item->book_count,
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
        $item = SharsharaPricing::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Sharshara pricing not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Sharshara pricing deleted successfully']);
    }
}
