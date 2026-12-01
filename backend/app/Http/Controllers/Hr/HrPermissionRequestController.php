<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrPermissionRequest;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class HrPermissionRequestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrPermissionRequest::with(['employee']);
        if ($request->filled('status')) $query->where('status', $request->status);
        if ($request->filled('employee_id')) $query->where('employee_id', $request->employee_id);
        return response()->json(['data' => $query->orderByDesc('date')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'date' => 'required|date',
            'from_time' => 'required|date_format:H:i',
            'to_time' => 'required|date_format:H:i|after:from_time',
            'reason' => 'nullable|string',
        ]);

        $from = strtotime($data['from_time']);
        $to = strtotime($data['to_time']);
        $data['total_hours'] = round(($to - $from) / 3600, 2);

        $permission = HrPermissionRequest::create($data);
        return response()->json(['data' => $permission->load('employee'), 'message' => 'تم رفع طلب الإذن بنجاح'], 201);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $permission = HrPermissionRequest::findOrFail($id);
        $data = $request->validate([
            'status' => 'required|in:approved,rejected',
            'notes' => 'nullable|string',
        ]);

        $permission->update([
            'status' => $data['status'],
            'approved_by' => $request->user()->id,
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json(['data' => $permission, 'message' => 'تم تحديث حالة الطلب']);
    }
}
