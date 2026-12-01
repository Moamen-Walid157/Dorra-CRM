<?php

namespace App\Http\Controllers;

use App\Models\BindingRingCountSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class BindingRingCountSettingController extends Controller
{
    /** إعدادات عدد الحلقات */
    public function index()
    {
        $items = BindingRingCountSetting::orderBy('binding_type')->orderBy('thickness_id')->get()
            ->map(fn ($item) => [
                'id' => (string) $item->id,
                'typeId' => $item->binding_type,
                'typeLabel' => $item->binding_type === '3' ? 'بلاستيك' : ($item->binding_type === '1' ? 'دبل واير' : $item->binding_type),
                'thicknessId' => $item->thickness_id,
                'thicknessLabel' => $item->thickness_id,
                'sizeId' => $item->paper_size_id,
                'sizeLabel' => $item->paper_size_id,
                'topRings' => (string) $item->top_rings,
                'sideRings' => (string) $item->side_rings,
            ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'binding_type' => 'required|string|max:10',
            'thickness_id' => 'required|string|max:20',
            'paper_size_id' => 'required|string|max:20',
            'top_rings' => 'required|integer|min:0',
            'side_rings' => 'required|integer|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $item = BindingRingCountSetting::create([
            'binding_type' => $request->binding_type,
            'thickness_id' => $request->thickness_id,
            'paper_size_id' => $request->paper_size_id,
            'top_rings' => $request->top_rings,
            'side_rings' => $request->side_rings,
        ]);
        $typeLabel = $item->binding_type === '3' ? 'بلاستيك' : ($item->binding_type === '1' ? 'دبل واير' : $item->binding_type);
        return response()->json([
            'success' => true,
            'message' => 'Created',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->binding_type,
                'typeLabel' => $typeLabel,
                'thicknessId' => $item->thickness_id,
                'thicknessLabel' => $item->thickness_id,
                'sizeId' => $item->paper_size_id,
                'sizeLabel' => $item->paper_size_id,
                'topRings' => (string) $item->top_rings,
                'sideRings' => (string) $item->side_rings,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = BindingRingCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $typeLabel = $item->binding_type === '3' ? 'بلاستيك' : ($item->binding_type === '1' ? 'دبل واير' : $item->binding_type);
        return response()->json([
            'success' => true,
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->binding_type,
                'typeLabel' => $typeLabel,
                'thicknessId' => $item->thickness_id,
                'thicknessLabel' => $item->thickness_id,
                'sizeId' => $item->paper_size_id,
                'sizeLabel' => $item->paper_size_id,
                'topRings' => (string) $item->top_rings,
                'sideRings' => (string) $item->side_rings,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = BindingRingCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'binding_type' => 'sometimes|string|max:10',
            'thickness_id' => 'sometimes|string|max:20',
            'paper_size_id' => 'sometimes|string|max:20',
            'top_rings' => 'sometimes|integer|min:0',
            'side_rings' => 'sometimes|integer|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        if ($request->has('binding_type')) $item->binding_type = $request->binding_type;
        if ($request->has('thickness_id')) $item->thickness_id = $request->thickness_id;
        if ($request->has('paper_size_id')) $item->paper_size_id = $request->paper_size_id;
        if ($request->has('top_rings')) $item->top_rings = $request->top_rings;
        if ($request->has('side_rings')) $item->side_rings = $request->side_rings;
        $item->save();
        $typeLabel = $item->binding_type === '3' ? 'بلاستيك' : ($item->binding_type === '1' ? 'دبل واير' : $item->binding_type);
        return response()->json([
            'success' => true,
            'message' => 'Updated',
            'data' => [
                'id' => (string) $item->id,
                'typeId' => $item->binding_type,
                'typeLabel' => $typeLabel,
                'thicknessId' => $item->thickness_id,
                'thicknessLabel' => $item->thickness_id,
                'sizeId' => $item->paper_size_id,
                'sizeLabel' => $item->paper_size_id,
                'topRings' => (string) $item->top_rings,
                'sideRings' => (string) $item->side_rings,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = BindingRingCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
