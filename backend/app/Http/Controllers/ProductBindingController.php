<?php

namespace App\Http\Controllers;

use App\Models\ProductBinding;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductBindingController extends Controller
{
    public function index()
    {
        $bindings = ProductBinding::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $bindings,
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

        $binding = ProductBinding::create([
            'name' => $request->name,
            'price' => $request->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Binding created successfully',
            'data' => $binding,
        ], 201);
    }

    public function show($id)
    {
        $binding = ProductBinding::find($id);

        if (!$binding) {
            return response()->json([
                'success' => false,
                'message' => 'Binding not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $binding,
        ]);
    }

    public function update(Request $request, $id)
    {
        $binding = ProductBinding::find($id);

        if (!$binding) {
            return response()->json([
                'success' => false,
                'message' => 'Binding not found',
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

        $binding->update([
            'name' => $request->has('name') ? $request->name : $binding->name,
            'price' => $request->has('price') ? $request->price : $binding->price,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Binding updated successfully',
            'data' => $binding,
        ]);
    }

    public function destroy($id)
    {
        $binding = ProductBinding::find($id);

        if (!$binding) {
            return response()->json([
                'success' => false,
                'message' => 'Binding not found',
            ], 404);
        }

        $binding->delete();

        return response()->json([
            'success' => true,
            'message' => 'Binding deleted successfully',
        ]);
    }
}
