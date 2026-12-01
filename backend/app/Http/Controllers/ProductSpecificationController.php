<?php

namespace App\Http\Controllers;

use App\Models\ProductSpecification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductSpecificationController extends Controller
{
    /**
     * List all specifications.
     */
    public function index()
    {
        $specifications = ProductSpecification::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $specifications,
        ]);
    }

    /**
     * Add a new specification.
     */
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

        $specification = ProductSpecification::create([
            'name' => $request->name,
            'price' => $request->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Specification created successfully',
            'data' => $specification,
        ], 201);
    }

    /**
     * Show a single specification.
     */
    public function show($id)
    {
        $specification = ProductSpecification::find($id);

        if (!$specification) {
            return response()->json([
                'success' => false,
                'message' => 'Specification not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $specification,
        ]);
    }

    /**
     * Update a specification.
     */
    public function update(Request $request, $id)
    {
        $specification = ProductSpecification::find($id);

        if (!$specification) {
            return response()->json([
                'success' => false,
                'message' => 'Specification not found',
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

        $specification->update([
            'name' => $request->has('name') ? $request->name : $specification->name,
            'price' => $request->has('price') ? $request->price : $specification->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Specification updated successfully',
            'data' => $specification,
        ]);
    }

    /**
     * Delete a specification.
     */
    public function destroy($id)
    {
        $specification = ProductSpecification::find($id);

        if (!$specification) {
            return response()->json([
                'success' => false,
                'message' => 'Specification not found',
            ], 404);
        }

        $specification->delete();

        return response()->json([
            'success' => true,
            'message' => 'Specification deleted successfully',
        ]);
    }
}
