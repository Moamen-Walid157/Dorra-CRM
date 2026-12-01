<?php

namespace App\Http\Controllers;

use App\Models\Department;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DepartmentController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $departments = Department::with('manager')->get();
        
        return response()->json([
            'success' => true,
            'data' => $departments->map(function ($department) {
                $employeeCount = \App\Models\Employee::where('department', $department->name)->count();
                
                return [
                    'id' => $department->id,
                    'name' => $department->name,
                    'description' => $department->description,
                    'manager' => $department->manager ? [
                        'id' => $department->manager->id,
                        'name' => $department->manager->full_name,
                    ] : null,
                    'employee_count' => $employeeCount,
                    'is_active' => $department->is_active,
                    'status' => $department->is_active ? 'نشط' : 'غير نشط',
                    'created_at' => $department->created_at->format('Y-m-d H:i:s'),
                    'updated_at' => $department->updated_at->format('Y-m-d H:i:s'),
                ];
            }),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255|unique:departments,name',
            'description' => 'nullable|string',
            'manager_id' => 'nullable|exists:employees,id',
            'is_active' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $department = Department::create([
            'name' => $request->name,
            'description' => $request->description,
            'manager_id' => $request->manager_id,
            'is_active' => $request->is_active ?? true,
        ]);

        $department->load('manager');
        $employeeCount = \App\Models\Employee::where('department', $department->name)->count();

        return response()->json([
            'success' => true,
            'message' => 'Department created successfully',
            'data' => [
                'id' => $department->id,
                'name' => $department->name,
                'description' => $department->description,
                'manager' => $department->manager ? [
                    'id' => $department->manager->id,
                    'name' => $department->manager->full_name,
                ] : null,
                'employee_count' => $employeeCount,
                'is_active' => $department->is_active,
                'status' => $department->is_active ? 'نشط' : 'غير نشط',
                'created_at' => $department->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $department->updated_at->format('Y-m-d H:i:s'),
            ],
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(Department $department)
    {
        $department->load('manager');
        $employeeCount = \App\Models\Employee::where('department', $department->name)->count();

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $department->id,
                'name' => $department->name,
                'description' => $department->description,
                'manager' => $department->manager ? [
                    'id' => $department->manager->id,
                    'name' => $department->manager->full_name,
                ] : null,
                'employee_count' => $employeeCount,
                'is_active' => $department->is_active,
                'status' => $department->is_active ? 'نشط' : 'غير نشط',
                'created_at' => $department->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $department->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Department $department)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255|unique:departments,name,' . $department->id,
            'description' => 'nullable|string',
            'manager_id' => 'nullable|exists:employees,id',
            'is_active' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $department->update($request->only(['name', 'description', 'manager_id', 'is_active']));
        $department->load('manager');
        $employeeCount = \App\Models\Employee::where('department', $department->name)->count();

        return response()->json([
            'success' => true,
            'message' => 'Department updated successfully',
            'data' => [
                'id' => $department->id,
                'name' => $department->name,
                'description' => $department->description,
                'manager' => $department->manager ? [
                    'id' => $department->manager->id,
                    'name' => $department->manager->full_name,
                ] : null,
                'employee_count' => $employeeCount,
                'is_active' => $department->is_active,
                'status' => $department->is_active ? 'نشط' : 'غير نشط',
                'created_at' => $department->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $department->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Department $department)
    {
        $department->delete();

        return response()->json([
            'success' => true,
            'message' => 'Department deleted successfully',
        ]);
    }
}

