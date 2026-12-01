<?php

namespace App\Http\Controllers;

use App\Models\RollSize;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RollSizeController extends Controller
{
    public function index()
    {
        $items = RollSize::orderBy('name')->get();
        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:100',
            'width_cm' => 'required|string|max:20',
            'calc_type' => 'nullable|string|max:20',
            'color' => 'nullable|string|max:20',
            'material_type' => 'nullable|string|max:50',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = RollSize::create($request->only([
            'name', 'width_cm', 'calc_type', 'color', 'material_type',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Roll size created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = RollSize::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Roll size not found',
            ], 404);
        }
        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = RollSize::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Roll size not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:100',
            'width_cm' => 'sometimes|required|string|max:20',
            'calc_type' => 'nullable|string|max:20',
            'color' => 'nullable|string|max:20',
            'material_type' => 'nullable|string|max:50',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item->update($request->only([
            'name', 'width_cm', 'calc_type', 'color', 'material_type',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Roll size updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = RollSize::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Roll size not found',
            ], 404);
        }
        $item->delete();
        return response()->json([
            'success' => true,
            'message' => 'Roll size deleted successfully',
        ]);
    }
}
