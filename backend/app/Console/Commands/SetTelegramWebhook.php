<?php

namespace App\Console\Commands;

use App\Services\TelegramService;
use Illuminate\Console\Command;

class SetTelegramWebhook extends Command
{
    protected $signature = 'telegram:set-webhook
                            {--url= : HTTPS base URL (overrides APP_URL), e.g. https://abcd.ngrok-free.app }';

    protected $description = 'Register the Telegram bot webhook URL (Telegram accepts HTTPS only)';

    public function handle(TelegramService $telegram): int
    {
        $base = (string) ($this->option('url') ?: config('app.url'));
        $base = rtrim(trim($base), '/');
        $webhookUrl = $base.'/api/telegram/webhook';

        $scheme = parse_url($webhookUrl, PHP_URL_SCHEME);
        $host = (string) parse_url($webhookUrl, PHP_URL_HOST);

        if ($scheme !== 'https') {
            $this->error('Telegram rejects non-HTTPS webhooks. Your URL starts with '.$scheme.'://');
            $this->line('');
            $this->comment('Production: set APP_URL in .env to your public HTTPS site, then run this command again.');
            $this->comment('Local: run ngrok (or Cloudflare Tunnel) on your Laravel port, then:');
            $this->line('  php artisan telegram:set-webhook --url=http://cabbage-preachy-eternal.ngrok-free.dev');

            return self::FAILURE;
        }

        if ($host === '' || $host === 'localhost' || str_ends_with($host, '.localhost')) {
            $this->warn('Host "'.$host.'" may be unreachable by Telegram\'s servers. Prefer a tunnel URL (--url=https://...).');
        }

        $this->info('Setting webhook to: '.$webhookUrl);

        $result = $telegram->setWebhook($webhookUrl);

        if ($result['ok'] ?? false) {
            $this->info('✅ Webhook set successfully!');

            return self::SUCCESS;
        }

        $this->error('❌ Failed: '.json_encode($result));

        return self::FAILURE;
    }
}
