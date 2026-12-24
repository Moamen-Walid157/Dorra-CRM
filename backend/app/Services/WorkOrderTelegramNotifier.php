<?php

namespace App\Services;

use App\Models\WorkOrder;
use App\Models\WorkOrderItem;
use Illuminate\Support\Facades\Log;

class WorkOrderTelegramNotifier
{
    public function __construct(private TelegramService $telegram) {}

    public function notifyStarted(WorkOrder $workOrder): void
    {
        \App\Support\DetachedArtisan::run('started-telegram', (int) $workOrder->id);
    }

    public function notifyStartedNow(WorkOrder $workOrder): void
    {
        $wo = $workOrder->relationLoaded('client') ? $workOrder : $workOrder->load('client');
        $this->sendIfNotAlreadySent($wo, 'started', function () use ($wo) {
                $client = $wo->client;
                if (! $client?->telegram_chat_id) {
                    return true;
                }

                if (! $client->shouldReceiveTelegramWorkOrderStage('started')) {
                    return true;
                }

                $message = "🟡 <b>تم البدأ</b>\n\n"
                    . "مرحباً <b>{$client->name}</b>\n"
                    . "تم بدء تنفيذ طلبك رقم <b>{$wo->invoice_number}</b>.\n"
                    . "سنُعلمك فور الانتهاء. 🙏";

                return $this->telegram->sendMessage($client->telegram_chat_id, $message);
        });
    }

    /**
     * Fired when a single work-order item (جزء / منتج) transitions to in_progress.
     * Detailed mode only — start_end mode skips item-level stages.
     */
    public function notifyItemStarted(WorkOrderItem $item): void
    {
        $itemId = (int) $item->id;
        $woId   = (int) $item->work_order_id;

        app()->terminating(function () use ($itemId, $woId) {
            $wo = WorkOrder::with('client')->find($woId);
            if (! $wo) {
                return;
            }
            $it = WorkOrderItem::find($itemId);
            if (! $it) {
                return;
            }

            $stage = 'item_start_'.$itemId;
            $this->sendIfNotAlreadySent($wo, $stage, function () use ($wo, $it) {
                $client = $wo->client;
                if (! $client?->telegram_chat_id) {
                    return true;
                }

                if (! $client->shouldReceiveTelegramWorkOrderStage('item_start')) {
                    return true;
                }

                $itemName = trim((string) ($it->item_name ?? ''));
                $label    = $itemName !== '' ? " <b>{$itemName}</b>" : '';

                $message = "⚙️ <b>جاري العمل</b>\n\n"
                    . "طلبك رقم <b>{$wo->invoice_number}</b>\n"
                    . "جاري العمل على{$label} الآن. 🔄";

                return $this->telegram->sendMessage($client->telegram_chat_id, $message);
            });
        });
    }

    /**
     * Fired when a single work-order item (جزء / منتج) is fully completed.
     * Detailed mode only — start_end mode skips item-level stages.
     */
    public function notifyItemCompleted(WorkOrderItem $item): void
    {
        $itemId = (int) $item->id;
        $woId   = (int) $item->work_order_id;

        app()->terminating(function () use ($itemId, $woId) {
            $wo = WorkOrder::with('client')->find($woId);
            if (! $wo) {
                return;
            }
            $it = WorkOrderItem::find($itemId);
            if (! $it) {
                return;
            }

            $stage = 'item_done_'.$itemId;
            $this->sendIfNotAlreadySent($wo, $stage, function () use ($wo, $it) {
                $client = $wo->client;
                if (! $client?->telegram_chat_id) {
                    return true;
                }

                if (! $client->shouldReceiveTelegramWorkOrderStage('item_done')) {
                    return true;
                }

                $itemName = trim((string) ($it->item_name ?? ''));
                $label    = $itemName !== '' ? " <b>{$itemName}</b>" : '';

                $message = "✅ <b>تم الانتهاء</b>\n\n"
                    . "طلبك رقم <b>{$wo->invoice_number}</b>\n"
                    . "تم الانتهاء من{$label}. ✔️";

                return $this->telegram->sendMessage($client->telegram_chat_id, $message);
            });
        });
    }

    public function notifyCompleted(WorkOrder $workOrder): void
    {
        $id = (int) $workOrder->id;
        app()->terminating(function () use ($id) {
            $wo = WorkOrder::with('client')->find($id);
            if (! $wo || ($wo->execution_status ?? '') !== 'completed') {
                return;
            }
            $this->sendIfNotAlreadySent($wo, 'completed', function () use ($wo) {
                $client = $wo->client;
                if (! $client?->telegram_chat_id) {
                    return true;
                }

                if (! $client->shouldReceiveTelegramWorkOrderStage('completed')) {
                    return true;
                }

                $message = "✅ <b>تم الانتهاء — جاهز للاستلام</b>\n\n"
                    . "مرحباً <b>{$client->name}</b> 🎉\n"
                    . "طلبك رقم <b>{$wo->invoice_number}</b> جاهز.\n"
                    . "الفاتورة مرفقة بالأسفل. 📄";

                $sent = $this->telegram->sendMessage($client->telegram_chat_id, $message);

                $pdfBinary = app(InvoiceService::class)->generate($wo);
                $filename  = "invoice-{$wo->invoice_number}.pdf";
                $docSent   = $this->telegram->sendDocument(
                    $client->telegram_chat_id,
                    $pdfBinary,
                    $filename,
                    "فاتورة أمر الشغل {$wo->invoice_number}"
                );

                return $sent && $docSent;
            });
        });
    }

    /**
     * After delivery warehouse confirms handoff (delivery_handoff_scanned_at).
     */
    public function notifyDelivered(WorkOrder $workOrder): void
    {
        $id = (int) $workOrder->id;
        app()->terminating(function () use ($id) {
            $wo = WorkOrder::with('client')->find($id);
            if (! $wo || $wo->delivery_handoff_scanned_at === null) {
                return;
            }
            $this->sendIfNotAlreadySent($wo, 'delivered', function () use ($wo) {
                $client = $wo->client;
                if (! $client?->telegram_chat_id) {
                    return true;
                }

                if (! $client->shouldReceiveTelegramWorkOrderStage('delivered')) {
                    return true;
                }

                $message = "✅ <b>تم التسليم بنجاح</b>\n\n"
                    . "مرحباً <b>{$client->name}</b>\n"
                    . "تم تسليم طلبك رقم <b>{$wo->invoice_number}</b> إليكم.\n\n"
                    . "نشكركم على ثقتكم بـ<b>دره</b>، ونسعد بخدمتكم دوماً. 🙏💖";

                return $this->telegram->sendMessage($client->telegram_chat_id, $message);
            });
        });
    }

    /**
     * Mark stage only when there is nothing to send (no linked chat) or Telegram accepted the message.
     */
    private function sendIfNotAlreadySent(WorkOrder $workOrder, string $stage, callable $send): void
    {
        $notified = $workOrder->telegram_notified_stages ?? [];

        if (in_array($stage, $notified, true)) {
            return;
        }

        try {
            $shouldMark = (bool) $send();
        } catch (\Throwable $e) {
            Log::error('WorkOrderTelegramNotifier::sendIfNotAlreadySent', [
                'work_order_id' => $workOrder->id,
                'stage'         => $stage,
                'message'       => $e->getMessage(),
            ]);

            return;
        }

        if (! $shouldMark) {
            return;
        }

        $notified[] = $stage;
        $workOrder->update(['telegram_notified_stages' => $notified]);
    }
}
