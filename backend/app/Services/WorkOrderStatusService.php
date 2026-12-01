<?php

namespace App\Services;

use App\Models\OrderAction;
use App\Models\User;
use App\Models\WorkOrder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * One status drives the work order. Stock is consumed on the way into
 * confirmed, and returned on cancel only when production has not started.
 */
class WorkOrderStatusService
{
    public function __construct(
        private readonly WorkOrderStockService $stock,
        private readonly ClientBalanceService $balances,
        private readonly ClientPricingService $pricing,
    ) {
    }

    public function transition(WorkOrder $order, string $to, ?User $user, ?string $reason = null): WorkOrder
    {
        return DB::transaction(function () use ($order, $to, $user, $reason) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $from = (string) $locked->status;
            if ($from === $to) {
                return $locked;
            }
            $this->assertAllowed($from, $to, $user, $reason);

            if ($to === 'confirmed') {
                $locked->loadMissing('client');
                if ($locked->client) {
                    $this->pricing->assertBalanceAllowsCharge($locked->client, (float) $locked->total);
                }
                $locked->status = 'confirmed';
                $locked->pending_reason = null;
                $locked->pending_note = null;
                $locked->pending_since = null;
                $locked->save();
                $fresh = $locked->fresh();
                $this->stock->consume($fresh, $user?->id);
                $this->balances->chargeOnConfirm($fresh->fresh(), $user?->id);
                $this->recordAction($locked->id, $user?->id, $from === 'pending' ? 'approve' : 'confirm', $reason);

                return $locked->fresh();
            }

            if ($to === 'cancelled') {
                if ($from === 'pending' && trim((string) $reason) === '') {
                    throw ValidationException::withMessages([
                        'reason' => 'سبب الإلغاء مطلوب للأوامر المعلقة.',
                    ]);
                }
                if ($locked->stock_consumed_legacy) {
                    if (trim((string) $reason) === '') {
                        throw ValidationException::withMessages([
                            'reason' => 'أمر قديم بلا خطة مخزون موثوقة. الإرجاع التلقائي ممنوع. أرسل سبب التسوية اليدوية.',
                        ]);
                    }
                } elseif (! $this->stock->productionStarted($locked)) {
                    $this->stock->returnAll($locked, $user?->id, $reason ?: 'إلغاء أمر الشغل');
                    $this->balances->reverseOpenCharge($locked, $user?->id);
                }
                $locked->status = 'cancelled';
                $locked->save();
                $this->recordAction($locked->id, $user?->id, 'cancel', $reason);

                return $locked->fresh();
            }

            if ($to === 'in_production') {
                $locked->status = 'in_production';
                $locked->execution_status = 'in_progress';
                if ($locked->execution_started_at === null) {
                    $locked->execution_started_at = now();
                }
                $locked->save();

                return $locked->fresh();
            }

            if ($to === 'completed') {
                $locked->status = 'completed';
                $locked->execution_status = 'completed';
                $locked->save();

                return $locked->fresh();
            }

            $locked->status = $to;
            $locked->save();

            return $locked->fresh();
        });
    }

    public function assertAllowed(string $from, string $to, ?User $user, ?string $reason): void
    {
        $allowed = [
            'draft' => ['confirmed', 'cancelled'],
            'pending' => ['confirmed', 'cancelled'],
            'confirmed' => ['in_production', 'cancelled'],
            'in_production' => ['completed', 'cancelled'],
        ];

        if (! in_array($to, $allowed[$from] ?? [], true)) {
            throw ValidationException::withMessages([
                'status' => "لا يمكن تغيير الحالة من {$from} إلى {$to}.",
            ]);
        }

        if ($from === 'in_production' && $to === 'cancelled') {
            if (trim((string) $reason) === '') {
                throw ValidationException::withMessages([
                    'reason' => 'إلغاء أمر بدأ إنتاجه يحتاج سبب مدير.',
                ]);
            }
            if (! $user || $user->role !== 'admin') {
                throw ValidationException::withMessages([
                    'status' => 'إلغاء أمر بدأ إنتاجه مسموح للمدير فقط.',
                ]);
            }
        }
    }

    public function recordAction(int $workOrderId, ?int $userId, string $action, ?string $note = null, ?array $meta = null): void
    {
        OrderAction::create([
            'work_order_id' => $workOrderId,
            'user_id' => $userId,
            'action' => $action,
            'note' => $note,
            'meta' => $meta,
        ]);
    }
}
