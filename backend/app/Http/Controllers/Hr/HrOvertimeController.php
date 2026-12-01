<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrOvertimeRequest;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrOvertimeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrOvertimeRequest::with(['employee']);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }
        if ($request->filled('from_date')) {
            $query->whereDate('date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $query->whereDate('date', '<=', $request->to_date);
        }

        $records = $query->orderByDesc('date')->get();
        return response()->json(['data' => $records]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'date' => 'required|date',
            'overtime_hours' => 'required|numeric|min:0.5|max:12',
            'reason' => 'nullable|string',
        ]);

        $overtime = HrOvertimeRequest::create($data);
        return response()->json(['data' => $overtime->load('employee'), 'message' => 'تم رفع طلب الأوفرتايم بنجاح'], 201);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $overtime = HrOvertimeRequest::findOrFail($id);
        $data = $request->validate([
            'status' => 'required|in:approved,rejected',
            'notes' => 'nullable|string',
        ]);

        $overtime->update([
            'status' => $data['status'],
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['data' => $overtime, 'message' => 'تم تحديث حالة الطلب بنجاح']);
    }
}
