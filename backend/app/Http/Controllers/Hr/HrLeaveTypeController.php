<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrLeaveType;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrLeaveTypeController extends Controller
{
    public function index(): JsonResponse
    {
        $types = HrLeaveType::orderBy('type_name')->get();
        return response()->json(['data' => $types]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type_name' => 'required|string|max:255',
            'is_paid' => 'nullable|boolean',
            'max_days_per_year' => 'nullable|integer|min:0',
            'carry_over' => 'nullable|boolean',
            'requires_approval' => 'nullable|boolean',
        ]);

        $type = HrLeaveType::create($data);
        return response()->json(['data' => $type, 'message' => 'تم إنشاء نوع الإجازة بنجاح'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $type = HrLeaveType::findOrFail($id);
        $data = $request->validate([
            'type_name' => 'sometimes|required|string|max:255',
            'is_paid' => 'nullable|boolean',
            'max_days_per_year' => 'nullable|integer|min:0',
            'carry_over' => 'nullable|boolean',
            'requires_approval' => 'nullable|boolean',
        ]);

        $type->update($data);
        return response()->json(['data' => $type, 'message' => 'تم تحديث نوع الإجازة بنجاح']);
    }

    public function destroy(int $id): JsonResponse
    {
        $type = HrLeaveType::findOrFail($id);
        if ($type->requests()->exists()) {
            return response()->json(['message' => 'لا يمكن حذف نوع الإجازة لوجود طلبات مرتبطة به'], 422);
        }
        $type->delete();
        return response()->json(['message' => 'تم حذف نوع الإجازة بنجاح']);
    }
}
