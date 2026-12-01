<?php

namespace App\Http\Controllers;

use App\Models\GeneralCoveragePricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class GeneralCoveragePricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'sizeId' => $row->size,
            'sizeLabel' => $row->size,
            'colorId' => $row->color,
            'colorLabel' => $row->color,
            'coverageId' => $row->coverage,
            'coverageLabel' => $row->coverage,
            'from' => (string) $row->from_qty,
            'to' => (string) $row->to_qty,
            'price' => (string) $row->price,
        ];
    }

    public function index()
    {
        $items = GeneralCoveragePricing::orderBy('size')->orderBy('from_qty')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'size' => 'required|string|max:50',
            'color' => 'nullable|string|max:50',
            'coverage' => 'required|string|max:50',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = GeneralCoveragePricing::create([
            'size' => $request->size,
            'color' => $request->input('color'),
            'coverage' => $request->coverage,
            'from_qty' => (int) $request->from,
            'to_qty' => (int) $request->to,
            'price' => $request->price,
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = GeneralCoveragePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = GeneralCoveragePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'size' => 'sometimes|required|string|max:50',
            'color' => 'nullable|string|max:50',
            'coverage' => 'sometimes|required|string|max:50',
            'from' => 'sometimes|required|integer|min:0',
            'to' => 'sometimes|required|integer|min:0',
            'price' => 'sometimes|required|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('size')) $row->size = $request->size;
        if ($request->has('color')) $row->color = $request->input('color');
        if ($request->has('coverage')) $row->coverage = $request->coverage;
        if ($request->has('from')) $row->from_qty = (int) $request->from;
        if ($request->has('to')) $row->to_qty = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        $row->save();
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = GeneralCoveragePricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $row->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
