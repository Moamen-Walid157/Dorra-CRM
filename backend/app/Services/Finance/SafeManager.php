<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class SafeManager
{
    public function __construct(
        private FinanceAuthorizer $auth,
        private SequenceGenerator $sequences,
        private SafeLedger $ledger,
        private AuditLogger $audit,
    ) {}

    public function create(User $user, array $data): Safe
    {
        return DB::transaction(function () use ($user, $data) {
            $parent = null;
            if (! empty($data['parent_id'])) {
                $parent = Safe::whereKey($data['parent_id'])->lockForUpdate()->first();
                if (! $parent) {
                    throw new FinanceException('الخزينة الأم غير موجودة', 422, 'invalid_parent');
                }
                $this->assertNoCycle(null, (int) $parent->id);
            }
            $type = $parent ? 'sub' : 'main';
            if (($data['type'] ?? $type) === 'main' && $parent) {
                throw new FinanceException('الخزينة الفرعية يجب أن تتبع خزينة أم', 422, 'invalid_parent');
            }
            if ($type === 'main' && Safe::where('type', 'main')->whereNull('parent_id')->exists() && empty($data['allow_extra_main'])) {
                // Multiple main safes are allowed (branches). No extra restriction.
            }
            $currency = strtoupper($data['currency'] ?? (string) FinanceSettings::get('default_currency', 'EGP'));
            if (! preg_match('/^[A-Z]{3}$/', $currency)) {
                throw new FinanceException('العملة غير صالحة', 422, 'invalid_currency');
            }
            $opening = isset($data['opening_balance']) && $data['opening_balance'] !== '' && $data['opening_balance'] !== null
                ? Money::normalize((string) $data['opening_balance'])
                : '0.00';
            if (Money::cmp($opening, '0.00') < 0) {
                throw new FinanceException('رصيد الافتتاح لا يكون سالباً', 422, 'invalid_amount');
            }

            $safe = Safe::create([
                'code' => $this->sequences->next('SF'),
                'name_ar' => $data['name_ar'],
                'name_en' => $data['name_en'] ?? null,
                'type' => $type,
                'parent_id' => $parent?->id,
                'currency' => $currency,
                'safe_kind' => $data['safe_kind'] ?? 'cash',
                'branch_id' => $data['branch_id'] ?? null,
                'responsible_user_id' => $data['responsible_user_id'] ?? null,
                'opening_balance' => $opening,
                'current_balance' => '0.00',
                'balance_version' => 0,
                'min_balance_alert' => $data['min_balance_alert'] ?? null,
                'max_balance_limit' => $data['max_balance_limit'] ?? null,
                'allow_negative' => (bool) ($data['allow_negative'] ?? false),
                'is_active' => true,
                'notes' => $data['notes'] ?? null,
                'created_by' => $user->id,
            ]);

            $assignees = array_map('intval', $data['user_ids'] ?? []);
            if ($safe->responsible_user_id) {
                $assignees[] = (int) $safe->responsible_user_id;
            }
            if ($assignees) {
                $safe->assignedUsers()->sync(array_unique($assignees));
            }

            if (Money::cmp($opening, '0.00') > 0) {
                $this->ledger->post($user, [
                    'safe_id' => $safe->id,
                    'type' => 'opening_balance',
                    'amount' => $opening,
                    'date' => $data['date'] ?? now()->toDateString(),
                    'description' => 'رصيد افتتاح '.$safe->name_ar,
                    'currency' => $currency,
                ], true);
                $safe->refresh();
            }

            $this->audit->log($user, 'safe.create', 'safe', $safe->id, null, $safe->only(['code', 'name_ar', 'type', 'parent_id']));

            return $safe->load('assignedUsers:id,name,email');
        });
    }

    public function update(User $user, Safe $safe, array $data): Safe
    {
        return DB::transaction(function () use ($user, $safe, $data) {
            $safe = Safe::whereKey($safe->id)->lockForUpdate()->firstOrFail();
            $old = $safe->only(['name_ar', 'name_en', 'parent_id', 'is_active', 'allow_negative', 'min_balance_alert', 'max_balance_limit']);
            if (array_key_exists('parent_id', $data) && (int) $data['parent_id'] !== (int) $safe->parent_id) {
                if ($safe->type === 'main' && empty($data['parent_id'])) {
                    // stay main
                } else {
                    $parentId = $data['parent_id'] ? (int) $data['parent_id'] : null;
                    if ($parentId === (int) $safe->id) {
                        throw new FinanceException('لا يمكن أن تكون الخزينة أباً لنفسها', 422, 'cycle');
                    }
                    if ($parentId) {
                        $this->assertNoCycle($safe->id, $parentId);
                        $safe->parent_id = $parentId;
                        $safe->type = 'sub';
                    }
                }
            }
            foreach (['name_ar', 'name_en', 'safe_kind', 'notes', 'branch_id', 'responsible_user_id'] as $field) {
                if (array_key_exists($field, $data)) {
                    $safe->{$field} = $data[$field];
                }
            }
            if (array_key_exists('allow_negative', $data)) {
                $safe->allow_negative = (bool) $data['allow_negative'];
            }
            if (array_key_exists('is_active', $data)) {
                $safe->is_active = (bool) $data['is_active'];
            }
            if (array_key_exists('min_balance_alert', $data)) {
                $safe->min_balance_alert = $data['min_balance_alert'] !== null && $data['min_balance_alert'] !== ''
                    ? Money::normalize((string) $data['min_balance_alert']) : null;
            }
            if (array_key_exists('max_balance_limit', $data)) {
                $safe->max_balance_limit = $data['max_balance_limit'] !== null && $data['max_balance_limit'] !== ''
                    ? Money::normalize((string) $data['max_balance_limit']) : null;
            }
            if (array_key_exists('currency', $data) && strtoupper((string) $data['currency']) !== $safe->currency) {
                if ($safe->transactions()->exists()) {
                    throw new FinanceException('لا يمكن تغيير عملة خزينة لها حركات', 422, 'currency_locked');
                }
                $safe->currency = strtoupper((string) $data['currency']);
            }
            $safe->save();
            if (array_key_exists('user_ids', $data)) {
                $ids = array_map('intval', $data['user_ids'] ?? []);
                if ($safe->responsible_user_id) {
                    $ids[] = (int) $safe->responsible_user_id;
                }
                $safe->assignedUsers()->sync(array_unique($ids));
            }
            $this->audit->log($user, 'safe.update', 'safe', $safe->id, $old, $safe->only(array_keys($old)));

            return $safe->fresh()->load('assignedUsers:id,name,email');
        });
    }

    public function deactivateOrDelete(User $user, Safe $safe): Safe
    {
        return DB::transaction(function () use ($user, $safe) {
            $safe = Safe::whereKey($safe->id)->lockForUpdate()->firstOrFail();
            $hasChildren = Safe::where('parent_id', $safe->id)->exists();
            $hasTx = $safe->transactions()->exists();
            $balance = Money::normalize((string) $safe->current_balance);
            if ($hasChildren || $hasTx || ! Money::isZero($balance)) {
                $safe->is_active = false;
                $safe->save();
                $this->audit->log($user, 'safe.deactivate', 'safe', $safe->id, ['is_active' => true], ['is_active' => false]);

                return $safe;
            }
            $this->audit->log($user, 'safe.delete', 'safe', $safe->id, $safe->only(['code', 'name_ar']), null);
            $safe->delete();

            return $safe;
        });
    }

    public function tree(User $user): array
    {
        $ids = $this->auth->accessibleSafeIds($user);
        $query = Safe::query()->orderBy('code');
        if ($ids !== null) {
            $query->whereIn('id', $ids === [] ? [0] : $ids);
        }
        $safes = $query->get();
        $byParent = [];
        foreach ($safes as $safe) {
            $parentKey = $ids !== null && $safe->parent_id && ! $safes->contains('id', $safe->parent_id)
                ? 0
                : (int) ($safe->parent_id ?? 0);
            $byParent[$parentKey][] = $safe;
        }
        $walk = function (int $parentId) use (&$walk, $byParent): array {
            $nodes = [];
            foreach ($byParent[$parentId] ?? [] as $safe) {
                $children = $walk($safe->id);
                $desc = '0.00';
                foreach ($children as $child) {
                    if ($child['currency'] === $safe->currency) {
                        $desc = Money::add($desc, $child['rollup_balance']);
                    }
                }
                $own = Money::normalize((string) $safe->current_balance);
                $nodes[] = [
                    'id' => $safe->id,
                    'code' => $safe->code,
                    'name_ar' => $safe->name_ar,
                    'name_en' => $safe->name_en,
                    'type' => $safe->type,
                    'safe_kind' => $safe->safe_kind,
                    'currency' => $safe->currency,
                    'parent_id' => $safe->parent_id,
                    'is_active' => $safe->is_active,
                    'allow_negative' => $safe->allow_negative,
                    'own_balance' => $own,
                    'descendants_balance' => $desc,
                    'rollup_balance' => Money::add($own, $desc),
                    'min_balance_alert' => $safe->min_balance_alert,
                    'max_balance_limit' => $safe->max_balance_limit,
                    'children' => $children,
                ];
            }

            return $nodes;
        };

        return $walk(0);
    }

    private function assertNoCycle(?int $safeId, int $parentId): void
    {
        $cursor = $parentId;
        $seen = $safeId ? [$safeId] : [];
        while ($cursor) {
            if (in_array($cursor, $seen, true)) {
                throw new FinanceException('لا يمكن إنشاء حلقة بين الخزائن', 422, 'cycle');
            }
            $seen[] = $cursor;
            $cursor = Safe::whereKey($cursor)->value('parent_id');
            $cursor = $cursor ? (int) $cursor : null;
        }
    }
}
