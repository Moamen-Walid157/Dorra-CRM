<?php

namespace App\Http\Controllers;

use App\Models\EmployeeRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class EmployeeRequestController extends Controller
{
    /**
     * Display a listing of employee requests.
     */
    public function index(Request $request)
    {
        $query = EmployeeRequest::with('employee');

        // Filter by request type if provided
        if ($request->has('type')) {
            $query->where('request_type', $request->type);
        }

        // Filter by status if provided
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        // Filter by employee if provided
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        $requests = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data' => $requests->map(function ($request) {
                return [
                    'id' => $request->id,
                    'employee_id' => $request->employee_id,
                    'employee_name' => $request->employee->full_name,
                    'request_type' => $request->request_type,
                    'request_type_label' => $request->request_type_label,
                    'request_date' => $request->request_date->format('Y-m-d'),
                    'start_date' => $request->start_date?->format('Y-m-d'),
                    'end_date' => $request->end_date?->format('Y-m-d'),
                    'time' => $request->time,
                    'amount' => $request->amount,
                    'reason' => $request->reason,
                    'status' => $request->status,
                    'status_label' => $request->status_label,
                    'admin_notes' => $request->admin_notes,
                    'reviewed_by' => $request->reviewed_by,
                    'reviewed_at' => $request->reviewed_at?->format('Y-m-d H:i:s'),
                    'created_at' => $request->created_at->format('Y-m-d H:i:s'),
                ];
            }),
        ]);
    }

    /**
     * Store a newly created employee request.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'employee_id' => 'required|exists:employees,id',
            'request_type' => 'required|in:leave,overtime,early_leave,late_arrival,advance',
            'request_date' => 'required|date',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'time' => 'nullable|date_format:H:i',
            'amount' => 'nullable|numeric|min:0',
            'reason' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $employeeRequest = EmployeeRequest::create([
            'employee_id' => $request->employee_id,
            'request_type' => $request->request_type,
            'request_date' => $request->request_date,
            'start_date' => $request->start_date,
            'end_date' => $request->end_date,
            'time' => $request->time,
            'amount' => $request->amount,
            'reason' => $request->reason,
            'status' => 'pending',
        ]);

        $employeeRequest->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم إرسال الطلب بنجاح',
            'data' => [
                'id' => $employeeRequest->id,
                'employee_name' => $employeeRequest->employee->full_name,
                'request_type_label' => $employeeRequest->request_type_label,
                'status_label' => $employeeRequest->status_label,
            ],
        ], 201);
    }

    /**
     * Update request status (approve/reject).
     */
    public function updateStatus(Request $request, $id)
    {
        $employeeRequest = EmployeeRequest::find($id);

        if (!$employeeRequest) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'required|in:approved,rejected',
            'admin_notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        $employeeRequest->update([
            'status' => $request->status,
            'admin_notes' => $request->admin_notes,
            'reviewed_by' => auth()->id(),
            'reviewed_at' => now(),
        ]);

        $employeeRequest->load('employee');

        return response()->json([
            'success' => true,
            'message' => $request->status === 'approved' ? 'تم قبول الطلب بنجاح' : 'تم رفض الطلب بنجاح',
            'data' => [
                'id' => $employeeRequest->id,
                'status' => $employeeRequest->status,
                'status_label' => $employeeRequest->status_label,
            ],
        ]);
    }

    /**
     * Display the specified employee request.
     */
    public function show($id)
    {
        $employeeRequest = EmployeeRequest::with('employee', 'reviewer')->find($id);

        if (!$employeeRequest) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $employeeRequest->id,
                'employee_id' => $employeeRequest->employee_id,
                'employee_name' => $employeeRequest->employee->full_name,
                'request_type' => $employeeRequest->request_type,
                'request_type_label' => $employeeRequest->request_type_label,
                'request_date' => $employeeRequest->request_date->format('Y-m-d'),
                'start_date' => $employeeRequest->start_date?->format('Y-m-d'),
                'end_date' => $employeeRequest->end_date?->format('Y-m-d'),
                'time' => $employeeRequest->time,
                'amount' => $employeeRequest->amount,
                'reason' => $employeeRequest->reason,
                'status' => $employeeRequest->status,
                'status_label' => $employeeRequest->status_label,
                'admin_notes' => $employeeRequest->admin_notes,
                'reviewed_by' => $employeeRequest->reviewed_by,
                'reviewed_at' => $employeeRequest->reviewed_at?->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Remove the specified employee request.
     */
    public function destroy($id)
    {
        $employeeRequest = EmployeeRequest::find($id);

        if (!$employeeRequest) {
            return response()->json([
                'success' => false,
                'message' => 'الطلب غير موجود',
            ], 404);
        }

        $employeeRequest->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الطلب بنجاح',
        ]);
    }
}

