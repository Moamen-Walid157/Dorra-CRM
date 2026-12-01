<?php

namespace App\Http\Controllers;

use App\Models\StandsMachinesPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class StandsMachinesPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'typeId' => $row->rollup_type === 'رول اب' ? '1' : ($row->rollup_type === 'بوب اب' ? '2' : '3'),
            'typeLabel' => $row->rollup_type,
            'sizeId' => $row->size,
            'sizeLabel' => $row->size,
            'price' => (string) $row->price,
            'installPrice' => (string) $row->install_price,
            'total' => (string) $row->total,
        ];
    }

    private function rollupTypeFromId($id)
    {
        return $id === '2' ? 'بوب اب' : ($id === '3' ? 'اكس بانر' : 'رول اب');
    }

    public function index()
    {
        $items = StandsMachinesPricing::orderBy('rollup_type')->orderBy('size')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'type_id' => 'required|string|in:1,2,3',
            'size' => 'required|string|max:100',
            'price' => 'required|numeric|min:0',
            'install_price' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $rollupType = $this->rollupTypeFromId($request->type_id);
        $price = (float) $request->price;
        $install = (float) $request->input('install_price', 0);
        $row = StandsMachinesPricing::create([
            'rollup_type' => $rollupType,
            'size' => $request->size,
            'price' => $price,
            'install_price' => $install,
            'total' => $request->input('total', $price + $install),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = StandsMachinesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = StandsMachinesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'type_id' => 'sometimes|string|in:1,2,3',
            'size' => 'sometimes|string|max:100',
            'price' => 'sometimes|numeric|min:0',
            'install_price' => 'nullable|numeric|min:0',
            'total' => 'nullable|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('type_id')) $row->rollup_type = $this->rollupTypeFromId($request->type_id);
        if ($request->has('size')) $row->size = $request->size;
        if ($request->has('price')) $row->price = $request->price;
        if ($request->has('install_price')) $row->install_price = $request->install_price;
        if ($request->has('total')) $row->total = $request->total;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = StandsMachinesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
