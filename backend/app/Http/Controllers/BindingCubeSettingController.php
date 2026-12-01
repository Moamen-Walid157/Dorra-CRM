<?php

namespace App\Http\Controllers;

use App\Models\BindingCubeSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class BindingCubeSettingController extends Controller
{
    /** أنواع ومقاسات التكعيب - إعدادات التجليد (single row) */
    public function show()
    {
        $item = BindingCubeSetting::first();
        if (!$item) {
            $item = BindingCubeSetting::create([
                'plastic_enabled' => true,
                'plastic_size_ids' => ['21', '23', '26', '27', '28'],
                'double_wire_enabled' => true,
                'double_wire_size_ids' => ['2', '7', '9', '10', '11', '12', '13'],
                'spiral_enabled' => false,
                'spiral_size_ids' => ['14', '15', '16', '17', '18', '19', '20'],
            ]);
        }
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'plasticEnabled' => (bool) $item->plastic_enabled,
                'plasticSizeIds' => $item->plastic_size_ids ?? [],
                'doubleWireEnabled' => (bool) $item->double_wire_enabled,
                'doubleWireSizeIds' => $item->double_wire_size_ids ?? [],
                'spiralEnabled' => (bool) $item->spiral_enabled,
                'spiralSizeIds' => $item->spiral_size_ids ?? [],
            ],
        ]);
    }

    public function update(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'plastic_enabled' => 'sometimes|boolean',
            'plastic_size_ids' => 'sometimes|array',
            'plastic_size_ids.*' => 'string',
            'double_wire_enabled' => 'sometimes|boolean',
            'double_wire_size_ids' => 'sometimes|array',
            'double_wire_size_ids.*' => 'string',
            'spiral_enabled' => 'sometimes|boolean',
            'spiral_size_ids' => 'sometimes|array',
            'spiral_size_ids.*' => 'string',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }

        $item = BindingCubeSetting::first();
        if (!$item) {
            $item = BindingCubeSetting::create([]);
        }
        if ($request->has('plastic_enabled')) $item->plastic_enabled = $request->boolean('plastic_enabled');
        if ($request->has('plastic_size_ids')) $item->plastic_size_ids = $request->plastic_size_ids;
        if ($request->has('double_wire_enabled')) $item->double_wire_enabled = $request->boolean('double_wire_enabled');
        if ($request->has('double_wire_size_ids')) $item->double_wire_size_ids = $request->double_wire_size_ids;
        if ($request->has('spiral_enabled')) $item->spiral_enabled = $request->boolean('spiral_enabled');
        if ($request->has('spiral_size_ids')) $item->spiral_size_ids = $request->spiral_size_ids;
        $item->save();

        return response()->json([
            'success' => true,
            'message' => 'Binding cube settings updated',
            'data' => [
                'id' => (string) $item->id,
                'plasticEnabled' => (bool) $item->plastic_enabled,
                'plasticSizeIds' => $item->plastic_size_ids ?? [],
                'doubleWireEnabled' => (bool) $item->double_wire_enabled,
                'doubleWireSizeIds' => $item->double_wire_size_ids ?? [],
                'spiralEnabled' => (bool) $item->spiral_enabled,
                'spiralSizeIds' => $item->spiral_size_ids ?? [],
            ],
        ]);
    }
}
