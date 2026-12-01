<?php

namespace App\Http\Controllers;

use App\Models\MaterialSizeSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class MaterialSizeSettingController extends Controller
{
    public const CATEGORIES = [
        'binding_sizes',
        'scanner_sizes',
        'cover_sizes',
        'folder_sizes',
        'slovan_sizes',
    ];

    public function show($category)
    {
        if (!in_array($category, self::CATEGORIES, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid category',
            ], 422);
        }

        $setting = MaterialSizeSetting::firstOrCreate(
            ['category' => $category],
            ['enabled_size_ids' => []]
        );

        return response()->json([
            'success' => true,
            'data' => [
                'category' => $setting->category,
                'enabled_size_ids' => $setting->enabled_size_ids ?? [],
            ],
        ]);
    }

    public function update(Request $request, $category)
    {
        if (!in_array($category, self::CATEGORIES, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid category',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'enabled_size_ids' => 'required|array',
            'enabled_size_ids.*' => 'nullable',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $setting = MaterialSizeSetting::updateOrCreate(
            ['category' => $category],
            ['enabled_size_ids' => $request->enabled_size_ids]
        );

        return response()->json([
            'success' => true,
            'message' => 'Setting updated successfully',
            'data' => [
                'category' => $setting->category,
                'enabled_size_ids' => $setting->enabled_size_ids,
            ],
        ]);
    }
}
