<?php

namespace App\Http\Controllers\Finance;

use App\Models\Safe;
use App\Services\Finance\AuditLogger;
use App\Services\Finance\IdempotencyGuard;
use App\Services\Finance\SafeManager;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SafeController extends FinanceController
{
    public function index(Request $request)
    {
        return $this->run(function () use ($request) {
            $query = Safe::query()->with('assignedUsers:id,name');
            $this->scopeSafes($query, $this->user($request), 'id');
            if ($search = $request->query('q')) {
                $query->where(function ($q) use ($search) {
                    $q->where('name_ar', 'like', "%{$search}%")
                        ->orWhere('name_en', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%");
                });
            }
            if ($request->filled('type')) {
                $query->where('type', $request->query('type'));
            }
            if ($request->query('active') === '1') {
                $query->where('is_active', true);
            }

            return $this->ok($this->paginate($query, $request, ['id', 'code', 'name_ar', 'current_balance', 'created_at']));
        });
    }

    public function tree(SafeManager $safes, Request $request)
    {
        return $this->run(fn () => $this->ok($safes->tree($this->user($request))));
    }

    public function show(Request $request, int $id)
    {
        return $this->run(function () use ($request, $id) {
            $safe = $this->safeOrFail($this->user($request), $id)->load('assignedUsers:id,name,email', 'parent:id,name_ar,code', 'children:id,parent_id,name_ar,code,current_balance,currency');

            return $this->ok($safe);
        });
    }

    public function store(Request $request, SafeManager $safes, IdempotencyGuard $guard)
    {
        return $this->run(function () use ($request, $safes, $guard) {
            $data = $request->validate([
                'name_ar' => 'required|string|max:255',
                'name_en' => 'nullable|string|max:255',
                'parent_id' => 'nullable|integer|exists:safes,id',
                'currency' => 'nullable|string|size:3',
                'safe_kind' => ['nullable', Rule::in(['cash', 'bank', 'wallet', 'custody'])],
                'branch_id' => 'nullable|integer',
                'responsible_user_id' => 'nullable|integer|exists:users,id',
                'opening_balance' => 'nullable|numeric|min:0',
                'min_balance_alert' => 'nullable|numeric|min:0',
                'max_balance_limit' => 'nullable|numeric|min:0',
                'allow_negative' => 'nullable|boolean',
                'notes' => 'nullable|string',
                'user_ids' => 'nullable|array',
                'user_ids.*' => 'integer|exists:users,id',
                'date' => 'nullable|date_format:Y-m-d',
            ]);

            return $guard->run($request, $this->user($request), function () use ($safes, $request, $data) {
                $safe = $safes->create($this->user($request), $data);

                return [201, ['success' => true, 'message' => 'تم إنشاء الخزينة', 'data' => $safe]];
            });
        });
    }

    public function update(Request $request, SafeManager $safes, int $id)
    {
        return $this->run(function () use ($request, $safes, $id) {
            $safe = $this->safeOrFail($this->user($request), $id);
            $data = $request->validate([
                'name_ar' => 'sometimes|required|string|max:255',
                'name_en' => 'nullable|string|max:255',
                'parent_id' => 'nullable|integer|exists:safes,id',
                'currency' => 'nullable|string|size:3',
                'safe_kind' => ['nullable', Rule::in(['cash', 'bank', 'wallet', 'custody'])],
                'branch_id' => 'nullable|integer',
                'responsible_user_id' => 'nullable|integer|exists:users,id',
                'min_balance_alert' => 'nullable|numeric|min:0',
                'max_balance_limit' => 'nullable|numeric|min:0',
                'allow_negative' => 'nullable|boolean',
                'is_active' => 'nullable|boolean',
                'notes' => 'nullable|string',
                'user_ids' => 'nullable|array',
                'user_ids.*' => 'integer|exists:users,id',
            ]);

            return $this->ok($safes->update($this->user($request), $safe, $data), 'تم تحديث الخزينة');
        });
    }

    public function destroy(Request $request, SafeManager $safes, AuditLogger $audit, int $id)
    {
        return $this->run(function () use ($request, $safes, $id) {
            $safe = $this->safeOrFail($this->user($request), $id);
            $result = $safes->deactivateOrDelete($this->user($request), $safe);
            $message = $result->trashed() ? 'تم حذف الخزينة' : 'الخزينة لها سجل، تم إيقافها بدلاً من حذفها';

            return $this->ok($result, $message);
        });
    }
}
