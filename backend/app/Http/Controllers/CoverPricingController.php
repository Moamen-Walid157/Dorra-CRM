<?php

namespace App\Http\Controllers;

use App\Models\CoverPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CoverPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'materialId' => $row->material,
            'materialLabel' => $row->material,
            'sizeId' => $row->size,
            'sizeLabel' => $row->size,
            'colorId' => $row->color,
            'colorLabel' => $row->color,
            'printFaceId' => $row->print_face === 'وجهين' ? '2' : '1',
            'printFaceLabel' => $row->print_face,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'price' => (string) $row->price,
            'slovanPrice' => (string) $row->slovan_price,
            'slovanTypeId' => $row->slovan_type_id ? (string) $row->slovan_type_id : '',
            'slovanTypeLabel' => '',
            'total' => (string) $row->total,
        ];
    }

    public function index()
    {
        $items = CoverPricing::orderBy('material')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'material' => 'required|string|max:100',
            'size' => 'required|string|max:100',
            'color' => 'required|string|max:100',
            'print_face' => 'nullable|string|max:50',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
            'slovan_price' => 'nullable|numeric|min:0',
            'slovan_type_id' => 'nullable|integer',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = CoverPricing::create([
            'material' => $request->material,
            'size' => $request->size,
            'color' => $request->color,
            'print_face' => $request->input('print_face', 'وجه واحد'),
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'price' => $request->price,
            'slovan_price' => $request->input('slovan_price', 0),
            'slovan_type_id' => $request->input('slovan_type_id') ?: null,
            'total' => $request->input('total', 0),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = CoverPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = CoverPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'material' => 'sometimes|string|max:100',
            'size' => 'sometimes|string|max:100',
            'color' => 'sometimes|string|max:100',
            'print_face' => 'nullable|string|max:50',
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
            'slovan_price' => 'nullable|numeric|min:0',
            'slovan_type_id' => 'nullable|integer',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('material')) $row->material = $request->material;
        if ($request->has('size')) $row->size = $request->size;
        if ($request->has('color')) $row->color = $request->color;
        if ($request->has('print_face')) $row->print_face = $request->print_face;
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        if ($request->has('slovan_price')) $row->slovan_price = $request->slovan_price;
        if ($request->has('slovan_type_id')) $row->slovan_type_id = $request->slovan_type_id ?: null;
        if ($request->has('total')) $row->total = $request->total;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = CoverPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
