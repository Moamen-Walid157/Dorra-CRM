<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class FinanceAuthorizer
{
    public function can(?User $user, string $permission): bool
    {
        if (! $user) {
            return false;
        }
        if ($user->role === 'admin') {
            return true;
        }

        return $user->hasPermission($permission);
    }

    public function assert(?User $user, string $permission): void
    {
        if (! $this->can($user, $permission)) {
            throw new FinanceException('غير مصرح لك بهذا الإجراء', 403, 'forbidden');
        }
    }

    public function canAccessSafe(User $user, Safe $safe): bool
    {
        if ($user->role === 'admin' || $user->hasPermission('finance.safes.view_all')) {
            return true;
        }
        if ((int) $safe->responsible_user_id === (int) $user->id) {
            return true;
        }

        return DB::table('safe_user')
            ->where('safe_id', $safe->id)
            ->where('user_id', $user->id)
            ->exists();
    }

    public function assertSafe(User $user, Safe $safe): void
    {
        if (! $this->canAccessSafe($user, $safe)) {
            throw new FinanceException('لا يمكنك الوصول إلى هذه الخزينة', 403, 'safe_forbidden');
        }
    }

    /**
     * null means every safe. An array is the allow-list (may be empty).
     */
    public function accessibleSafeIds(User $user): ?array
    {
        if ($user->role === 'admin' || $user->hasPermission('finance.safes.view_all')) {
            return null;
        }
        $assigned = DB::table('safe_user')->where('user_id', $user->id)->pluck('safe_id')->all();
        $responsible = Safe::where('responsible_user_id', $user->id)->pluck('id')->all();

        return array_values(array_unique(array_map('intval', array_merge($assigned, $responsible))));
    }

    public function assertCanApprove(User $user, string $permission, ?int $createdBy): void
    {
        $this->assert($user, $permission);
        if ($user->role !== 'admin' && $createdBy !== null && (int) $createdBy === (int) $user->id) {
            throw new FinanceException('لا يمكنك اعتماد حركة أنشأتها', 403, 'self_approval');
        }
    }
}
