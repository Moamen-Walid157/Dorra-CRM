<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'mailgun' => [
        'domain' => env('MAILGUN_DOMAIN'),
        'secret' => env('MAILGUN_SECRET'),
        'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net'),
        'scheme' => 'https',
    ],

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'telegram' => [
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
    ],

    /*
    | Thank-you email after delivery is confirmed (DH / PD مخزن التسليم scans). Requires a valid client email.
    | FRONTEND_PUBLIC_URL is the Next.js base URL used for the optional «عرض ملخص الطلب» link (see ngrok in local dev).
    */
    'work_order_thank_you' => [
        'enabled' => env('WORK_ORDER_THANK_YOU_EMAIL_ENABLED', true),
        'frontend_url' => env('FRONTEND_PUBLIC_URL', ''),
    ],

];
