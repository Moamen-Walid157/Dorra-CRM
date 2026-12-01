<?php

namespace App\Http\Controllers;

use App\Models\StandSizeSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class StandSizeSettingController extends Controller
{
    public function show($rollUpType)
    {
        $setting = StandSizeSetting::firstOrCreate(
            ['roll_up_type' => $rollUpType],
            ['enabled_size_ids' => []]
        );

        return response()->json([
            'success' => true,
            'data' => [
                'roll_up_type' => $setting->roll_up_type,
                'enabled_size_ids' => $setting->enabled_size_ids ?? [],
            ],
        ]);
    }

    public function update(Request $request, $rollUpType)
    {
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

        $setting = StandSizeSetting::updateOrCreate(
            ['roll_up_type' => $rollUpType],
            ['enabled_size_ids' => $request->enabled_size_ids]
        );

        return response()->json([
            'success' => true,
            'message' => 'Setting updated successfully',
            'data' => [
                'roll_up_type' => $setting->roll_up_type,
                'enabled_size_ids' => $setting->enabled_size_ids,
            ],
        ]);
    }
}
