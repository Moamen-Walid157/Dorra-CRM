<?php

namespace App\Services\Finance;

use App\Models\FinanceAuditLog;
use App\Models\User;

class AuditLogger
{
    public function log(?User $user, string $action, string $entityType, ?int $entityId, ?array $old, ?array $new): void
    {
        FinanceAuditLog::create([
            'user_id' => $user?->id,
            'ip' => request()?->ip(),
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'old_values' => $old,
            'new_values' => $new,
            'created_at' => now(),
        ]);
    }
}
