<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TelegramService
{
    private string $token;

    private string $baseUrl;

    public function __construct()
    {
        $this->token   = (string) (config('services.telegram.bot_token') ?? '');
        $this->baseUrl = $this->token !== ''
            ? "https://api.telegram.org/bot{$this->token}"
            : '';
    }

    /**
     * Send a text message to a specific chat_id.
     */
    public function sendMessage(string $chatId, string $text): bool
    {
        if ($this->token === '') {
            Log::warning('Telegram bot token not configured');

            return false;
        }

        try {
            $response = Http::timeout(10)
                ->asJson()
                ->post("{$this->baseUrl}/sendMessage", [
                    'chat_id'    => $chatId,
                    'text'       => $text,
                    'parse_mode' => 'HTML',
                ]);

            if (! $response->successful()) {
                Log::warning('Telegram sendMessage failed', [
                    'chat_id' => $chatId,
                    'status'  => $response->status(),
                    'body'    => $response->body(),
                ]);

                return false;
            }

            return true;

        } catch (\Throwable $e) {
            Log::error('TelegramService::sendMessage exception', [
                'chat_id' => $chatId,
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }

    /**
     * Reply keyboard markup (persistent menu buttons).
     *
     * @param  array<int, array<int, array{text: string}>>  $keyboard
     */
    public function sendMessageWithReplyKeyboard(string $chatId, string $text, array $keyboard): bool
    {
        if ($this->token === '') {
            Log::warning('Telegram bot token not configured');

            return false;
        }

        try {
            // Use JSON body: form-encoded reply_markup strings are often mangled and Telegram shows no keyboard.
            $response = Http::timeout(10)
                ->asJson()
                ->post("{$this->baseUrl}/sendMessage", [
                    'chat_id'      => $chatId,
                    'text'         => $text,
                    'parse_mode'   => 'HTML',
                    'reply_markup' => [
                        'keyboard'          => $keyboard,
                        'resize_keyboard'   => true,
                        'one_time_keyboard' => false,
                    ],
                ]);

            if (! $response->successful()) {
                Log::warning('Telegram sendMessageWithReplyKeyboard failed', [
                    'chat_id' => $chatId,
                    'status'  => $response->status(),
                    'body'    => $response->body(),
                ]);

                return false;
            }

            return true;

        } catch (\Throwable $e) {
            Log::error('TelegramService::sendMessageWithReplyKeyboard exception', [
                'chat_id' => $chatId,
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }

    /**
     * Send a message and hide the bot reply keyboard (e.g. after logout).
     */
    public function sendMessageAndRemoveKeyboard(string $chatId, string $text): bool
    {
        if ($this->token === '') {
            Log::warning('Telegram bot token not configured');

            return false;
        }

        try {
            $response = Http::timeout(10)
                ->asJson()
                ->post("{$this->baseUrl}/sendMessage", [
                    'chat_id'      => $chatId,
                    'text'         => $text,
                    'parse_mode'   => 'HTML',
                    'reply_markup' => [
                        'remove_keyboard' => true,
                    ],
                ]);

            if (! $response->successful()) {
                Log::warning('Telegram sendMessageAndRemoveKeyboard failed', [
                    'chat_id' => $chatId,
                    'status'  => $response->status(),
                    'body'    => $response->body(),
                ]);

                return false;
            }

            return true;

        } catch (\Throwable $e) {
            Log::error('TelegramService::sendMessageAndRemoveKeyboard exception', [
                'chat_id' => $chatId,
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }

    /**
     * Set the webhook URL for this bot.
     * Call once: php artisan telegram:set-webhook
     *
     * @return array<string, mixed>
     */
    public function setWebhook(string $url): array
    {
        if ($this->token === '') {
            return ['ok' => false, 'description' => 'Missing TELEGRAM_BOT_TOKEN'];
        }

        $response = Http::post("{$this->baseUrl}/setWebhook", [
            'url' => $url,
        ]);

        return $response->json() ?? [];
    }
}
