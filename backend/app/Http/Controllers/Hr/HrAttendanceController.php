<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrAttendanceRecord;
use App\Models\Hr\HrEmployee;
use App\Models\Hr\HrWorkShift;
use App\Models\Hr\HrEmployeeShift;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Carbon\Carbon;

class HrAttendanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrAttendanceRecord::with(['employee']);

        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('from_date')) {
            $query->whereDate('date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $query->whereDate('date', '<=', $request->to_date);
        }

        $records = $query->orderByDesc('date')->paginate($request->get('per_page', 50));
        return response()->json($records);
    }

    public function checkIn(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'date' => 'required|date',
            'time' => 'required|date_format:H:i:s',
            'source' => 'nullable|in:manual,fingerprint,face_id',
            'notes' => 'nullable|string',
        ]);

        $record = HrAttendanceRecord::firstOrNew([
            'employee_id' => $data['employee_id'],
            'date' => $data['date'],
        ]);

        $record->check_in = $data['time'];
        $record->source = $data['source'] ?? 'manual';
        $record->status = 'present';
        $record->notes = $data['notes'] ?? null;

        $this->calculateMinutes($record, $data['employee_id'], $data['date']);
        $record->save();

        return response()->json(['data' => $record->load('employee'), 'message' => 'تم تسجيل الحضور بنجاح']);
    }

    public function checkOut(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'date' => 'required|date',
            'time' => 'required|date_format:H:i:s',
        ]);

        $record = HrAttendanceRecord::where('employee_id', $data['employee_id'])
            ->where('date', $data['date'])
            ->first();

        if (!$record) {
            return response()->json(['message' => 'لم يتم تسجيل الحضور لهذا اليوم'], 422);
        }

        $record->check_out = $data['time'];
        $this->calculateMinutes($record, $data['employee_id'], $data['date']);
        $record->save();

        return response()->json(['data' => $record->load('employee'), 'message' => 'تم تسجيل الانصراف بنجاح']);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $record = HrAttendanceRecord::findOrFail($id);
        $data = $request->validate([
            'check_in' => 'nullable|date_format:H:i:s',
            'check_out' => 'nullable|date_format:H:i:s',
            'status' => 'nullable|in:present,absent,late,early_leave,holiday,weekend',
            'notes' => 'nullable|string',
        ]);

        $record->update($data);
        $this->calculateMinutes($record, $record->employee_id, $record->date);
        $record->save();

        return response()->json(['data' => $record, 'message' => 'تم تحديث سجل الحضور بنجاح']);
    }

    public function summary(Request $request, int $employeeId): JsonResponse
    {
        HrEmployee::findOrFail($employeeId);
        $month = $request->get('month', now()->month);
        $year = $request->get('year', now()->year);

        $records = HrAttendanceRecord::where('employee_id', $employeeId)
            ->whereMonth('date', $month)
            ->whereYear('date', $year)
            ->get();

        return response()->json([
            'data' => [
                'total_present' => $records->where('status', 'present')->count(),
                'total_absent' => $records->where('status', 'absent')->count(),
                'total_late' => $records->where('late_minutes', '>', 0)->count(),
                'total_early_leave' => $records->where('early_leave_minutes', '>', 0)->count(),
                'total_overtime_minutes' => $records->sum('overtime_minutes'),
                'total_late_minutes' => $records->sum('late_minutes'),
                'records' => $records,
            ]
        ]);
    }

    private function calculateMinutes(HrAttendanceRecord $record, int $employeeId, $date): void
    {
        $employeeShift = HrEmployeeShift::with('shift')
            ->where('employee_id', $employeeId)
            ->where('is_current', true)
            ->first();

        if (!$employeeShift || !$employeeShift->shift || !$record->check_in) return;

        $shift = $employeeShift->shift;
        $dateStr = Carbon::parse($date)->format('Y-m-d');

        $shiftStart = strtotime($dateStr . ' ' . $shift->start_time);
        $shiftEnd = strtotime($dateStr . ' ' . $shift->end_time);
        $checkIn = strtotime($dateStr . ' ' . $record->check_in);
        $gracePeriod = $shift->grace_period_minutes * 60;

        $record->late_minutes = max(0, (int)(($checkIn - ($shiftStart + $gracePeriod)) / 60));

        if ($record->check_out) {
            $checkOut = strtotime($dateStr . ' ' . $record->check_out);
            $record->early_leave_minutes = max(0, (int)(($shiftEnd - $checkOut) / 60));
            $record->overtime_minutes = max(0, (int)(($checkOut - $shiftEnd) / 60));
        }

        if ($record->late_minutes > 0 && $record->status === 'present') {
            $record->status = 'late';
        }
    }
}
