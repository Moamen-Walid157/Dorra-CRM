<?php

namespace App\Mail;

use App\Models\WorkOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class WorkOrderStartedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public WorkOrder $workOrder) {}

    public function build(): static
    {
        $this->workOrder->loadMissing(['client', 'productionSteps', 'workOrderItems']);

        return $this
            ->subject('طلبك في الإنتاج الآن')
            ->view('emails.work-order-started');
    }
}
