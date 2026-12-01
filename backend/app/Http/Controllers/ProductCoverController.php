<?php

namespace App\Http\Controllers;

use App\Models\ProductCover;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductCoverController extends Controller
{
    public function index()
    {
        $covers = ProductCover::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $covers,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $cover = ProductCover::create([
            'name' => $request->name,
            'price' => $request->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Cover created successfully',
            'data' => $cover,
        ], 201);
    }

    public function show($id)
    {
        $cover = ProductCover::find($id);

        if (!$cover) {
            return response()->json([
                'success' => false,
                'message' => 'Cover not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $cover,
        ]);
    }

    public function update(Request $request, $id)
    {
        $cover = ProductCover::find($id);

        if (!$cover) {
            return response()->json([
                'success' => false,
                'message' => 'Cover not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $cover->update([
            'name' => $request->has('name') ? $request->name : $cover->name,
            'price' => $request->has('price') ? $request->price : $cover->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Cover updated successfully',
            'data' => $cover,
        ]);
    }

    public function destroy($id)
    {
        $cover = ProductCover::find($id);

        if (!$cover) {
            return response()->json([
                'success' => false,
                'message' => 'Cover not found',
            ], 404);
        }

        $cover->delete();

        return response()->json([
            'success' => true,
            'message' => 'Cover deleted successfully',
        ]);
    }
}
