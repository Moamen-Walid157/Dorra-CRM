<?php

namespace App\Http\Controllers;

use App\Models\SlovanType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class SlovanTypeController extends Controller
{
    public function index()
    {
        $items = SlovanType::orderBy('name')->get();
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

        $item = SlovanType::create(['name' => $request->name]);

        return response()->json([
            'success' => true,
            'message' => 'Slovan type created successfully',
            'data' => $item,
        ], 201);
    }

    public function show($id)
    {
        $item = SlovanType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan type not found',
            ], 404);
        }
        return response()->json([
            'success' => true,
            'data' => $item,
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = SlovanType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan type not found',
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
            'message' => 'Slovan type updated successfully',
            'data' => $item,
        ]);
    }

    public function destroy($id)
    {
        $item = SlovanType::find($id);
        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan type not found',
            ], 404);
        }
        $item->delete();
        return response()->json([
            'success' => true,
            'message' => 'Slovan type deleted successfully',
        ]);
    }
}
