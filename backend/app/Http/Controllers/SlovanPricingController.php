<?php

namespace App\Http\Controllers;

use App\Models\SlovanPricing;
use App\Models\SlovanPricingSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class SlovanPricingController extends Controller
{
    /**
     * List all slovan pricing records (سجل تسعير السلوفان).
     */
    public function index()
    {
        $items = SlovanPricing::with('slovanType:id,name')
            ->orderBy('slovan_type_id')
            ->orderBy('size')
            ->get()
            ->map(function ($item) {
                return [
                    'id' => (string) $item->id,
                    'slovan_type_id' => $item->slovan_type_id,
                    'typeId' => (string) $item->slovan_type_id,
                    'typeLabel' => $item->slovanType?->name ?? '',
                    'size' => $item->size,
                    'sizeId' => $item->size,
                    'sizeLabel' => $item->size,
                    'quantity_from' => (string) $item->quantity_from,
                    'quantity_to' => (string) $item->quantity_to,
                    'from' => (string) $item->quantity_from,
                    'to' => (string) $item->quantity_to,
                    'price' => (string) $item->price,
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    /**
     * Store a new slovan pricing record.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'slovan_type_id' => 'required|integer|exists:slovan_types,id',
            'size' => 'required|string|max:50',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
            'price' => 'required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $item = SlovanPricing::create([
            'slovan_type_id' => $request->slovan_type_id,
            'size' => $request->size,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
            'price' => $request->price,
        ]);

        $item->load('slovanType:id,name');

        return response()->json([
            'success' => true,
            'message' => 'Slovan pricing created successfully',
            'data' => [
                'id' => (string) $item->id,
                'slovan_type_id' => $item->slovan_type_id,
                'typeId' => (string) $item->slovan_type_id,
                'typeLabel' => $item->slovanType?->name ?? '',
                'size' => $item->size,
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ], 201);
    }

    /**
     * Show a single slovan pricing record.
     */
    public function show($id)
    {
        $item = SlovanPricing::with('slovanType:id,name')->find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan pricing not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'typeId' => (string) $item->slovan_type_id,
                'typeLabel' => $item->slovanType?->name ?? '',
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    /**
     * Update a slovan pricing record.
     */
    public function update(Request $request, $id)
    {
        $item = SlovanPricing::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan pricing not found',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'slovan_type_id' => 'sometimes|required|integer|exists:slovan_types,id',
            'size' => 'sometimes|required|string|max:50',
            'quantity_from' => 'sometimes|required|numeric|min:0',
            'quantity_to' => 'sometimes|required|numeric|min:0',
            'price' => 'sometimes|required|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($request->has('slovan_type_id')) {
            $item->slovan_type_id = $request->slovan_type_id;
        }
        if ($request->has('size')) {
            $item->size = $request->size;
        }
        if ($request->has('quantity_from')) {
            $item->quantity_from = $request->quantity_from;
        }
        if ($request->has('quantity_to')) {
            $item->quantity_to = $request->quantity_to;
        }
        if ($request->has('price')) {
            $item->price = $request->price;
        }
        $item->save();
        $item->load('slovanType:id,name');

        return response()->json([
            'success' => true,
            'message' => 'Slovan pricing updated successfully',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => (string) $item->slovan_type_id,
                'typeLabel' => $item->slovanType?->name ?? '',
                'sizeId' => $item->size,
                'sizeLabel' => $item->size,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
                'price' => (string) $item->price,
            ],
        ]);
    }

    /**
     * Delete a slovan pricing record.
     */
    public function destroy($id)
    {
        $item = SlovanPricing::find($id);

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Slovan pricing not found',
            ], 404);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Slovan pricing deleted successfully',
        ]);
    }

    /**
     * Get minimum settings (قيمة الحد الأدنى بالجنيه).
     */
    public function getSettings()
    {
        $setting = SlovanPricingSetting::first();

        if (!$setting) {
            $setting = SlovanPricingSetting::create([
                'min_by_size' => 0,
                'min_per_meter' => 0,
            ]);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'min_by_size' => (string) $setting->min_by_size,
                'min_per_meter' => (string) $setting->min_per_meter,
            ],
        ]);
    }

    /**
     * Update minimum settings.
     */
    public function updateSettings(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'min_by_size' => 'nullable|numeric|min:0',
            'min_per_meter' => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $setting = SlovanPricingSetting::first();

        if (!$setting) {
            $setting = SlovanPricingSetting::create([
                'min_by_size' => $request->input('min_by_size', 0),
                'min_per_meter' => $request->input('min_per_meter', 0),
            ]);
        } else {
            if ($request->has('min_by_size')) {
                $setting->min_by_size = $request->min_by_size;
            }
            if ($request->has('min_per_meter')) {
                $setting->min_per_meter = $request->min_per_meter;
            }
            $setting->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Settings updated successfully',
            'data' => [
                'min_by_size' => (string) $setting->min_by_size,
                'min_per_meter' => (string) $setting->min_per_meter,
            ],
        ]);
    }
}
