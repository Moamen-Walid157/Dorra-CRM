<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrWfhRequest;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrWfhController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrWfhRequest::with(['employee']);
        if ($request->filled('status')) $query->where('status', $request->status);
        if ($request->filled('employee_id')) $query->where('employee_id', $request->employee_id);
        return response()->json(['data' => $query->orderByDesc('date')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'date' => 'required|date',
            'reason' => 'nullable|string',
        ]);

        $wfh = HrWfhRequest::create($data);
        return response()->json(['data' => $wfh->load('employee'), 'message' => 'تم رفع طلب العمل عن بُعد بنجاح'], 201);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $wfh = HrWfhRequest::findOrFail($id);
        $data = $request->validate([
            'status' => 'required|in:approved,rejected',
            'notes' => 'nullable|string',
        ]);

        $wfh->update([
            'status' => $data['status'],
            'approved_by' => $request->user()->id,
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['data' => $wfh, 'message' => 'تم تحديث حالة الطلب']);
    }
}
