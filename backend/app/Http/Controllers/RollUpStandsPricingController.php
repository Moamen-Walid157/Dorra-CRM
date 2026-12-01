<?php

namespace App\Http\Controllers;

use App\Models\RollUpStandsPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RollUpStandsPricingController extends Controller
{
    private function rollupTypeFromId($id)
    {
        return $id === '2' ? 'بوب اب' : ($id === '3' ? 'اكس بانر' : 'رول اب');
    }

    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'typeId' => $row->rollup_type === 'رول اب' ? '1' : ($row->rollup_type === 'بوب اب' ? '2' : '3'),
            'typeLabel' => $row->rollup_type,
            'materialId' => $row->material,
            'materialLabel' => $row->material,
            'sizeId' => $row->size,
            'sizeLabel' => $row->size,
            'standPrice' => (string) $row->stand_price,
            'installPrice' => (string) $row->install_price,
            'materialPrice' => (string) $row->material_price,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'printPrice' => (string) $row->print_price,
            'total' => (string) $row->total,
        ];
    }

    public function index()
    {
        $items = RollUpStandsPricing::orderBy('rollup_type')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'type_id' => 'required|string|in:1,2,3',
            'material' => 'required|string|max:100',
            'size' => 'required|string|max:100',
            'stand_price' => 'nullable|numeric|min:0',
            'install_price' => 'nullable|numeric|min:0',
            'material_price' => 'nullable|numeric|min:0',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'print_price' => 'required|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = RollUpStandsPricing::create([
            'rollup_type' => $this->rollupTypeFromId($request->type_id),
            'material' => $request->material,
            'size' => $request->size,
            'stand_price' => $request->input('stand_price', 0),
            'install_price' => $request->input('install_price', 0),
            'material_price' => $request->input('material_price', 0),
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'print_price' => $request->print_price,
            'total' => $request->input('total', 0),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = RollUpStandsPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = RollUpStandsPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'type_id' => 'sometimes|string|in:1,2,3',
            'material' => 'sometimes|string|max:100',
            'size' => 'sometimes|string|max:100',
            'stand_price' => 'nullable|numeric|min:0',
            'install_price' => 'nullable|numeric|min:0',
            'material_price' => 'nullable|numeric|min:0',
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'print_price' => 'sometimes|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('type_id')) $row->rollup_type = $this->rollupTypeFromId($request->type_id);
        if ($request->has('material')) $row->material = $request->material;
        if ($request->has('size')) $row->size = $request->size;
        if ($request->has('stand_price')) $row->stand_price = $request->stand_price;
        if ($request->has('install_price')) $row->install_price = $request->install_price;
        if ($request->has('material_price')) $row->material_price = $request->material_price;
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('print_price')) $row->print_price = $request->print_price;
        if ($request->has('total')) $row->total = $request->total;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = RollUpStandsPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
