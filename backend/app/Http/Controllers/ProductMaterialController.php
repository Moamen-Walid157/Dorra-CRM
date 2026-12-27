<?php

namespace App\Http\Controllers;

use App\Models\ProductMaterial;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductMaterialController extends Controller
{
    public function index()
    {
        $materials = ProductMaterial::orderBy('name')
            ->orderByRaw('weight_grams IS NULL')
            ->orderBy('weight_grams')
            ->get();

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

        $name = trim((string) $request->name);
        $weightGrams = $request->input('weight_grams');
        $weightGrams = $weightGrams === null || $weightGrams === ''
            ? null
            : (int) $weightGrams;

        if ($this->nameWeightTaken($name, $weightGrams)) {
            return response()->json([
                'success' => false,
                'message' => 'هذه الخامة بنفس الوزن موجودة بالفعل',
                'errors' => ['name' => ['هذه الخامة بنفس الوزن موجودة بالفعل']],
            ], 422);
        }

        $sibling = $this->newestSibling($name);

        $materialType = $request->input('material_type');
        if (($materialType === null || trim((string) $materialType) === '') && $sibling) {
            $materialType = $sibling->material_type;
        }

        $selectedSizes = $request->input('selected_sizes');
        if (($selectedSizes === null || $selectedSizes === []) && $sibling) {
            $selectedSizes = $sibling->selected_sizes;
        }

        $printTypes = $request->input('print_types');
        if ($printTypes === null && $sibling) {
            $printTypes = $sibling->print_types;
        }

        $colors = $request->input('colors');
        if ($colors === null && $sibling) {
            $colors = $sibling->colors;
        }

        $extraOptions = $request->input('extra_options');
        if ($extraOptions === null && $sibling) {
            $extraOptions = $sibling->extra_options;
        }

        $doubleFace = $request->has('double_face')
            ? $request->boolean('double_face')
            : ($sibling?->double_face ?? false);

        $material = ProductMaterial::create([
            'name' => $name,
            'material_type' => $materialType,
            'selected_sizes' => $selectedSizes,
            'print_types' => $printTypes,
            'colors' => $colors,
            'double_face' => $doubleFace,
            'extra_options' => $extraOptions,
            'price' => round((float) $request->input('price', 0) * 1.10, 4),
            'weight_grams' => $weightGrams,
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

        if (! $material) {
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

        if (! $material) {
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

        $name = $request->has('name') ? trim((string) $request->name) : $material->name;
        $weightGrams = $request->has('weight_grams')
            ? ($request->input('weight_grams') === null || $request->input('weight_grams') === ''
                ? null
                : (int) $request->input('weight_grams'))
            : $material->weight_grams;

        if ($this->nameWeightTaken($name, $weightGrams !== null ? (int) $weightGrams : null, (int) $material->id)) {
            return response()->json([
                'success' => false,
                'message' => 'هذه الخامة بنفس الوزن موجودة بالفعل',
                'errors' => ['name' => ['هذه الخامة بنفس الوزن موجودة بالفعل']],
            ], 422);
        }

        $material->update([
            'name' => $name,
            'material_type' => $request->has('material_type') ? $request->material_type : $material->material_type,
            'selected_sizes' => $request->has('selected_sizes') ? $request->selected_sizes : $material->selected_sizes,
            'print_types' => $request->has('print_types') ? $request->print_types : $material->print_types,
            'colors' => $request->has('colors') ? $request->colors : $material->colors,
            'double_face' => $request->has('double_face') ? $request->boolean('double_face') : $material->double_face,
            'extra_options' => $request->has('extra_options') ? $request->extra_options : $material->extra_options,
            'price' => $request->has('price') ? round((float) $request->price * 1.10, 4) : $material->price,
            'weight_grams' => $weightGrams,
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

        if (! $material) {
            return response()->json([
                'success' => false,
                'message' => 'Material not found',
            ], 404);
        }

        $blocker = app(\App\Services\MaterialStockService::class)->deletionBlocker('product_material_id', (int) $material->id);
        if ($blocker) {
            return response()->json(['success' => false, 'message' => $blocker], 422);
        }

        $material->delete();

        return response()->json([
            'success' => true,
            'message' => 'Material deleted successfully',
        ]);
    }

    /**
     * Same material name may exist with different weights; block duplicate name+weight.
     * Null weight is its own bucket.
     */
    private function nameWeightTaken(string $name, ?int $weightGrams, ?int $ignoreId = null): bool
    {
        $query = ProductMaterial::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($name))]);

        if ($weightGrams === null) {
            $query->whereNull('weight_grams');
        } else {
            $query->where('weight_grams', $weightGrams);
        }

        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->exists();
    }

    private function newestSibling(string $name): ?ProductMaterial
    {
        return ProductMaterial::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($name))])
            ->orderByDesc('id')
            ->first();
    }
}
