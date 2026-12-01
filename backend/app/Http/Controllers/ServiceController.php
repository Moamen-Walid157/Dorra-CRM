<?php

namespace App\Http\Controllers;

use App\Models\Service;
use App\Models\ServiceSettingsHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class ServiceController extends Controller
{
    public function index(Request $request)
    {
        $q = Service::with('serviceGroup');
        if ($request->has('service_group_id')) {
            $q->where('service_group_id', $request->service_group_id);
        }
        $items = $q->orderBy('service_group_id')->orderBy('sort_order')->orderBy('name')->get()->map(fn ($s) => $this->toItem($s));
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'service_group_id' => 'required|integer|exists:service_groups,id',
            'name' => 'required|string|max:150',
            'value' => 'required|string|max:50',
            'sort_order' => 'nullable|integer|min:0',
            'price' => 'nullable|numeric|min:0',
            'pin_price' => 'nullable|boolean',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $s = Service::create([
            'service_group_id' => $request->service_group_id,
            'name' => $request->name,
            'value' => $request->value,
            'sort_order' => (int) ($request->sort_order ?? 0),
            'price' => $request->has('price') ? $request->price : null,
            'pin_price' => (bool) ($request->input('pin_price', false)),
        ]);
        $s->load('serviceGroup');
        ServiceSettingsHistory::create([
            'entity_type' => 'service',
            'entity_id' => $s->id,
            'action' => 'created',
            'new_data' => $s->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تمت الإضافة', 'data' => $this->toItem($s)], 201);
    }

    public function update(Request $request, $id)
    {
        $s = Service::with('serviceGroup')->find($id);
        if (!$s) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $old = $s->toArray();
        $v = Validator::make($request->all(), [
            'name' => 'sometimes|string|max:150',
            'value' => 'sometimes|string|max:50',
            'sort_order' => 'sometimes|integer|min:0',
            'price' => 'nullable|numeric|min:0',
            'pin_price' => 'nullable|boolean',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        if ($request->has('name')) $s->name = $request->name;
        if ($request->has('value')) $s->value = $request->value;
        if ($request->has('sort_order')) $s->sort_order = (int) $request->sort_order;
        if (array_key_exists('price', $request->all())) $s->price = $request->price ? $request->price : null;
        if ($request->has('pin_price')) {
            $s->pin_price = (bool) $request->boolean('pin_price');
        }
        $s->save();
        ServiceSettingsHistory::create([
            'entity_type' => 'service',
            'entity_id' => $s->id,
            'action' => 'updated',
            'old_data' => $old,
            'new_data' => $s->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تم التحديث', 'data' => $this->toItem($s)]);
    }

    public function destroy($id)
    {
        $s = Service::find($id);
        if (!$s) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $old = $s->toArray();
        $s->delete();
        ServiceSettingsHistory::create([
            'entity_type' => 'service',
            'entity_id' => $id,
            'action' => 'deleted',
            'old_data' => $old,
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'تم الحذف']);
    }

    private function toItem(Service $s): array
    {
        return [
            'id' => $s->id,
            'service_group_id' => $s->service_group_id,
            'service_group_name' => $s->serviceGroup?->name ?? '',
            'service_group_value' => $s->serviceGroup?->value ?? '',
            'name' => $s->name,
            'value' => $s->value,
            'sort_order' => $s->sort_order,
            'price' => $s->price !== null ? (string) $s->price : null,
            'pin_price' => (bool) ($s->pin_price ?? false),
        ];
    }
}
