<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Notification;
use App\Models\Safe;
use App\Models\User;
use Illuminate\Support\Facades\Schema;

class AlertService
{
    public function afterBalanceChange(Safe $safe, string $before, string $after): void
    {
        if ($safe->min_balance_alert !== null
            && Money::cmp($before, (string) $safe->min_balance_alert) > 0
            && Money::cmp($after, (string) $safe->min_balance_alert) <= 0) {
            $this->notifySafe($safe, 'warning', 'رصيد منخفض', 'الخزينة '.$safe->name_ar.' انخفضت عن حد التنبيه.');
        }
        if ($safe->max_balance_limit !== null
            && Money::cmp($before, (string) $safe->max_balance_limit) <= 0
            && Money::cmp($after, (string) $safe->max_balance_limit) > 0) {
            $this->notifySafe($safe, 'warning', 'تجاوز سقف الخزينة', 'الخزينة '.$safe->name_ar.' تجاوزت الحد الأعلى.');
        }
    }

    public function notifySafe(Safe $safe, string $type, string $title, string $message): void
    {
        if (! Schema::hasTable('notifications')) {
            return;
        }
        $userIds = [];
        if ($safe->responsible_user_id) {
            $userIds[] = (int) $safe->responsible_user_id;
        }
        $managers = User::query()
            ->where('role', 'admin')
            ->orWhereHas('roles', fn ($q) => $q->where('slug', 'finance_manager'))
            ->pluck('id');
        foreach ($managers as $id) {
            $userIds[] = (int) $id;
        }
        foreach (array_unique($userIds) as $userId) {
            Notification::create([
                'user_id' => $userId,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'link' => '/?tab=finance&sub=treasury-safes',
            ]);
        }
    }
}
