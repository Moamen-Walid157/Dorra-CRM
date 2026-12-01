<?php

namespace App\Http\Controllers;

use App\Models\DoubleFaceType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DoubleFaceTypeController extends Controller
{
    public function index()
    {
        $items = DoubleFaceType::orderBy('name')->get();
        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = DoubleFaceType::create(['name' => $request->name]);

        return response()->json([
            'success' => true,
            'message' => 'Double face type created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = DoubleFaceType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Double face type not found',
            ], 404);
        }
        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = DoubleFaceType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Double face type not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item->update(['name' => $request->name]);

        return response()->json([
            'success' => true,
            'message' => 'Double face type updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = DoubleFaceType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Double face type not found',
            ], 404);
        }
        $item->delete();
        return response()->json([
            'success' => true,
            'message' => 'Double face type deleted successfully',
        ]);
    }
}
