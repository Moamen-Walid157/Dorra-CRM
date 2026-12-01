<?php

namespace App\Http\Controllers;

use App\Models\TaxRate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class TaxRateController extends Controller
{
    public function index(Request $request)
    {
        $type = $request->query('type'); // 'vat' or 'discount'
        
        $query = TaxRate::query();
        
        if ($type) {
            $query->where('type', $type);
        }
        
        $rates = $query->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('rate')
            ->get();
        
        return response()->json([
            'success' => true,
            'data' => $rates,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'type' => 'required|in:vat,discount',
            'rate' => 'required|numeric|min:0|max:100',
            'name' => 'nullable|string|max:255',
            'is_active' => 'nullable|boolean',
            'sort_order' => 'nullable|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $rate = TaxRate::create([
            'type' => $request->type,
            'rate' => $request->rate,
            'name' => $request->name,
            'is_active' => $request->is_active ?? true,
            'sort_order' => $request->sort_order ?? 0,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Tax rate created successfully',
            'data' => $rate,
        ], 201);
    }

    public function show($id)
    {
        $rate = TaxRate::find($id);

        if (!$rate) {
            return response()->json([
                'success' => false,
                'message' => 'Tax rate not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $rate,
        ]);
    }

    public function update(Request $request, $id)
    {
        $rate = TaxRate::find($id);

        if (!$rate) {
            return response()->json([
                'success' => false,
                'message' => 'Tax rate not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|in:vat,discount',
            'rate' => 'sometimes|numeric|min:0|max:100',
            'name' => 'nullable|string|max:255',
            'is_active' => 'nullable|boolean',
            'sort_order' => 'nullable|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $rate->update($request->only(['type', 'rate', 'name', 'is_active', 'sort_order']));

        return response()->json([
            'success' => true,
            'message' => 'Tax rate updated successfully',
            'data' => $rate,
        ]);
    }

    public function destroy($id)
    {
        $rate = TaxRate::find($id);

        if (!$rate) {
            return response()->json([
                'success' => false,
                'message' => 'Tax rate not found',
            ], 404);
        }

        $rate->delete();

        return response()->json([
            'success' => true,
            'message' => 'Tax rate deleted successfully',
        ]);
    }
}

