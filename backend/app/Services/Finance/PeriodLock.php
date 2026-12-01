<?php

namespace App\Services\Finance;

use App\Exceptions\FinanceException;
use App\Models\Safe;
use App\Models\SafeClosing;

class PeriodLock
{
    public function latestClosedDate(int $safeId): ?string
    {
        $date = SafeClosing::query()
            ->where('safe_id', $safeId)
            ->whereIn('status', ['closed', 'pending_approval'])
            ->max('business_date');

        return $date ? (string) $date : null;
    }

    public function assertOpen(Safe $safe, string $date, bool $bypass = false): void
    {
        if ($bypass) {
            return;
        }
        $latest = $this->latestClosedDate($safe->id);
        if ($latest && $date <= substr($latest, 0, 10)) {
            throw new FinanceException('اليوم مقفل. لا يمكن تسجيل حركة بتاريخ مقفل إلا بعد إعادة الفتح', 422, 'locked_period');
        }
    }
}
