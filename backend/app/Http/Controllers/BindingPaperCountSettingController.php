<?php

namespace App\Http\Controllers;

use App\Models\BindingPaperCountSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class BindingPaperCountSettingController extends Controller
{
    /** إعدادات كمية الورق للنسخة */
    public function index()
    {
        $items = BindingPaperCountSetting::orderBy('binding_type')->orderBy('thickness_id')->get()
            ->map(fn ($item) => [
                'id' => (string) $item->id,
                'typeId' => $item->binding_type,
                'typeLabel' => $item->binding_type === '3' ? 'بلاستيك' : ($item->binding_type === '1' ? 'دبل واير' : $item->binding_type),
                'thicknessId' => $item->thickness_id,
                'thicknessLabel' => $item->thickness_id,
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
            ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'binding_type' => 'required|string|max:10',
            'thickness_id' => 'required|string|max:20',
            'quantity_from' => 'required|numeric|min:0',
            'quantity_to' => 'required|numeric|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        $item = BindingPaperCountSetting::create([
            'binding_type' => $request->binding_type,
            'thickness_id' => $request->thickness_id,
            'quantity_from' => $request->quantity_from,
            'quantity_to' => $request->quantity_to,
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
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
            ],
        ], 201);
    }

    public function show($id)
    {
        $item = BindingPaperCountSetting::find($id);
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
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
            ],
        ]);
    }

    public function update(Request $request, $id)
    {
        $item = BindingPaperCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $validator = Validator::make($request->all(), [
            'binding_type' => 'sometimes|string|max:10',
            'thickness_id' => 'sometimes|string|max:20',
            'quantity_from' => 'sometimes|numeric|min:0',
            'quantity_to' => 'sometimes|numeric|min:0',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $validator->errors()], 422);
        }
        if ($request->has('binding_type')) $item->binding_type = $request->binding_type;
        if ($request->has('thickness_id')) $item->thickness_id = $request->thickness_id;
        if ($request->has('quantity_from')) $item->quantity_from = $request->quantity_from;
        if ($request->has('quantity_to')) $item->quantity_to = $request->quantity_to;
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
                'from' => (string) $item->quantity_from,
                'to' => (string) $item->quantity_to,
            ],
        ]);
    }

    public function destroy($id)
    {
        $item = BindingPaperCountSetting::find($id);
        if (!$item) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $item->delete();
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
