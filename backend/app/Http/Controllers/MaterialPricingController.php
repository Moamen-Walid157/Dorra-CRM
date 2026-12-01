<?php

namespace App\Http\Controllers;

use App\Models\MaterialPricing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class MaterialPricingController extends Controller
{
    /**
     * List all material pricing records (تسعير الخامات).
     */
    public function index()
    {
        $items = MaterialPricing::with('productMaterial:id,name,weight_grams')
            ->orderBy('product_material_id')
            ->orderBy('size')
            ->get()
            ->map(function ($item) {
                $name = $item->productMaterial?->name ?? '';
                $wg = $item->productMaterial?->weight_grams;
                $weight = $wg !== null ? $wg . ' جرام' : '—';
                $material_label = $name !== '' ? $name . ' - ' . $weight : '—';
                return [
                    'id' => $item->id,
                    'product_material_id' => $item->product_material_id,
                    'material_label' => $material_label,
                    'size' => $item->size,
                    'price' => (string) $item->price,
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    /**
     * Store a new material pricing record.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'product_material_id' => 'required|integer|exists:product_materials,id',
            'size' => 'required|string|max:100',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Save price as received (frontend applies النسبة before sending)
        $finalPrice = round((float) $request->price, 4);

        // Upsert: update price if (product_material_id, size) already exists to avoid duplicate key
        $item = MaterialPricing::updateOrCreate(
            [
                'product_material_id' => $request->product_material_id,
                'size' => $request->size,
            ],
            ['price' => $finalPrice]
        );

        $item->load('productMaterial:id,name,weight_grams');
        $name = $item->productMaterial?->name ?? '';
        $wg = $item->productMaterial?->weight_grams;
        $weight = $wg !== null ? $wg . ' جرام' : '—';
        $materialLabel = $name !== '' ? $name . ' - ' . $weight : '—';

        return response()->json([
            'success' => true,
            'message' => $item->wasRecentlyCreated ? 'Material pricing created successfully' : 'Material pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'product_material_id' => $item->product_material_id,
                'materialId' => (string) $item->product_material_id,
                'material_label' => $materialLabel,
                'materialLabel' => $materialLabel,
                'size' => $item->size,
                'sizeLabel' => $item->size,
                'price' => (string) $item->price,
            ],
        ], 201);
    }

    /**
     * Show a single material pricing record.
     */
    public function show($id)
    {
        $item = MaterialPricing::with('productMaterial:id,name')->find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Material pricing not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'product_material_id' => $item->product_material_id,
                'material_label' => $item->productMaterial?->name ?? '',
                'size' => $item->size,
                'price' => (string) $item->price,
            ],
        ]);
    }

    /**
     * Update a material pricing record.
     */
    public function update(Request $request, $id)
    {
        $item = MaterialPricing::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Material pricing not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'product_material_id' => 'sometimes|required|integer|exists:product_materials,id',
            'size' => 'sometimes|required|string|max:100',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($request->has('product_material_id')) {
            $item->product_material_id = $request->product_material_id;
        }
        if ($request->has('size')) {
            $item->size = $request->size;
        }
        if ($request->has('price')) {
            $item->price = round((float) $request->price, 4);
        }
        $item->save();
        $item->load('productMaterial:id,name,weight_grams');
        $name = $item->productMaterial?->name ?? '';
        $wg = $item->productMaterial?->weight_grams;
        $weight = $wg !== null ? $wg . ' جرام' : '—';
        $materialLabel = $name !== '' ? $name . ' - ' . $weight : '—';

        return response()->json([
            'success' => true,
            'message' => 'Material pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'product_material_id' => $item->product_material_id,
                'materialId' => (string) $item->product_material_id,
                'material_label' => $materialLabel,
                'materialLabel' => $materialLabel,
                'size' => $item->size,
                'sizeLabel' => $item->size,
                'price' => (string) $item->price,
            ],
        ]);
    }

    /**
     * Delete a material pricing record.
     */
    public function destroy($id)
    {
        $item = MaterialPricing::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Material pricing not found',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Material pricing deleted successfully',
        ]);
    }
}
