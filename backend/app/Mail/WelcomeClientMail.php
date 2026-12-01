<?php

namespace App\Mail;

use App\Models\Client;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class WelcomeClientMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Client $client) {}

    public function build(): static
    {
        return $this
            ->subject('أهلاً وسهلاً بك في دره')
            ->view('emails.welcome-client');
    }
}
