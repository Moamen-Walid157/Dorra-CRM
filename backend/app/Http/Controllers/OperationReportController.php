<?php

namespace App\Http\Controllers;

use App\Models\OperationReport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class OperationReportController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = OperationReport::with('operation');
        
        if ($request->has('operation_id')) {
            $query->where('operation_id', $request->operation_id);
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
                    'operation' => $report->operation ? [
                        'id' => $report->operation->id,
                        'title' => $report->operation->title,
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
            'report_number' => 'required|string|max:255|unique:operation_reports,report_number',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'operation_id' => 'nullable|exists:operations,id',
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

        $report = OperationReport::create([
            'report_number' => $request->report_number,
            'title' => $request->title,
            'description' => $request->description,
            'operation_id' => $request->operation_id,
            'report_type' => $request->report_type ?? 'general',
            'report_date' => $request->report_date,
            'data' => $request->data,
            'status' => $request->status ?? 'draft',
        ]);

        $report->load('operation');

        return response()->json([
            'success' => true,
            'message' => 'Operation report created successfully',
            'data' => [
                'id' => $report->id,
                'report_number' => $report->report_number,
                'title' => $report->title,
                'description' => $report->description,
                'operation' => $report->operation ? [
                    'id' => $report->operation->id,
                    'title' => $report->operation->title,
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
    public function show(OperationReport $operationReport)
    {
        $operationReport->load('operation');

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $operationReport->id,
                'report_number' => $operationReport->report_number,
                'title' => $operationReport->title,
                'description' => $operationReport->description,
                'operation' => $operationReport->operation ? [
                    'id' => $operationReport->operation->id,
                    'title' => $operationReport->operation->title,
                ] : null,
                'report_type' => $operationReport->report_type,
                'report_date' => $operationReport->report_date->format('Y-m-d'),
                'data' => $operationReport->data,
                'status' => $operationReport->status,
                'status_label' => $this->getStatusLabel($operationReport->status),
                'created_at' => $operationReport->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $operationReport->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, OperationReport $operationReport)
    {
        $validator = Validator::make($request->all(), [
            'report_number' => 'sometimes|required|string|max:255|unique:operation_reports,report_number,' . $operationReport->id,
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'operation_id' => 'nullable|exists:operations,id',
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

        $operationReport->update($request->only([
            'report_number',
            'title',
            'description',
            'operation_id',
            'report_type',
            'report_date',
            'data',
            'status',
        ]));

        $operationReport->load('operation');

        return response()->json([
            'success' => true,
            'message' => 'Operation report updated successfully',
            'data' => [
                'id' => $operationReport->id,
                'report_number' => $operationReport->report_number,
                'title' => $operationReport->title,
                'description' => $operationReport->description,
                'operation' => $operationReport->operation ? [
                    'id' => $operationReport->operation->id,
                    'title' => $operationReport->operation->title,
                ] : null,
                'report_type' => $operationReport->report_type,
                'report_date' => $operationReport->report_date->format('Y-m-d'),
                'data' => $operationReport->data,
                'status' => $operationReport->status,
                'status_label' => $this->getStatusLabel($operationReport->status),
                'created_at' => $operationReport->created_at->format('Y-m-d H:i:s'),
                'updated_at' => $operationReport->updated_at->format('Y-m-d H:i:s'),
            ],
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(OperationReport $operationReport)
    {
        $operationReport->delete();

        return response()->json([
            'success' => true,
            'message' => 'Operation report deleted successfully',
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

