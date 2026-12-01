<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

class SendTestMail extends Command
{
    protected $signature = 'mail:test {email : Recipient email address}';

    protected $description = 'Send a test email (uses current MAIL_* / config/mail.php; log driver writes to laravel.log only)';

    public function handle(): int
    {
        $email = (string) $this->argument('email');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Invalid email address.');

            return self::FAILURE;
        }

        $mailer = (string) config('mail.default');
        $this->line("Using mailer: <comment>{$mailer}</comment>");

        if ($mailer === 'log') {
            $this->warn('MAIL_MAILER=log — message will appear in storage/logs/laravel.log only, not in a real inbox.');
            $this->line('For Gmail/inbox delivery set MAIL_MAILER=smtp and real SMTP settings in .env');
        }

        if ($mailer === 'smtp' && ! (string) config('mail.mailers.smtp.password')) {
            $this->warn('MAIL_PASSWORD is empty. For Gmail, add a 16-character App Password (https://myaccount.google.com/apppasswords).');
        }

        $appName = config('app.name', 'Dorra CRM');
        $body = "Test message from {$appName}\nTime: ".now()->toIso8601String()."\nMailer: {$mailer}\n";

        try {
            Mail::raw($body, function ($message) use ($email, $appName) {
                $message->to($email)
                    ->subject($appName.' — test email');
            });
        } catch (\Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info('Mail dispatched successfully.');
        if ($mailer === 'log') {
            $this->line('Open backend/storage/logs/laravel.log to read the message.');
        }

        return self::SUCCESS;
    }
}
