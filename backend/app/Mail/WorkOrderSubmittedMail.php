<?php

namespace App\Mail;

use App\Models\WorkOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class WorkOrderSubmittedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public WorkOrder $workOrder) {}

    public function build(): static
    {
        $this->workOrder->loadMissing(['client']);

        return $this
            ->subject('فاتورة '.$this->workOrder->invoice_number.' — دره')
            ->view('emails.work-order-submitted', [
                'workOrder' => $this->workOrder,
            ]);
    }
}
