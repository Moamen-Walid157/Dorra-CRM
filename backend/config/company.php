<?php

return [
    'name' => 'dorra',
    'phone' => '+20123456789',
    'email' => 'info@dorraprint.com',
    'address' => '76 Ahmed El-Zayat ST, Dokki, Cairo',
    'color' => '#3C2A7E',
    /** Background behind the logo strip in transactional emails (keep light so external SVG logos read clearly). */
    'logo_bar_bg' => env('COMPANY_LOGO_BAR_BG', '#F8F6FC'),
    'url' => env('APP_URL', 'http://localhost'),
    /** Relative to `public/` (e.g. images/dorra-logo.svg). Used by email layout `<img>` when file exists. */
    'logo' => env('COMPANY_LOGO_PATH', 'images/dorra-logo.svg'),
    /** Absolute logo URL for emails; overrides local `logo` file when valid. Override via COMPANY_LOGO_URL in .env. */
    'logo_url' => env('COMPANY_LOGO_URL', 'https://dorraprint.com/main-logo.svg'),
];
