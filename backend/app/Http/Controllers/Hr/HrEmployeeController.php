<?php

namespace App\Http\Controllers\Hr;

use App\Http\Controllers\Controller;
use App\Models\Hr\HrEmployee;
use App\Models\Hr\HrEmployeePosition;
use App\Models\Hr\HrEmployeeFinancial;
use App\Models\Hr\HrEmployeeContract;
use App\Models\Hr\HrEmployeeHistory;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class HrEmployeeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HrEmployee::with(['currentPosition.department', 'currentPosition.jobTitle']);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('department_id')) {
            $query->whereHas('currentPosition', fn($q) => $q->where('department_id', $request->department_id));
        }
        if ($request->filled('job_title_id')) {
            $query->whereHas('currentPosition', fn($q) => $q->where('job_title_id', $request->job_title_id));
        }
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                  ->orWhere('last_name', 'like', "%{$search}%")
                  ->orWhere('employee_code', 'like', "%{$search}%");
            });
        }

        $employees = $query->orderByDesc('created_at')->get();
        return response()->json(['data' => $employees]);
    }

    public function show(int $id): JsonResponse
    {
        $employee = HrEmployee::with([
            'currentPosition.department',
            'currentPosition.jobTitle',
            'currentPosition.directManager',
            'positions.department',
            'positions.jobTitle',
            'financials',
            'contracts',
            'history.changedBy',
        ])->findOrFail($id);

        return response()->json(['data' => $employee]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'employee_code' => 'nullable|string|unique:hr_employees,employee_code',
            'first_name' => 'required|string|max:100',
            'last_name' => 'required|string|max:100',
            'national_id' => 'nullable|string|unique:hr_employees,national_id',
            'birth_date' => 'nullable|date',
            'gender' => 'nullable|in:male,female',
            'nationality' => 'nullable|string',
            'phone' => 'nullable|string',
            'personal_email' => 'nullable|email',
            'address' => 'nullable|string',
            'hire_date' => 'nullable|date',
            'status' => 'nullable|in:active,suspended,terminated',
            'department_id' => 'nullable|exists:hr_departments,id',
            'job_title_id' => 'nullable|exists:hr_job_titles,id',
            'direct_manager_id' => 'nullable|exists:hr_employees,id',
            'basic_salary' => 'nullable|numeric|min:0',
            'currency' => 'nullable|string',
            'bank_name' => 'nullable|string',
            'account_number' => 'nullable|string',
            'iban' => 'nullable|string',
            'social_insurance_number' => 'nullable|string',
            'tax_number' => 'nullable|string',
            'contract_type' => 'nullable|in:permanent,temporary,part-time,freelance',
            'contract_start_date' => 'nullable|date',
            'contract_end_date' => 'nullable|date',
            'contract_notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $request) {
            if (empty($data['employee_code'])) {
                $data['employee_code'] = $this->generateEmployeeCode();
            }

            $employee = HrEmployee::create([
                'employee_code' => $data['employee_code'],
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'national_id' => $data['national_id'] ?? null,
                'birth_date' => $data['birth_date'] ?? null,
                'gender' => $data['gender'] ?? null,
                'nationality' => $data['nationality'] ?? null,
                'phone' => $data['phone'] ?? null,
                'personal_email' => $data['personal_email'] ?? null,
                'address' => $data['address'] ?? null,
                'hire_date' => $data['hire_date'] ?? null,
                'status' => $data['status'] ?? 'active',
            ]);

            if (!empty($data['department_id']) || !empty($data['job_title_id'])) {
                HrEmployeePosition::create([
                    'employee_id' => $employee->id,
                    'department_id' => $data['department_id'] ?? null,
                    'job_title_id' => $data['job_title_id'] ?? null,
                    'direct_manager_id' => $data['direct_manager_id'] ?? null,
                    'start_date' => $data['hire_date'] ?? now(),
                    'is_current' => true,
                ]);
            }

            HrEmployeeFinancial::create([
                'employee_id' => $employee->id,
                'basic_salary' => $data['basic_salary'] ?? 0,
                'currency' => $data['currency'] ?? 'EGP',
                'bank_name' => $data['bank_name'] ?? null,
                'account_number' => $data['account_number'] ?? null,
                'iban' => $data['iban'] ?? null,
                'social_insurance_number' => $data['social_insurance_number'] ?? null,
                'tax_number' => $data['tax_number'] ?? null,
            ]);

            if (!empty($data['contract_type'])) {
                HrEmployeeContract::create([
                    'employee_id' => $employee->id,
                    'contract_type' => $data['contract_type'],
                    'start_date' => $data['contract_start_date'] ?? now(),
                    'end_date' => $data['contract_end_date'] ?? null,
                    'notes' => $data['contract_notes'] ?? null,
                ]);
            }

            $employee->load([
                'currentPosition.department',
                'currentPosition.jobTitle',
                'financials',
                'contracts',
            ]);

            return response()->json(['data' => $employee, 'message' => 'تم إنشاء الموظف بنجاح'], 201);
        });
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $employee = HrEmployee::findOrFail($id);
        $data = $request->validate([
            'first_name' => 'sometimes|required|string|max:100',
            'last_name' => 'sometimes|required|string|max:100',
            'national_id' => 'nullable|string|unique:hr_employees,national_id,' . $id,
            'birth_date' => 'nullable|date',
            'gender' => 'nullable|in:male,female',
            'nationality' => 'nullable|string',
            'phone' => 'nullable|string',
            'personal_email' => 'nullable|email',
            'address' => 'nullable|string',
            'hire_date' => 'nullable|date',
        ]);

        $employee->update($data);
        return response()->json(['data' => $employee, 'message' => 'تم تحديث بيانات الموظف بنجاح']);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $employee = HrEmployee::findOrFail($id);
        $data = $request->validate([
            'status' => 'required|in:active,suspended,terminated',
            'reason' => 'nullable|string',
            'effective_date' => 'nullable|date',
        ]);

        $oldStatus = $employee->status;
        $employee->update(['status' => $data['status']]);

        HrEmployeeHistory::create([
            'employee_id' => $employee->id,
            'change_type' => 'status_change',
            'old_value' => ['status' => $oldStatus],
            'new_value' => ['status' => $data['status'], 'reason' => $data['reason'] ?? null, 'effective_date' => $data['effective_date'] ?? null],
            'changed_by' => $request->user()->id,
            'changed_at' => now(),
        ]);

        return response()->json(['data' => $employee, 'message' => 'تم تحديث حالة الموظف بنجاح']);
    }

    public function updatePosition(Request $request, int $id): JsonResponse
    {
        $employee = HrEmployee::findOrFail($id);
        $data = $request->validate([
            'department_id' => 'nullable|exists:hr_departments,id',
            'job_title_id' => 'nullable|exists:hr_job_titles,id',
            'direct_manager_id' => 'nullable|exists:hr_employees,id',
            'start_date' => 'nullable|date',
        ]);

        $currentPosition = $employee->currentPosition;
        $oldValue = $currentPosition ? [
            'department_id' => $currentPosition->department_id,
            'job_title_id' => $currentPosition->job_title_id,
            'direct_manager_id' => $currentPosition->direct_manager_id,
        ] : null;

        if ($currentPosition) {
            $currentPosition->update(['is_current' => false, 'end_date' => $data['start_date'] ?? now()]);
        }

        $newPosition = HrEmployeePosition::create([
            'employee_id' => $employee->id,
            'department_id' => $data['department_id'] ?? null,
            'job_title_id' => $data['job_title_id'] ?? null,
            'direct_manager_id' => $data['direct_manager_id'] ?? null,
            'start_date' => $data['start_date'] ?? now(),
            'is_current' => true,
        ]);

        HrEmployeeHistory::create([
            'employee_id' => $employee->id,
            'change_type' => 'position_change',
            'old_value' => $oldValue,
            'new_value' => [
                'department_id' => $data['department_id'] ?? null,
                'job_title_id' => $data['job_title_id'] ?? null,
                'direct_manager_id' => $data['direct_manager_id'] ?? null,
            ],
            'changed_by' => $request->user()->id,
            'changed_at' => now(),
        ]);

        return response()->json(['data' => $newPosition->load(['department', 'jobTitle']), 'message' => 'تم تحديث الوظيفة بنجاح']);
    }

    public function updateSalary(Request $request, int $id): JsonResponse
    {
        $employee = HrEmployee::findOrFail($id);
        $data = $request->validate([
            'basic_salary' => 'required|numeric|min:0',
        ]);

        $financial = HrEmployeeFinancial::firstOrCreate(['employee_id' => $employee->id]);
        $oldSalary = $financial->basic_salary;
        $financial->update(['basic_salary' => $data['basic_salary']]);

        HrEmployeeHistory::create([
            'employee_id' => $employee->id,
            'change_type' => 'salary_change',
            'old_value' => ['basic_salary' => $oldSalary],
            'new_value' => ['basic_salary' => $data['basic_salary']],
            'changed_by' => $request->user()->id,
            'changed_at' => now(),
        ]);

        return response()->json(['data' => $financial, 'message' => 'تم تحديث الراتب بنجاح']);
    }

    public function storeContract(Request $request, int $id): JsonResponse
    {
        HrEmployee::findOrFail($id);
        $data = $request->validate([
            'contract_type' => 'required|in:permanent,temporary,part-time,freelance',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after:start_date',
            'file_url' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data['employee_id'] = $id;
        $contract = HrEmployeeContract::create($data);

        HrEmployeeHistory::create([
            'employee_id' => $id,
            'change_type' => 'contract_added',
            'old_value' => null,
            'new_value' => ['contract_type' => $data['contract_type'], 'start_date' => $data['start_date']],
            'changed_by' => $request->user()->id,
            'changed_at' => now(),
        ]);

        return response()->json(['data' => $contract, 'message' => 'تم إضافة العقد بنجاح'], 201);
    }

    public function contracts(int $id): JsonResponse
    {
        HrEmployee::findOrFail($id);
        $contracts = HrEmployeeContract::where('employee_id', $id)->orderByDesc('created_at')->get();
        return response()->json(['data' => $contracts]);
    }

    public function history(int $id): JsonResponse
    {
        HrEmployee::findOrFail($id);
        $history = HrEmployeeHistory::with('changedBy')
            ->where('employee_id', $id)
            ->orderByDesc('changed_at')
            ->get();
        return response()->json(['data' => $history]);
    }

    private function generateEmployeeCode(): string
    {
        $last = HrEmployee::orderByDesc('id')->first();
        $num = $last ? ((int) substr($last->employee_code, 3)) + 1 : 1;
        return 'EMP' . str_pad($num, 4, '0', STR_PAD_LEFT);
    }
}
