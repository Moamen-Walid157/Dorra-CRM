<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrDepartment;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrDepartmentController extends Controller
{
    public function index(): JsonResponse
    {
        $departments = HrDepartment::with(['parent', 'manager'])->orderBy('department_name')->get();
        return response()->json(['data' => $departments]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'department_name' => 'required|string|max:255',
            'parent_department_id' => 'nullable|exists:hr_departments,id',
            'manager_employee_id' => 'nullable|exists:hr_employees,id',
        ]);

        $dept = HrDepartment::create($data);
        $dept->load(['parent', 'manager']);
        return response()->json(['data' => $dept, 'message' => 'تم إنشاء القسم بنجاح'], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $dept = HrDepartment::findOrFail($id);
        $data = $request->validate([
            'department_name' => 'sometimes|required|string|max:255',
            'parent_department_id' => 'nullable|exists:hr_departments,id',
            'manager_employee_id' => 'nullable|exists:hr_employees,id',
        ]);

        if (isset($data['parent_department_id']) && $data['parent_department_id'] == $id) {
            return response()->json(['message' => 'لا يمكن أن يكون القسم فرعاً لنفسه'], 422);
        }

        $dept->update($data);
        $dept->load(['parent', 'manager']);
        return response()->json(['data' => $dept, 'message' => 'تم تحديث القسم بنجاح']);
    }

    public function destroy(int $id): JsonResponse
    {
        $dept = HrDepartment::findOrFail($id);
        if ($dept->currentEmployees()->exists()) {
            return response()->json(['message' => 'لا يمكن حذف القسم لوجود موظفين به'], 422);
        }
        $dept->delete();
        return response()->json(['message' => 'تم حذف القسم بنجاح']);
    }

    public function orgChart(): JsonResponse
    {
        $departments = HrDepartment::with([
            'children.children',
            'manager',
            'currentEmployees.employee',
        ])->whereNull('parent_department_id')->get();

        return response()->json(['data' => $departments]);
    }
}
