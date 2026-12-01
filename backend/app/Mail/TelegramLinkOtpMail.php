<?php

namespace App\Mail;

use App\Models\Client;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class TelegramLinkOtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Client $client, public string $otpCode) {}

    public function build(): static
    {
        return $this
            ->subject('رمز التحقق لربط Telegram')
            ->view('emails.telegram-link-otp');
    }
}
