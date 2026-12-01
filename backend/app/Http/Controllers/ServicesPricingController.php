<?php

namespace App\Http\Controllers;

use App\Models\ServicesPricing;
use App\Models\ServiceSettingsHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class ServicesPricingController extends Controller
{
    public function toItem($row)
    {
        return [
            'id' => (string) $row->id,
            'group' => $row->group_name,
            'service' => $row->service_name,
            'from' => (string) $row->quantity_from,
            'to' => (string) $row->quantity_to,
            'price' => (string) $row->price,
        ];
    }

    public function index()
    {
        $items = ServicesPricing::orderBy('group_name')->orderBy('quantity_from')->get()->map([$this, 'toItem']);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'group' => 'required|string|max:150',
            'service' => 'required|string|max:150',
            'from' => 'required|integer|min:0',
            'to' => 'required|integer|min:0',
            'price' => 'required|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $row = ServicesPricing::create([
            'group_name' => $request->group,
            'service_name' => $request->service,
            'quantity_from' => (int) $request->from,
            'quantity_to' => (int) $request->to,
            'price' => $request->price,
        ]);
        ServiceSettingsHistory::create([
            'entity_type' => 'pricing',
            'entity_id' => $row->id,
            'action' => 'created',
            'new_data' => $row->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'Created', 'data' => $this->toItem($row)], 201);
    }

    public function show($id)
    {
        $row = ServicesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        return response()->json(['success' => true, 'data' => $this->toItem($row)]);
    }

    public function update(Request $request, $id)
    {
        $row = ServicesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'from' => 'sometimes|integer|min:0',
            'to' => 'sometimes|integer|min:0',
            'price' => 'sometimes|numeric|min:0',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $old = $row->toArray();
        if ($request->has('from')) $row->quantity_from = (int) $request->from;
        if ($request->has('to')) $row->quantity_to = (int) $request->to;
        if ($request->has('price')) $row->price = $request->price;
        $row->save();
        ServiceSettingsHistory::create([
            'entity_type' => 'pricing',
            'entity_id' => $row->id,
            'action' => 'updated',
            'old_data' => $old,
            'new_data' => $row->toArray(),
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'Updated', 'data' => $this->toItem($row)]);
    }

    public function destroy($id)
    {
        $row = ServicesPricing::find($id);
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $old = $row->toArray();
        $row->delete();
        ServiceSettingsHistory::create([
            'entity_type' => 'pricing',
            'entity_id' => $id,
            'action' => 'deleted',
            'old_data' => $old,
            'user_id' => Auth::id(),
        ]);
        return response()->json(['success' => true, 'message' => 'Deleted']);
    }
}
