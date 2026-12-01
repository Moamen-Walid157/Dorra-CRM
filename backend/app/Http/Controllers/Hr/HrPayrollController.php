<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrPayrollMonth;
use App\Models\Hr\HrEmployeePayroll;
use App\Models\Hr\HrEmployee;
use App\Models\Hr\HrAllowance;
use App\Models\Hr\HrRewardsDeduction;
use App\Models\Hr\HrAdvanceSchedule;
use App\Models\Hr\HrAttendanceRecord;
use App\Models\Hr\HrPayslip;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class HrPayrollController extends Controller
{
    public function index(): JsonResponse
    {
        $months = HrPayrollMonth::orderByDesc('year')->orderByDesc('month')->get();
        return response()->json(['data' => $months]);
    }

    public function show(int $monthId): JsonResponse
    {
        $month = HrPayrollMonth::with(['employeePayrolls.employee'])->findOrFail($monthId);
        return response()->json(['data' => $month]);
    }

    public function showEmployeePayroll(int $monthId, int $employeeId): JsonResponse
    {
        $payroll = HrEmployeePayroll::with(['employee', 'payrollMonth'])
            ->where('payroll_month_id', $monthId)
            ->where('employee_id', $employeeId)
            ->firstOrFail();
        return response()->json(['data' => $payroll]);
    }

    public function process(Request $request): JsonResponse
    {
        $data = $request->validate([
            'month' => 'required|integer|min:1|max:12',
            'year' => 'required|integer|min:2020',
        ]);

        return DB::transaction(function () use ($data, $request) {
            $payrollMonth = HrPayrollMonth::firstOrCreate(
                ['month' => $data['month'], 'year' => $data['year']],
                ['status' => 'draft', 'processed_by' => $request->user()->id]
            );

            if ($payrollMonth->status === 'approved') {
                return response()->json(['message' => 'هذا الشهر معتمد بالفعل'], 422);
            }

            $employees = HrEmployee::where('status', 'active')->with(['financials', 'allowances'])->get();
            $daysInMonth = Carbon::create($data['year'], $data['month'])->daysInMonth;

            foreach ($employees as $employee) {
                $basicSalary = $employee->financials?->basic_salary ?? 0;

                $allowances = HrAllowance::where('employee_id', $employee->id)
                    ->where(function ($q) use ($data) {
                        $q->where('is_permanent', true)
                          ->orWhere(function ($q2) use ($data) {
                              $q2->whereDate('start_date', '<=', Carbon::create($data['year'], $data['month'])->endOfMonth())
                                ->where(function ($q3) use ($data) {
                                    $q3->whereNull('end_date')
                                       ->orWhereDate('end_date', '>=', Carbon::create($data['year'], $data['month'])->startOfMonth());
                                });
                          });
                    })->sum('amount');

                $attendance = HrAttendanceRecord::where('employee_id', $employee->id)
                    ->whereMonth('date', $data['month'])
                    ->whereYear('date', $data['year'])
                    ->get();

                $actualDays = $attendance->where('status', 'present')->count() + $attendance->where('status', 'late')->count();
                $absentDays = $daysInMonth - $actualDays;
                $totalLateMinutes = $attendance->sum('late_minutes');

                $dailySalary = $daysInMonth > 0 ? $basicSalary / $daysInMonth : 0;
                $minuteSalary = ($dailySalary * 8 * 60) > 0 ? $dailySalary / (8 * 60) : 0;

                $absentDeduction = $absentDays * $dailySalary;
                $lateDeduction = $totalLateMinutes * $minuteSalary;

                $overtimeMinutes = $attendance->sum('overtime_minutes');
                $overtimeAddition = $overtimeMinutes * ($minuteSalary * 1.5);

                $rewards = HrRewardsDeduction::where('employee_id', $employee->id)
                    ->where('type', 'reward')
                    ->whereMonth('date', $data['month'])
                    ->whereYear('date', $data['year'])
                    ->sum('amount');

                $deductions = HrRewardsDeduction::where('employee_id', $employee->id)
                    ->where('type', 'deduction')
                    ->whereMonth('date', $data['month'])
                    ->whereYear('date', $data['year'])
                    ->sum('amount');

                $advances = HrAdvanceSchedule::where('employee_id', $employee->id)
                    ->where('status', 'approved')
                    ->sum('monthly_deduction');

                $socialInsurance = $basicSalary * 0.11;
                $grossSalary = $basicSalary + $allowances + $overtimeAddition + $rewards;
                $totalDeductions = $absentDeduction + $lateDeduction + $deductions + $advances + $socialInsurance;
                $taxableIncome = $grossSalary - $socialInsurance;
                $taxAmount = $this->calculateTax($taxableIncome);
                $netSalary = $grossSalary - $totalDeductions - $taxAmount;

                HrEmployeePayroll::updateOrCreate(
                    ['payroll_month_id' => $payrollMonth->id, 'employee_id' => $employee->id],
                    [
                        'basic_salary' => $basicSalary,
                        'total_allowances' => $allowances,
                        'total_deductions' => $totalDeductions,
                        'social_insurance' => $socialInsurance,
                        'tax_amount' => $taxAmount,
                        'net_salary' => max(0, $netSalary),
                        'working_days_in_month' => $daysInMonth,
                        'actual_working_days' => $actualDays,
                        'absent_days' => $absentDays,
                        'late_deduction_amount' => $lateDeduction,
                        'overtime_addition_amount' => $overtimeAddition,
                        'rewards_total' => $rewards,
                        'deductions_total' => $deductions,
                        'advances_deducted' => $advances,
                    ]
                );
            }

            return response()->json([
                'data' => $payrollMonth->load('employeePayrolls.employee'),
                'message' => 'تمت معالجة الرواتب بنجاح',
            ]);
        });
    }

    public function approve(Request $request, int $monthId): JsonResponse
    {
        $month = HrPayrollMonth::findOrFail($monthId);
        if ($month->status === 'approved') {
            return response()->json(['message' => 'الشهر معتمد بالفعل'], 422);
        }

        $month->update(['status' => 'approved', 'approved_by' => $request->user()->id]);
        return response()->json(['data' => $month, 'message' => 'تم اعتماد كشف الرواتب بنجاح']);
    }

    public function allowances(int $employeeId): JsonResponse
    {
        $allowances = HrAllowance::where('employee_id', $employeeId)->get();
        return response()->json(['data' => $allowances]);
    }

    public function storeAllowance(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_id' => 'required|exists:hr_employees,id',
            'allowance_type' => 'required|string',
            'amount' => 'required|numeric|min:0',
            'is_permanent' => 'nullable|boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $allowance = HrAllowance::create($data);
        return response()->json(['data' => $allowance, 'message' => 'تم إضافة البدل بنجاح'], 201);
    }

    public function updateAllowance(Request $request, int $id): JsonResponse
    {
        $allowance = HrAllowance::findOrFail($id);
        $data = $request->validate([
            'allowance_type' => 'sometimes|required|string',
            'amount' => 'sometimes|required|numeric|min:0',
            'is_permanent' => 'nullable|boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);
        $allowance->update($data);
        return response()->json(['data' => $allowance, 'message' => 'تم تحديث البدل بنجاح']);
    }

    public function destroyAllowance(int $id): JsonResponse
    {
        HrAllowance::findOrFail($id)->delete();
        return response()->json(['message' => 'تم حذف البدل بنجاح']);
    }

    private function calculateTax(float $annualSalary): float
    {
        $monthlyToAnnual = $annualSalary * 12;
        $exemption = 15000;
        $taxable = max(0, $monthlyToAnnual - $exemption);

        $tax = 0;
        if ($taxable <= 15000) {
            $tax = $taxable * 0.0;
        } elseif ($taxable <= 30000) {
            $tax = ($taxable - 15000) * 0.10;
        } elseif ($taxable <= 45000) {
            $tax = 1500 + ($taxable - 30000) * 0.15;
        } elseif ($taxable <= 60000) {
            $tax = 3750 + ($taxable - 45000) * 0.20;
        } elseif ($taxable <= 200000) {
            $tax = 6750 + ($taxable - 60000) * 0.225;
        } elseif ($taxable <= 400000) {
            $tax = 38250 + ($taxable - 200000) * 0.25;
        } else {
            $tax = 88250 + ($taxable - 400000) * 0.275;
        }

        return round($tax / 12, 2);
    }
}
