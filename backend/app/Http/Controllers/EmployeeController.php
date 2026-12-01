<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\EmployeePermission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class EmployeeController extends Controller
{
    /**
     * Display a listing of the employees.
     */
    public function index()
    {
        $employees = Employee::with('permissions')->get();
        
        return response()->json([
            'success' => true,
            'data' => $employees->map(function ($employee) {
                return [
                    'id' => $employee->id,
                    'full_name' => $employee->full_name,
                    'email' => $employee->email,
                    'phone' => $employee->phone,
                    'department' => $employee->department,
                    'position' => $employee->position,
                    'start_date' => $employee->start_date?->format('Y-m-d'),
                    'salary' => $employee->salary,
                    'permissions' => $employee->permission_names,
                    'created_at' => $employee->created_at->format('Y-m-d H:i:s'),
                    'updated_at' => $employee->updated_at->format('Y-m-d H:i:s'),
                ];
            }),
        ]);
    }

    /**
     * Store a newly created employee in storage.
     */
    public function store(Request $request)
    {
        // Normalize empty strings to null for nullable fields so validation passes
        $input = $request->all();
        if (isset($input['startDate']) && $input['startDate'] === '') {
            $input['startDate'] = null;
        }
        if (isset($input['salary']) && $input['salary'] === '') {
            $input['salary'] = null;
        }
        if (isset($input['phone']) && $input['phone'] === '') {
            $input['phone'] = null;
        }
        $request->merge($input);

        $validator = Validator::make($request->all(), [
            'fullName' => 'required|string|max:255',
            'email' => 'required|email|unique:employees,email|unique:users,email',
            'password' => 'required|string|min:8',
            'passwordConfirmation' => 'required|string|same:password',
            'phone' => 'nullable|string|max:20',
            'department' => 'required|string|max:255',
            'position' => 'required|string|max:255',
            'startDate' => 'nullable|date',
            'salary' => 'nullable|numeric|min:0',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string',
        ], [
            'fullName.required' => 'اسم الموظف مطلوب',
            'email.required' => 'البريد الإلكتروني مطلوب',
            'email.email' => 'البريد الإلكتروني غير صالح',
            'email.unique' => 'البريد الإلكتروني مستخدم مسبقاً',
            'password.required' => 'كلمة المرور مطلوبة',
            'password.min' => 'كلمة المرور يجب أن تكون 8 أحرف على الأقل',
            'passwordConfirmation.required' => 'تأكيد كلمة المرور مطلوب',
            'passwordConfirmation.same' => 'كلمتا المرور غير متطابقتين',
            'department.required' => 'القسم مطلوب',
            'position.required' => 'المنصب مطلوب',
            'startDate.date' => 'تاريخ البدء غير صالح',
            'salary.numeric' => 'الراتب يجب أن يكون رقماً',
            'salary.min' => 'الراتب لا يمكن أن يكون سالباً',
        ]);

        if ($validator->fails()) {
            $errors = $validator->errors();
            $firstMessage = $errors->first();
            return response()->json([
                'success' => false,
                'message' => $firstMessage ?: 'خطأ في التحقق من البيانات',
                'errors' => $errors,
            ], 422);
        }

        try {
            // Create user account for login
            $user = \App\Models\User::create([
                'name' => $request->fullName,
                'email' => $request->email,
                'password' => \Hash::make($request->password),
                'role' => 'employee', // Always set as employee
            ]);

            // Add permissions to user
            if ($request->has('permissions') && is_array($request->permissions)) {
                foreach ($request->permissions as $permission) {
                    \App\Models\UserPermission::create([
                        'user_id' => $user->id,
                        'permission' => $permission,
                    ]);
                }
            }

            // Create employee record
            $employee = Employee::create([
                'user_id' => $user->id,
                'full_name' => $request->fullName,
                'email' => $request->email,
                'phone' => $request->phone,
                'department' => $request->department,
                'position' => $request->position,
                'start_date' => $request->startDate,
                'salary' => $request->salary,
            ]);

            // Also attach permissions to employee for backwards compatibility
            if ($request->has('permissions') && is_array($request->permissions)) {
                foreach ($request->permissions as $permission) {
                    EmployeePermission::create([
                        'employee_id' => $employee->id,
                        'permission' => $permission,
                    ]);
                }
            }

            $employee->load('permissions');

            return response()->json([
                'success' => true,
                'message' => 'تم إضافة الموظف بنجاح',
                'data' => [
                    'id' => $employee->id,
                    'full_name' => $employee->full_name,
                    'email' => $employee->email,
                    'phone' => $employee->phone,
                    'department' => $employee->department,
                    'position' => $employee->position,
                    'start_date' => $employee->start_date?->format('Y-m-d'),
                    'salary' => $employee->salary,
                    'permissions' => $employee->permission_names,
                ],
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'حدث خطأ أثناء إنشاء الموظف: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Display the specified employee.
     */
    public function show($id)
    {
        $employee = Employee::with('permissions')->find($id);

        if (!$employee) {
            return response()->json([
                'success' => false,
                'message' => 'الموظف غير موجود',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $employee->id,
                'full_name' => $employee->full_name,
                'email' => $employee->email,
                'phone' => $employee->phone,
                'department' => $employee->department,
                'position' => $employee->position,
                'start_date' => $employee->start_date?->format('Y-m-d'),
                'salary' => $employee->salary,
                'permissions' => $employee->permission_names,
            ],
        ]);
    }

    /**
     * Update the specified employee in storage.
     */
    public function update(Request $request, $id)
    {
        $employee = Employee::find($id);

        if (!$employee) {
            return response()->json([
                'success' => false,
                'message' => 'الموظف غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'fullName' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|email|unique:employees,email,' . $id,
            'phone' => 'nullable|string|max:20',
            'department' => 'sometimes|required|string|max:255',
            'position' => 'sometimes|required|string|max:255',
            'startDate' => 'nullable|date',
            'salary' => 'nullable|numeric|min:0',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $employee->update([
                'full_name' => $request->fullName ?? $employee->full_name,
                'email' => $request->email ?? $employee->email,
                'phone' => $request->phone ?? $employee->phone,
                'department' => $request->department ?? $employee->department,
                'position' => $request->position ?? $employee->position,
                'start_date' => $request->startDate ?? $employee->start_date,
                'salary' => $request->salary ?? $employee->salary,
            ]);

            // Update user email if changed
            if ($employee->user_id && $request->has('email')) {
                $user = \App\Models\User::find($employee->user_id);
                if ($user) {
                    $user->update(['email' => $request->email, 'name' => $request->fullName]);
                }
            }

            // Update permissions if provided
            if ($request->has('permissions')) {
                // Delete existing permissions
                $employee->permissions()->delete();
                
                // Update user permissions
                if ($employee->user_id) {
                    \App\Models\UserPermission::where('user_id', $employee->user_id)->delete();
                }
                
                // Add new permissions
                if (is_array($request->permissions)) {
                    foreach ($request->permissions as $permission) {
                        EmployeePermission::create([
                            'employee_id' => $employee->id,
                            'permission' => $permission,
                        ]);
                        
                        if ($employee->user_id) {
                            \App\Models\UserPermission::create([
                                'user_id' => $employee->user_id,
                                'permission' => $permission,
                            ]);
                        }
                    }
                }
            }

            $employee->load('permissions');

            return response()->json([
                'success' => true,
                'message' => 'تم تحديث الموظف بنجاح',
                'data' => [
                    'id' => $employee->id,
                    'full_name' => $employee->full_name,
                    'email' => $employee->email,
                    'phone' => $employee->phone,
                    'department' => $employee->department,
                    'position' => $employee->position,
                    'start_date' => $employee->start_date?->format('Y-m-d'),
                    'salary' => $employee->salary,
                    'permissions' => $employee->permission_names,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'حدث خطأ أثناء تحديث الموظف: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Remove the specified employee from storage.
     */
    public function destroy($id)
    {
        $employee = Employee::find($id);

        if (!$employee) {
            return response()->json([
                'success' => false,
                'message' => 'الموظف غير موجود',
            ], 404);
        }

        try {
            // Delete related user account if exists
            if ($employee->user_id) {
                $user = \App\Models\User::find($employee->user_id);
                if ($user) {
                    $user->delete(); // This will also cascade delete permissions
                }
            }
            
            $employee->delete();

            return response()->json([
                'success' => true,
                'message' => 'تم حذف الموظف بنجاح',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'حدث خطأ أثناء حذف الموظف: ' . $e->getMessage(),
            ], 500);
        }
    }
}

