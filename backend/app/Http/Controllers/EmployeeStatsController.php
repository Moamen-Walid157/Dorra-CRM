<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\Attendance;
use Illuminate\Http\Request;
use Carbon\Carbon;

class EmployeeStatsController extends Controller
{
    /**
     * Get employee statistics.
     */
    public function index()
    {
        // Total employees
        $totalEmployees = Employee::count();
        
        // Active employees (you can define your own logic for "active")
        // For now, we'll consider all employees as active
        $activeEmployees = Employee::count();
        
        // New employees this month
        $newEmployeesThisMonth = Employee::whereYear('created_at', Carbon::now()->year)
            ->whereMonth('created_at', Carbon::now()->month)
            ->count();
        
        // New employees last month
        $newEmployeesLastMonth = Employee::whereYear('created_at', Carbon::now()->subMonth()->year)
            ->whereMonth('created_at', Carbon::now()->subMonth()->month)
            ->count();
        
        // Attendance today
        $attendanceToday = Attendance::whereDate('date', Carbon::today())
            ->where('status', 'حاضر')
            ->count();
        
        // Attendance percentage
        $attendancePercentage = $totalEmployees > 0 
            ? round(($attendanceToday / $totalEmployees) * 100, 1)
            : 0;
        
        // Calculate growth for this month
        $employeeGrowth = $totalEmployees > 0 && $newEmployeesLastMonth > 0
            ? round((($totalEmployees - $newEmployeesLastMonth) / $totalEmployees) * 100, 1)
            : 0;

        return response()->json([
            'success' => true,
            'data' => [
                'total_employees' => $totalEmployees,
                'total_employees_change' => "+{$newEmployeesThisMonth} هذا الشهر",
                'active_employees' => $activeEmployees,
                'active_employees_change' => "+{$newEmployeesThisMonth} هذا الشهر",
                'new_employees' => $newEmployeesThisMonth,
                'new_employees_change' => "هذا الشهر",
                'attendance_today' => $attendanceToday,
                'attendance_percentage' => "{$attendancePercentage}%",
            ],
        ]);
    }

    /**
     * Get attendance statistics.
     */
    public function attendanceStats()
    {
        $today = Carbon::today();
        
        // Today's attendance
        $todayAttendance = Attendance::whereDate('date', $today)
            ->with('employee')
            ->get()
            ->map(function ($attendance) {
                return [
                    'id' => $attendance->id,
                    'employee_id' => $attendance->employee_id,
                    'employee_name' => $attendance->employee->full_name,
                    'date' => $attendance->date->format('Y-m-d'),
                    'check_in' => $attendance->check_in,
                    'check_out' => $attendance->check_out,
                    'hours_worked' => $attendance->hours_worked ? $attendance->hours_worked . ' ساعة' : '-',
                    'status' => $attendance->status,
                ];
            });
        
        return response()->json([
            'success' => true,
            'data' => $todayAttendance,
        ]);
    }

    /**
     * Get recent attendance records.
     */
    public function recentAttendance(Request $request)
    {
        $limit = $request->input('limit', 10);
        
        $attendance = Attendance::with('employee')
            ->orderBy('date', 'desc')
            ->orderBy('check_in', 'desc')
            ->limit($limit)
            ->get()
            ->map(function ($attendance) {
                return [
                    'id' => $attendance->id,
                    'employee_id' => $attendance->employee_id,
                    'employee_name' => $attendance->employee->full_name,
                    'date' => $attendance->date->format('Y-m-d'),
                    'check_in' => $attendance->check_in,
                    'check_out' => $attendance->check_out,
                    'hours_worked' => $attendance->hours_worked ? $attendance->hours_worked . ' ساعة' : '-',
                    'status' => $attendance->status,
                ];
            });
        
        return response()->json([
            'success' => true,
            'data' => $attendance,
        ]);
    }
}

