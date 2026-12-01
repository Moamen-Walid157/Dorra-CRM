<?php

namespace App\Http\Controllers;

use App\Models\EmployeeReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class EmployeeReportController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = EmployeeReport::with('employee');
        
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }
        
        if ($request->has('report_type')) {
            $query->where('report_type', $request->report_type);
        }
        
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        
        $reports = $query->orderBy('created_at', 'desc')->get();
        
        return response()->json([
            'success' => true,
            'data' => $reports->map(function ($report) {
                return [
                    'id' => $report->id,
                    'report_number' => $report->report_number,
                    'title' => $report->title,
                    'description' => $report->description,
                    'employee' => $report->employee ? [
                        'id' => $report->employee->id,
                        'name' => $report->employee->full_name,
                    ] : null,
                    'report_type' => $report->report_type,
                    'report_date' => $report->report_date->format('Y-m-d'),
                    'data' => $report->data,
                    'status' => $report->status,
                    'status_label' => $this->getStatusLabel($report->status),
                    'created_at' => $report->created_at->format('Y-m-d H:i:s'),
                    'updated_at' => $report->updated_at->format('Y-m-d H:i:s'),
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
            'report_number' => 'required|string|max:255|unique:employee_reports,report_number',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'employee_id' => 'nullable|exists:employees,id',
            'report_type' => 'nullable|string|max:255',
            'report_date' => 'required|date',
            'data' => 'nullable|array',
            'status' => 'nullable|in:draft,submitted,approved,rejected',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $report = EmployeeReport::create([
            'report_number' => $request->report_number,
            'title' => $request->title,
            'description' => $request->description,
            'employee_id' => $request->employee_id,
            'report_type' => $request->report_type ?? 'general',
            'report_date' => $request->report_date,
            'data' => $request->data,
            'status' => $request->status ?? 'draft',
        ]);

        $report->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'Employee report created successfully',
            'data' => [
                'id' => $report->id,
                'report_number' => $report->report_number,
                'title' => $report->title,
                'description' => $report->description,
                'employee' => $report->employee ? [
                    'id' => $report->employee->id,
                    'name' => $report->employee->full_name,
                ] : null,
                'report_type' => $report->report_type,
                'report_date' => $report->report_date->format('Y-m-d'),
                'data' => $report->data,
                'status' => $report->status,
                'status_label' => $this->getStatusLabel($report->status),
                'created_at' => $report->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $report->updated_at->format('Y-m-d H:i:s'),
            ],
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(EmployeeReport $employeeReport)
    {
        $employeeReport->load('employee');

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $employeeReport->id,
                'report_number' => $employeeReport->report_number,
                'title' => $employeeReport->title,
                'description' => $employeeReport->description,
                'employee' => $employeeReport->employee ? [
                    'id' => $employeeReport->employee->id,
                    'name' => $employeeReport->employee->full_name,
                ] : null,
                'report_type' => $employeeReport->report_type,
                'report_date' => $employeeReport->report_date->format('Y-m-d'),
                'data' => $employeeReport->data,
                'status' => $employeeReport->status,
                'status_label' => $this->getStatusLabel($employeeReport->status),
                'created_at' => $employeeReport->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $employeeReport->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, EmployeeReport $employeeReport)
    {
        $validator = Validator::make($request->all(), [
            'report_number' => 'sometimes|required|string|max:255|unique:employee_reports,report_number,' . $employeeReport->id,
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'employee_id' => 'nullable|exists:employees,id',
            'report_type' => 'nullable|string|max:255',
            'report_date' => 'sometimes|required|date',
            'data' => 'nullable|array',
            'status' => 'nullable|in:draft,submitted,approved,rejected',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation error',
                'errors' => $validator->errors(),
            ], 422);
        }

        $employeeReport->update($request->only([
            'report_number',
            'title',
            'description',
            'employee_id',
            'report_type',
            'report_date',
            'data',
            'status',
        ]));

        $employeeReport->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'Employee report updated successfully',
            'data' => [
                'id' => $employeeReport->id,
                'report_number' => $employeeReport->report_number,
                'title' => $employeeReport->title,
                'description' => $employeeReport->description,
                'employee' => $employeeReport->employee ? [
                    'id' => $employeeReport->employee->id,
                    'name' => $employeeReport->employee->full_name,
                ] : null,
                'report_type' => $employeeReport->report_type,
                'report_date' => $employeeReport->report_date->format('Y-m-d'),
                'data' => $employeeReport->data,
                'status' => $employeeReport->status,
                'status_label' => $this->getStatusLabel($employeeReport->status),
                'created_at' => $employeeReport->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $employeeReport->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(EmployeeReport $employeeReport)
    {
        $employeeReport->delete();

        return response()->json([
            'success' => true,
            'message' => 'Employee report deleted successfully',
        ]);
    }

    /**
     * Get status label in Arabic
     */
    private function getStatusLabel($status)
    {
        $labels = [
            'draft' => 'مسودة',
            'submitted' => 'مقدم',
            'approved' => 'موافق عليه',
            'rejected' => 'مرفوض',
        ];

        return $labels[$status] ?? $status;
    }
}

