<?php

namespace App\Mail;

use App\Models\WorkOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class WorkOrderReadyMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public WorkOrder $workOrder) {}

    public function build(): static
    {
        $this->workOrder->loadMissing(['client', 'workOrderItems']);

        return $this
            ->subject('طلبك جاهز للاستلام')
            ->view('emails.work-order-ready');
    }
}
