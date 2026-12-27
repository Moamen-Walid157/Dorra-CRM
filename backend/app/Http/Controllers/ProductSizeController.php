<?php

namespace App\Http\Controllers;

use App\Models\ProductMaterial;
use App\Models\ProductSize;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductSizeController extends Controller
{
    public function index()
    {
        $sizes = ProductSize::orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $sizes,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'farkh_type' => 'nullable|string|max:50',
            'count_from_a3' => 'nullable|string|max:20',
            'length_m' => 'nullable|string|max:20',
            'width_m' => 'nullable|string|max:20',
            'sort_order' => 'nullable|integer|min:0',
            'deduct_from_roll' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $size = ProductSize::create([
            'name' => $request->name,
            'farkh_type' => $request->input('farkh_type'),
            'count_from_a3' => $request->input('count_from_a3'),
            'length_m' => $request->input('length_m'),
            'width_m' => $request->input('width_m'),
            'sort_order' => $request->input('sort_order'),
            'deduct_from_roll' => $request->boolean('deduct_from_roll'),
            'price' => round((float) $request->input('price', 0) * 1.10, 4),
        ]);

        // Add this size to all materials (الخامات) so they work with it
        $sizeName = $size->name;
        ProductMaterial::query()->chunkById(100, function ($materials) use ($sizeName) {
            foreach ($materials as $material) {
                $current = is_array($material->selected_sizes) ? $material->selected_sizes : [];
                if (!in_array($sizeName, $current, true)) {
                    $material->selected_sizes = array_values(array_merge($current, [$sizeName]));
                    $material->save();
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Size created successfully',
            'data' => $size,
        ], 201);
    }

    public function show($id)
    {
        $size = ProductSize::find($id);

        if (!$size) {
            return response()->json([
                'success' => false,
                'message' => 'Size not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $size,
        ]);
    }

    public function update(Request $request, $id)
    {
        $size = ProductSize::find($id);

        if (!$size) {
            return response()->json([
                'success' => false,
                'message' => 'Size not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'farkh_type' => 'nullable|string|max:50',
            'count_from_a3' => 'nullable|string|max:20',
            'length_m' => 'nullable|string|max:20',
            'width_m' => 'nullable|string|max:20',
            'sort_order' => 'nullable|integer|min:0',
            'deduct_from_roll' => 'nullable|boolean',
            'price' => 'sometimes|nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = [
            'name' => $request->has('name') ? $request->name : $size->name,
            'price' => $request->has('price') ? round((float) $request->price * 1.10, 4) : $size->price,
        ];
        if ($request->has('farkh_type')) {
            $data['farkh_type'] = $request->farkh_type;
        }
        if ($request->has('count_from_a3')) {
            $data['count_from_a3'] = $request->count_from_a3;
        }
        if ($request->has('length_m')) {
            $data['length_m'] = $request->length_m;
        }
        if ($request->has('width_m')) {
            $data['width_m'] = $request->width_m;
        }
        if ($request->has('sort_order')) {
            $data['sort_order'] = $request->sort_order;
        }
        if ($request->has('deduct_from_roll')) {
            $data['deduct_from_roll'] = $request->boolean('deduct_from_roll');
        }
        $oldName = (string) $size->name;
        \Illuminate\Support\Facades\DB::transaction(function () use ($size, $data, $oldName) {
            $size->update($data);
            $newName = (string) $size->name;
            if ($oldName !== $newName) {
                foreach (ProductMaterial::all() as $material) {
                    $selected = is_array($material->selected_sizes) ? $material->selected_sizes : [];
                    $changed = false;
                    foreach ($selected as $i => $name) {
                        if ((string) $name === $oldName) {
                            $selected[$i] = $newName;
                            $changed = true;
                        }
                    }
                    if ($changed) {
                        $material->selected_sizes = array_values(array_unique($selected));
                        $material->save();
                    }
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Size updated successfully',
            'data' => $size,
        ]);
    }

    public function destroy($id)
    {
        $size = ProductSize::find($id);

        if (!$size) {
            return response()->json([
                'success' => false,
                'message' => 'Size not found',
            ], 404);
        }

        $blocker = app(\App\Services\MaterialStockService::class)->deletionBlocker('product_size_id', (int) $size->id);
        if ($blocker) {
            return response()->json(['success' => false, 'message' => $blocker], 422);
        }

        \Illuminate\Support\Facades\DB::transaction(function () use ($size) {
            foreach (ProductMaterial::all() as $material) {
                $selected = is_array($material->selected_sizes) ? $material->selected_sizes : [];
                if (in_array($size->name, $selected, true)) {
                    $remaining = array_values(array_filter($selected, fn ($name) => $name !== $size->name));
                    // An empty list means every size; keep the old name only if nothing remains
                    // so deleting the last assigned size does not silently enable all sizes.
                    $material->selected_sizes = $remaining !== [] ? $remaining : $selected;
                    $material->save();
                }
            }
            $size->delete();
        });

        return response()->json([
            'success' => true,
            'message' => 'Size deleted successfully',
        ]);
    }
}
