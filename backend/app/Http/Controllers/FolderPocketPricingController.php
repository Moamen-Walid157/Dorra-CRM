<?php

namespace App\Http\Controllers;

use App\Models\FolderPocketPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class FolderPocketPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'pocketCountId' => (string) $row->pocket_count,
            'pocketCountLabel' => (string) $row->pocket_count,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'price' => (string) $row->price,
        ];
    }

    public function index()
    {
        $items = FolderPocketPricing::orderBy('pocket_count')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'pocket_count' => 'required|integer|in:1,2',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = FolderPocketPricing::create([
            'pocket_count' => (int) $request->pocket_count,
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'price' => $request->price,
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = FolderPocketPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = FolderPocketPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'pocket_count' => 'sometimes|integer|in:1,2',
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('pocket_count')) $row->pocket_count = (int) $request->pocket_count;
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = FolderPocketPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
