<?php

namespace App\Http\Controllers;

use App\Models\ServiceGroup;
use App\Models\ServiceSettingsHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class ServiceGroupController extends Controller
{
    public function index()
    {
        $items = ServiceGroup::with('services')->orderBy('sort_order')->orderBy('name')->get()->map(function ($g) {
            return [
                'id' => $g->id,
                'name' => $g->name,
                'value' => $g->value,
                'sort_order' => $g->sort_order,
                'services' => $g->services->map(fn ($s) => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'value' => $s->value,
                    'sort_order' => $s->sort_order,
                    'price' => $s->price !== null ? (string) $s->price : null,
                    'pin_price' => (bool) ($s->pin_price ?? false),
                ])->values()->all(),
            ];
        });
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'name' => 'required|string|max:150',
            'value' => 'required|string|max:50|unique:service_groups,value',
            'sort_order' => 'nullable|integer|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $g = ServiceGroup::create([
            'name' => $request->name,
            'value' => $request->value,
            'sort_order' => (int) ($request->sort_order ?? 0),
        ]);
        ServiceSettingsHistory::create([
            'entity_type' => 'group',
            'entity_id' => $g->id,
            'action' => 'created',
            'new_data' => $g->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تمت الإضافة', 'data' => $this->toItem($g)], 201);
    }

    public function update(Request $request, $id)
    {
        $g = ServiceGroup::find($id);
        if (!$g) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $old = $g->toArray();
        $v = Validator::make($request->all(), [
            'name' => 'sometimes|string|max:150',
            'value' => 'sometimes|string|max:50|unique:service_groups,value,' . $id,
            'sort_order' => 'sometimes|integer|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('name')) $g->name = $request->name;
        if ($request->has('value')) $g->value = $request->value;
        if ($request->has('sort_order')) $g->sort_order = (int) $request->sort_order;
        $g->save();
        ServiceSettingsHistory::create([
            'entity_type' => 'group',
            'entity_id' => $g->id,
            'action' => 'updated',
            'old_data' => $old,
            'new_data' => $g->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تم التحديث', 'data' => $this->toItem($g)]);
    }

    public function destroy($id)
    {
        $g = ServiceGroup::find($id);
        if (!$g) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $old = $g->toArray();
        $g->delete();
        ServiceSettingsHistory::create([
            'entity_type' => 'group',
            'entity_id' => $id,
            'action' => 'deleted',
            'old_data' => $old,
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تم الحذف']);
    }

    private function toItem(ServiceGroup $g): array
    {
        $g->load('services');
        return [
            'id' => $g->id,
            'name' => $g->name,
            'value' => $g->value,
            'sort_order' => $g->sort_order,
            'services' => $g->services->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'value' => $s->value,
                'sort_order' => $s->sort_order,
                'price' => $s->price !== null ? (string) $s->price : null,
                'pin_price' => (bool) ($s->pin_price ?? false),
            ])->values()->all(),
        ];
    }
}
