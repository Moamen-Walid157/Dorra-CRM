<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrWorkShift;
use App\Models\Hr\HrEmployeeShift;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrWorkShiftController extends Controller
{
    public function index(): JsonResponse
    {
        $shifts = HrWorkShift::orderBy('shift_name')->get();
        return response()->json(['data' => $shifts]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'shift_name' => 'required|string|max:255',
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'required|date_format:H:i',
            'shift_type' => 'nullable|in:fixed,variable,flexible',
            'working_days' => 'nullable|array',
            'grace_period_minutes' => 'nullable|integer|min:0',
        ]);

        $shift = HrWorkShift::create($data);
        return response()->json(['data' => $shift, 'message' => 'تم إنشاء الشيفت بنجاح'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $shift = HrWorkShift::findOrFail($id);
        $data = $request->validate([
            'shift_name' => 'sometimes|required|string|max:255',
            'start_time' => 'sometimes|required|date_format:H:i',
            'end_time' => 'sometimes|required|date_format:H:i',
            'shift_type' => 'nullable|in:fixed,variable,flexible',
            'working_days' => 'nullable|array',
            'grace_period_minutes' => 'nullable|integer|min:0',
        ]);

        $shift->update($data);
        return response()->json(['data' => $shift, 'message' => 'تم تحديث الشيفت بنجاح']);
    }

    public function destroy(int $id): JsonResponse
    {
        $shift = HrWorkShift::findOrFail($id);
        if ($shift->employeeShifts()->where('is_current', true)->exists()) {
            return response()->json(['message' => 'لا يمكن حذف الشيفت لأنه مُعيَّن لموظفين'], 422);
        }
        $shift->delete();
        return response()->json(['message' => 'تم حذف الشيفت بنجاح']);
    }

    public function assignToEmployee(Request $request, int $employeeId): JsonResponse
    {
        $data = $request->validate([
            'shift_id' => 'required|exists:hr_work_shifts,id',
            'start_date' => 'required|date',
        ]);

        HrEmployeeShift::where('employee_id', $employeeId)->where('is_current', true)->update([
            'is_current' => false,
            'end_date' => $data['start_date'],
        ]);

        $employeeShift = HrEmployeeShift::create([
            'employee_id' => $employeeId,
            'shift_id' => $data['shift_id'],
            'start_date' => $data['start_date'],
            'is_current' => true,
        ]);

        return response()->json(['data' => $employeeShift->load('shift'), 'message' => 'تم تعيين الشيفت بنجاح']);
    }
}
