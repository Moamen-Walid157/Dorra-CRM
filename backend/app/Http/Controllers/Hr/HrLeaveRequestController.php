<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrLeaveRequest;
use App\Models\Hr\HrEmployeeLeaveBalance;
use App\Models\Hr\HrLeaveType;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Carbon\Carbon;

class HrLeaveRequestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrLeaveRequest::with(['employee', 'leaveType']);

        if ($request->filled('employee_id')) $query->where('employee_id', $request->employee_id);
        if ($request->filled('leave_type_id')) $query->where('leave_type_id', $request->leave_type_id);
        if ($request->filled('status')) $query->where('status', $request->status);
        if ($request->filled('from_date')) $query->whereDate('start_date', '>=', $request->from_date);
        if ($request->filled('to_date')) $query->whereDate('end_date', '<=', $request->to_date);

        $requests = $query->orderByDesc('created_at')->get();
        return response()->json(['data' => $requests]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'leave_type_id' => 'required|exists:hr_leave_types,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'reason' => 'nullable|string',
        ]);

        $leaveType = HrLeaveType::findOrFail($data['leave_type_id']);
        $start = Carbon::parse($data['start_date']);
        $end = Carbon::parse($data['end_date']);
        $totalDays = $start->diffInDays($end) + 1;

        $overlap = HrLeaveRequest::where('employee_id', $data['employee_id'])
            ->where('status', 'approved')
            ->where('start_date', '<=', $data['end_date'])
            ->where('end_date', '>=', $data['start_date'])
            ->exists();

        if ($overlap) {
            return response()->json(['message' => 'يوجد تعارض مع إجازة معتمدة أخرى'], 422);
        }

        if ($leaveType->is_paid) {
            $balance = HrEmployeeLeaveBalance::where('employee_id', $data['employee_id'])
                ->where('leave_type_id', $data['leave_type_id'])
                ->where('year', $start->year)
                ->first();

            if ($balance && $balance->remaining_days < $totalDays) {
                return response()->json(['message' => 'رصيد الإجازات غير كافٍ'], 422);
            }
        }

        $leaveRequest = HrLeaveRequest::create([
            ...$data,
            'total_days' => $totalDays,
            'status' => $leaveType->requires_approval ? 'pending' : 'approved',
        ]);

        if (!$leaveType->requires_approval) {
            $this->deductBalance($data['employee_id'], $data['leave_type_id'], $start->year, $totalDays);
        }

        return response()->json([
            'data' => $leaveRequest->load(['employee', 'leaveType']),
            'message' => 'تم رفع طلب الإجازة بنجاح',
        ], 201);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $leaveRequest = HrLeaveRequest::with('leaveType')->findOrFail($id);
        $data = $request->validate([
            'status' => 'required|in:approved,rejected',
            'manager_notes' => 'nullable|string',
        ]);

        $oldStatus = $leaveRequest->status;
        $leaveRequest->update([
            'status' => $data['status'],
            'approved_by' => $request->user()->id,
            'manager_notes' => $data['manager_notes'] ?? null,
        ]);

        if ($data['status'] === 'approved' && $oldStatus !== 'approved') {
            $year = Carbon::parse($leaveRequest->start_date)->year;
            $this->deductBalance($leaveRequest->employee_id, $leaveRequest->leave_type_id, $year, $leaveRequest->total_days);
        } elseif ($data['status'] === 'rejected' && $oldStatus === 'approved') {
            $year = Carbon::parse($leaveRequest->start_date)->year;
            $this->restoreBalance($leaveRequest->employee_id, $leaveRequest->leave_type_id, $year, $leaveRequest->total_days);
        }

        return response()->json(['data' => $leaveRequest, 'message' => 'تم تحديث حالة الطلب بنجاح']);
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $leaveRequest = HrLeaveRequest::findOrFail($id);
        if ($leaveRequest->status === 'approved') {
            $year = Carbon::parse($leaveRequest->start_date)->year;
            $this->restoreBalance($leaveRequest->employee_id, $leaveRequest->leave_type_id, $year, $leaveRequest->total_days);
        }
        $leaveRequest->update(['status' => 'cancelled']);
        return response()->json(['message' => 'تم إلغاء طلب الإجازة']);
    }

    public function getLeaveBalances(Request $request, int $employeeId): JsonResponse
    {
        $year = $request->get('year', now()->year);
        $balances = HrEmployeeLeaveBalance::with('leaveType')
            ->where('employee_id', $employeeId)
            ->where('year', $year)
            ->get();
        return response()->json(['data' => $balances]);
    }

    public function updateLeaveBalance(Request $request, int $employeeId): JsonResponse
    {
        $data = $request->validate([
            'leave_type_id' => 'required|exists:hr_leave_types,id',
            'year' => 'required|integer',
            'total_days' => 'required|numeric|min:0',
        ]);

        $balance = HrEmployeeLeaveBalance::updateOrCreate(
            ['employee_id' => $employeeId, 'leave_type_id' => $data['leave_type_id'], 'year' => $data['year']],
            ['total_days' => $data['total_days'], 'remaining_days' => $data['total_days']]
        );

        return response()->json(['data' => $balance, 'message' => 'تم تحديث رصيد الإجازة بنجاح']);
    }

    private function deductBalance(int $employeeId, int $leaveTypeId, int $year, float $days): void
    {
        $balance = HrEmployeeLeaveBalance::where('employee_id', $employeeId)
            ->where('leave_type_id', $leaveTypeId)
            ->where('year', $year)
            ->first();

        if ($balance) {
            $balance->used_days += $days;
            $balance->remaining_days = max(0, $balance->total_days - $balance->used_days);
            $balance->save();
        }
    }

    private function restoreBalance(int $employeeId, int $leaveTypeId, int $year, float $days): void
    {
        $balance = HrEmployeeLeaveBalance::where('employee_id', $employeeId)
            ->where('leave_type_id', $leaveTypeId)
            ->where('year', $year)
            ->first();

        if ($balance) {
            $balance->used_days = max(0, $balance->used_days - $days);
            $balance->remaining_days = $balance->total_days - $balance->used_days;
            $balance->save();
        }
    }
}
