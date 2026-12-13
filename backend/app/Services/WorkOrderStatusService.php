<?php

namespace App\Services;

use App\Models\ClientBalanceLog;
use App\Models\ClientCollectionDue;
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

    public function transition(
        WorkOrder $order,
        string $to,
        ?User $user,
        ?string $reason = null,
        array $options = []
    ): WorkOrder {
        return DB::transaction(function () use ($order, $to, $user, $reason, $options) {
            $locked = WorkOrder::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $from = (string) $locked->status;
            if ($from === $to) {
                return $locked;
            }
            $this->assertAllowed($from, $to, $user, $reason);

            if ($to === 'confirmed') {
                $locked->loadMissing('client');
                $allowOverride = (bool) ($options['allow_balance_override'] ?? false);
                $overrideNote = trim((string) ($options['override_note'] ?? ''));
                $shortfall = 0.0;
                $balanceBefore = 0.0;

                if ($locked->client) {
                    $balanceBefore = round((float) $locked->client->balance, 2);
                    $shortfall = $this->pricing->shortfallBeyondAllowance(
                        $locked->client,
                        (float) $locked->total
                    );
                    if ($shortfall > 0.001) {
                        if (! $allowOverride) {
                            $this->pricing->assertBalanceAllowsCharge(
                                $locked->client,
                                (float) $locked->total
                            );
                        } elseif (! $this->canOverrideBalance($user)) {
                            throw ValidationException::withMessages([
                                'balance' => 'تجاوز الرصيد مسموح للمدير أو من لديه صلاحية أوامر الشغل المعلقة فقط.',
                            ]);
                        }
                    }
                }

                $locked->status = 'confirmed';
                $locked->pending_reason = null;
                $locked->pending_note = null;
                $locked->pending_since = null;
                $locked->save();
                $fresh = $locked->fresh();
                $this->stock->consume($fresh, $user?->id);
                $this->balances->chargeOnConfirm($fresh->fresh(), $user?->id);

                $balanceAfter = $locked->client
                    ? round((float) $locked->client->fresh()->balance, 2)
                    : null;

                $action = $from === 'pending' ? 'approve' : 'confirm';
                $meta = null;
                if ($shortfall > 0.001 && $allowOverride) {
                    $due = $this->recordCollectionDue(
                        $locked,
                        $shortfall,
                        $balanceBefore,
                        $balanceAfter,
                        $user,
                        $overrideNote
                    );
                    $meta = [
                        'balance_override' => true,
                        'shortfall' => $shortfall,
                        'collection_due_id' => $due->id,
                        'urgency' => 'asap',
                    ];
                    $reason = $reason
                        ? ($reason.' | تجاوز رصيد — مستحق تحصيل عاجل '.$this->fmt($shortfall))
                        : ('تجاوز رصيد — مستحق تحصيل عاجل '.$this->fmt($shortfall));
                }

                $this->recordAction($locked->id, $user?->id, $action, $reason, $meta);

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
                $openDue = ClientCollectionDue::where('work_order_id', $locked->id)
                    ->where('status', 'open')
                    ->first();
                if ($openDue) {
                    $suffix = 'أُلغي مع إلغاء أمر الشغل';
                    $openDue->status = 'cancelled';
                    $openDue->notes = trim((string) $openDue->notes) === ''
                        ? $suffix
                        : rtrim((string) $openDue->notes).' | '.$suffix;
                    $openDue->save();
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

                $completedId = (int) $locked->id;
                DB::afterCommit(static function () use ($completedId) {
                    \App\Support\HpDfeImpressionsSync::afterResponse($completedId);
                });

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

    private function canOverrideBalance(?User $user): bool
    {
        if (! $user) {
            return false;
        }
        if ($user->role === 'admin' || (method_exists($user, 'isAdmin') && $user->isAdmin())) {
            return true;
        }

        return method_exists($user, 'hasPermission') && $user->hasPermission('work_orders.pending');
    }

    private function recordCollectionDue(
        WorkOrder $order,
        float $shortfall,
        float $balanceBefore,
        ?float $balanceAfter,
        ?User $user,
        string $overrideNote
    ): ClientCollectionDue {
        $notes = 'تجاوز رصيد عند اعتماد أمر الشغل — مطلوب التحصيل في أسرع وقت';
        if ($overrideNote !== '') {
            $notes .= ' | '.$overrideNote;
        }

        $due = ClientCollectionDue::updateOrCreate(
            ['work_order_id' => $order->id],
            [
                'client_id' => $order->client_id,
                'amount' => $shortfall,
                'order_total' => round((float) $order->total, 2),
                'balance_before' => $balanceBefore,
                'balance_after' => $balanceAfter,
                'status' => 'open',
                'urgency' => 'asap',
                'approved_by' => $user?->id,
                'notes' => $notes,
                'collected_at' => null,
            ]
        );

        ClientBalanceLog::create([
            'client_id' => $order->client_id,
            'amount_delta' => 0,
            'balance_after' => $balanceAfter ?? $balanceBefore,
            'reason' => 'balance_override_due',
            'reference_type' => 'work_order',
            'reference_id' => $order->id,
            'notes' => 'مستحق تحصيل عاجل '.$this->fmt($shortfall).' ج.م بسبب تجاوز الرصيد عند اعتماد الأمر '.($order->invoice_number ?? $order->id),
            'created_by' => $user?->id,
        ]);

        return $due;
    }

    private function fmt(float $n): string
    {
        return number_format($n, 2, '.', '');
    }
}
