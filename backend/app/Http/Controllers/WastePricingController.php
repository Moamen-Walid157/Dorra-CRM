<?php

namespace App\Http\Controllers;

use App\Models\WastePricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class WastePricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'sizeId' => $row->size,
            'sizeLabel' => $row->size,
            'colorId' => $row->color,
            'colorLabel' => $row->color,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'price' => (string) $row->price,
        ];
    }

    public function index()
    {
        $items = WastePricing::orderBy('size')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'size' => 'required|string|max:100',
            'color' => 'required|string|max:100',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = WastePricing::create([
            'size' => $request->size,
            'color' => $request->color,
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'price' => $request->price,
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = WastePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = WastePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'size' => 'sometimes|string|max:100',
            'color' => 'sometimes|string|max:100',
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('size')) $row->size = $request->size;
        if ($request->has('color')) $row->color = $request->color;
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = WastePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
