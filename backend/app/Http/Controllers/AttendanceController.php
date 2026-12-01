<?php

namespace App\Http\Controllers;

use App\Models\Attendance;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class AttendanceController extends Controller
{
    /**
     * Display a listing of attendance records.
     */
    public function index(Request $request)
    {
        $query = Attendance::with('employee');

        // Filter by employee if provided
        if ($request->has('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        // Filter by date range if provided
        if ($request->has('start_date')) {
            $query->whereDate('date', '>=', $request->start_date);
        }
        if ($request->has('end_date')) {
            $query->whereDate('date', '<=', $request->end_date);
        }

        $attendances = $query->orderBy('date', 'desc')
            ->orderBy('check_in', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $attendances->map(function ($attendance) {
                return [
                    'id' => $attendance->id,
                    'employee_id' => $attendance->employee_id,
                    'employee_name' => $attendance->employee->full_name,
                    'date' => $attendance->date->format('Y-m-d'),
                    'check_in' => $attendance->check_in,
                    'check_out' => $attendance->check_out,
                    'hours_worked' => $attendance->hours_worked ? $attendance->hours_worked . ' ساعة' : '-',
                    'status' => $attendance->status,
                    'notes' => $attendance->notes,
                ];
            }),
        ]);
    }

    /**
     * Store a newly created attendance record.
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'employee_id' => 'required|exists:employees,id',
            'date' => 'required|date',
            'checkIn' => 'required|date_format:H:i',
            'checkOut' => 'nullable|date_format:H:i',
            'status' => 'nullable|in:حاضر,غائب,إجازة,تأخير,انصراف مبكر',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Check if attendance already exists for this employee on this date
        $existing = Attendance::where('employee_id', $request->employee_id)
            ->whereDate('date', $request->date)
            ->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'يوجد سجل حضور لهذا الموظف في هذا التاريخ بالفعل',
            ], 422);
        }

        // Calculate hours worked if check out is provided
        $hoursWorked = null;
        if ($request->checkOut) {
            $checkIn = Carbon::parse($request->date . ' ' . $request->checkIn);
            $checkOut = Carbon::parse($request->date . ' ' . $request->checkOut);
            $hoursWorked = $checkOut->diffInHours($checkIn, true);
        }

        $attendance = Attendance::create([
            'employee_id' => $request->employee_id,
            'date' => $request->date,
            'check_in' => $request->checkIn,
            'check_out' => $request->checkOut,
            'hours_worked' => $hoursWorked,
            'status' => $request->status ?? 'حاضر',
            'notes' => $request->notes,
        ]);

        $attendance->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل الحضور بنجاح',
            'data' => [
                'id' => $attendance->id,
                'employee_name' => $attendance->employee->full_name,
                'date' => $attendance->date->format('Y-m-d'),
                'check_in' => $attendance->check_in,
                'check_out' => $attendance->check_out,
                'hours_worked' => $attendance->hours_worked,
                'status' => $attendance->status,
            ],
        ], 201);
    }

    /**
     * Display the specified attendance record.
     */
    public function show($id)
    {
        $attendance = Attendance::with('employee')->find($id);

        if (!$attendance) {
            return response()->json([
                'success' => false,
                'message' => 'سجل الحضور غير موجود',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $attendance->id,
                'employee_id' => $attendance->employee_id,
                'employee_name' => $attendance->employee->full_name,
                'date' => $attendance->date->format('Y-m-d'),
                'check_in' => $attendance->check_in,
                'check_out' => $attendance->check_out,
                'hours_worked' => $attendance->hours_worked ? $attendance->hours_worked . ' ساعة' : '-',
                'status' => $attendance->status,
                'notes' => $attendance->notes,
            ],
        ]);
    }

    /**
     * Update the specified attendance record.
     */
    public function update(Request $request, $id)
    {
        $attendance = Attendance::find($id);

        if (!$attendance) {
            return response()->json([
                'success' => false,
                'message' => 'سجل الحضور غير موجود',
            ], 404);
        }

        $validator = Validator::make($request->all(), [
            'employee_id' => 'sometimes|required|exists:employees,id',
            'date' => 'sometimes|required|date',
            'checkIn' => 'sometimes|required|date_format:H:i',
            'checkOut' => 'nullable|date_format:H:i',
            'status' => 'nullable|in:حاضر,غائب,إجازة,تأخير,انصراف مبكر',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'خطأ في التحقق من البيانات',
                'errors' => $validator->errors(),
            ], 422);
        }

        // Calculate hours worked if check out is provided
        $hoursWorked = $attendance->hours_worked;
        if ($request->has('checkOut') && $request->checkOut) {
            $date = $request->date ?? $attendance->date->format('Y-m-d');
            $checkIn = Carbon::parse($date . ' ' . ($request->checkIn ?? $attendance->check_in));
            $checkOut = Carbon::parse($date . ' ' . $request->checkOut);
            $hoursWorked = $checkOut->diffInHours($checkIn, true);
        }

        $attendance->update([
            'employee_id' => $request->employee_id ?? $attendance->employee_id,
            'date' => $request->date ?? $attendance->date,
            'check_in' => $request->checkIn ?? $attendance->check_in,
            'check_out' => $request->checkOut ?? $attendance->check_out,
            'hours_worked' => $hoursWorked,
            'status' => $request->status ?? $attendance->status,
            'notes' => $request->notes ?? $attendance->notes,
        ]);

        $attendance->load('employee');

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث سجل الحضور بنجاح',
            'data' => [
                'id' => $attendance->id,
                'employee_name' => $attendance->employee->full_name,
                'date' => $attendance->date->format('Y-m-d'),
                'check_in' => $attendance->check_in,
                'check_out' => $attendance->check_out,
                'hours_worked' => $attendance->hours_worked,
                'status' => $attendance->status,
            ],
        ]);
    }

    /**
     * Remove the specified attendance record.
     */
    public function destroy($id)
    {
        $attendance = Attendance::find($id);

        if (!$attendance) {
            return response()->json([
                'success' => false,
                'message' => 'سجل الحضور غير موجود',
            ], 404);
        }

        $attendance->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم حذف سجل الحضور بنجاح',
        ]);
    }
}

