<?php

namespace App\Http\Controllers;

use App\Models\InventoryType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class InventoryTypeController extends Controller
{
    public function index()
    {
        $items = InventoryType::orderBy('name')->get()->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->name,
        ]);
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'name' => 'required|string|max:150',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $r = InventoryType::create(['name' => $request->name]);
        return response()->json([
            'success' => true,
            'message' => 'تمت الإضافة',
            'data' => ['id' => $r->id, 'name' => $r->name],
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $r = InventoryType::find($id);
        if (!$r) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $v = Validator::make($request->all(), [
            'name' => 'required|string|max:150',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation error', 'errors' => $v->errors()], 422);
        }
        $r->name = $request->name;
        $r->save();
        return response()->json([
            'success' => true,
            'message' => 'تم التحديث',
            'data' => ['id' => $r->id, 'name' => $r->name],
        ]);
    }

    public function destroy($id)
    {
        $r = InventoryType::find($id);
        if (!$r) {
            return response()->json(['success' => false, 'message' => 'Not found'], 404);
        }
        $r->delete();
        return response()->json(['success' => true, 'message' => 'تم الحذف']);
    }
}
