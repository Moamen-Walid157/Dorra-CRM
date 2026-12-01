<?php

namespace App\Http\Controllers;

use App\Models\FolderPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FolderPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'material' => $row->material,
            'size' => $row->size,
            'fold' => $row->fold_type,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'sides' => $row->sides,
            'price' => (string) $row->price,
            'slovan' => (string) $row->slovan_price,
            'foldPrice' => (string) $row->fold_price,
            'total' => (string) $row->total,
        ];
    }

    public function index()
    {
        $items = FolderPricing::orderBy('material')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'material' => 'required|string|max:100',
            'size' => 'required|string|max:100',
            'fold' => 'required|string|max:100',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'sides' => 'required|string|max:50',
            'price' => 'required|numeric|min:0',
            'slovan' => 'nullable|numeric|min:0',
            'foldPrice' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = FolderPricing::create([
            'material' => $request->material,
            'size' => $request->size,
            'fold_type' => $request->fold,
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'sides' => $request->sides,
            'price' => $request->price,
            'slovan_price' => $request->input('slovan', 0),
            'fold_price' => $request->input('foldPrice', 0),
            'total' => $request->input('total', 0),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = FolderPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = FolderPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
            'slovan' => 'nullable|numeric|min:0',
            'foldPrice' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        if ($request->has('slovan')) $row->slovan_price = $request->slovan;
        if ($request->has('foldPrice')) $row->fold_price = $request->foldPrice;
        if ($request->has('total')) $row->total = $request->total;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = FolderPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
