<?php

namespace App\Mail;

use App\Models\WorkOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class WorkOrderThankYouMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public WorkOrder $workOrder) {}

    public function build(): static
    {
        $this->workOrder->loadMissing(['client', 'workOrderItems']);

        $base = trim((string) config('services.work_order_thank_you.frontend_url', ''));
        $orderPublicUrl = '';
        if ($base !== '') {
            $base = rtrim($base, '/');
            $orderPublicUrl = $base.'/work-order/view/'.(int) $this->workOrder->id;
        }

        return $this
            ->subject('شكراً لثقتك بدره')
            ->view('emails.work-order-thankyou', [
                'orderPublicUrl' => $orderPublicUrl,
            ]);
    }
}
