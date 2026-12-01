<?php

namespace App\Http\Controllers;

use App\Models\CardPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CardPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'cardType' => $row->card_type,
            'material' => $row->material,
            'sides' => $row->sides,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'price' => (string) $row->price,
            'slovan' => (string) $row->slovan_price,
            'normalCut' => (string) $row->normal_cut_cost,
            'angleCut' => (string) $row->angle_cut_cost,
            'total' => (string) $row->total,
        ];
    }

    public function index()
    {
        $items = CardPricing::orderBy('card_type')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'card_type' => 'required|string|max:100',
            'material' => 'required|string|max:100',
            'sides' => 'required|string|max:50',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
            'slovan' => 'nullable|numeric|min:0',
            'normalCut' => 'nullable|numeric|min:0',
            'angleCut' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = CardPricing::create([
            'card_type' => $request->card_type,
            'material' => $request->material,
            'sides' => $request->sides,
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'price' => $request->price,
            'slovan_price' => $request->input('slovan', 0),
            'normal_cut_cost' => $request->input('normalCut', 0),
            'angle_cut_cost' => $request->input('angleCut', 0),
            'total' => $request->input('total', 0),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = CardPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = CardPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
            'slovan' => 'nullable|numeric|min:0',
            'normalCut' => 'nullable|numeric|min:0',
            'angleCut' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        if ($request->has('slovan')) $row->slovan_price = $request->slovan;
        if ($request->has('normalCut')) $row->normal_cut_cost = $request->normalCut;
        if ($request->has('angleCut')) $row->angle_cut_cost = $request->angleCut;
        if ($request->has('total')) $row->total = $request->total;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = CardPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
