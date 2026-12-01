<?php

namespace App\Mail;

use App\Models\WorkOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;

class WorkOrderSubmittedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public WorkOrder $workOrder) {}

    public function build(): static
    {
        $this->workOrder->loadMissing(['client']);

        $relativePath = $this->workOrder->pdf_file_path;
        $hasPdfAttachment = is_string($relativePath) && $relativePath !== ''
            && Storage::disk('local')->exists($relativePath);

        $invoiceLabel = $this->workOrder->invoice_number;

        $mail = $this
            ->subject('فاتورة '.$invoiceLabel.' — دره')
            ->view('emails.work-order-submitted', [
                'workOrder' => $this->workOrder,
                'hasPdfAttachment' => $hasPdfAttachment,
            ]);

        if ($hasPdfAttachment && is_string($relativePath)) {
            $attachmentName = preg_replace('/[^A-Za-z0-9._-]+/', '_', $invoiceLabel).'.pdf';
            if ($attachmentName === '.pdf') {
                $attachmentName = 'invoice_'.$this->workOrder->id.'.pdf';
            }

            $mail->attachFromStorageDisk(
                'local',
                $relativePath,
                $attachmentName,
                ['mime' => 'application/pdf']
            );
        }

        return $mail;
    }
}
