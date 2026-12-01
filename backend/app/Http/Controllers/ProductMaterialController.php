<?php

namespace App\Http\Controllers;

use App\Models\ProductMaterial;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductMaterialController extends Controller
{
    public function index()
    {
        $materials = ProductMaterial::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $materials,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'material_type' => 'nullable|string|max:50',
            'selected_sizes' => 'nullable|array',
            'selected_sizes.*' => 'nullable|string',
            'print_types' => 'nullable|array',
            'colors' => 'nullable|array',
            'double_face' => 'nullable|boolean',
            'extra_options' => 'nullable|array',
            'price' => 'nullable|numeric|min:0',
            'weight_grams' => 'nullable|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($this->nameTaken($request->name)) {
            return response()->json([
                'success' => false,
                'message' => 'اسم الخامة مستخدم بالفعل',
                'errors' => ['name' => ['اسم الخامة مستخدم بالفعل']],
            ], 422);
        }

        $material = ProductMaterial::create([
            'name' => $request->name,
            'material_type' => $request->input('material_type'),
            'selected_sizes' => $request->input('selected_sizes'),
            'print_types' => $request->input('print_types'),
            'colors' => $request->input('colors'),
            'double_face' => $request->boolean('double_face'),
            'extra_options' => $request->input('extra_options'),
            'price' => round((float) $request->input('price', 0) * 1.10, 4),
            'weight_grams' => $request->input('weight_grams'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Material created successfully',
            'data' => $material,
        ], 201);
    }

    public function show($id)
    {
        $material = ProductMaterial::find($id);

        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Material not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $material,
        ]);
    }

    public function update(Request $request, $id)
    {
        $material = ProductMaterial::find($id);

        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Material not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'material_type' => 'nullable|string|max:50',
            'selected_sizes' => 'nullable|array',
            'selected_sizes.*' => 'nullable|string',
            'print_types' => 'nullable|array',
            'colors' => 'nullable|array',
            'double_face' => 'nullable|boolean',
            'extra_options' => 'nullable|array',
            'price' => 'sometimes|nullable|numeric|min:0',
            'weight_grams' => 'nullable|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($request->has('name') && $this->nameTaken($request->name, (int) $material->id)) {
            return response()->json([
                'success' => false,
                'message' => 'اسم الخامة مستخدم بالفعل',
                'errors' => ['name' => ['اسم الخامة مستخدم بالفعل']],
            ], 422);
        }

        $material->update([
            'name' => $request->has('name') ? $request->name : $material->name,
            'material_type' => $request->has('material_type') ? $request->material_type : $material->material_type,
            'selected_sizes' => $request->has('selected_sizes') ? $request->selected_sizes : $material->selected_sizes,
            'print_types' => $request->has('print_types') ? $request->print_types : $material->print_types,
            'colors' => $request->has('colors') ? $request->colors : $material->colors,
            'double_face' => $request->has('double_face') ? $request->boolean('double_face') : $material->double_face,
            'extra_options' => $request->has('extra_options') ? $request->extra_options : $material->extra_options,
            'price' => $request->has('price') ? round((float) $request->price * 1.10, 4) : $material->price,
            'weight_grams' => $request->has('weight_grams') ? $request->weight_grams : $material->weight_grams,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Material updated successfully',
            'data' => $material,
        ]);
    }

    public function destroy($id)
    {
        $material = ProductMaterial::find($id);

        if (!$material) {
            return response()->json([
                'success' => false,
                'message' => 'Material not found',
            ], 404);
        }

        $material->delete();

        return response()->json([
            'success' => true,
            'message' => 'Material deleted successfully',
        ]);
    }

    private function nameTaken(string $name, ?int $ignoreId = null): bool
    {
        $query = ProductMaterial::query()->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($name))]);
        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->exists();
    }
}
