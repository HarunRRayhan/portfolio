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

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'github' => [
        'client_id' => env('GITHUB_CLIENT_ID'),
        'client_secret' => env('GITHUB_CLIENT_SECRET'),
        'redirect' => env('GITHUB_REDIRECT_URI'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    // Purge-only token (Zone > Cache Purge). Optional: see App\Support\EdgeCache.
    'cloudflare' => [
        'zone_id' => env('CLOUDFLARE_ZONE_ID'),
        'purge_token' => env('CLOUDFLARE_PURGE_TOKEN'),
    ],

    'turnstile' => [
        'site_key' => env('TURNSTILE_SITE_KEY'),
        'secret_key' => env('TURNSTILE_SECRET_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'ga4' => [
        'measurement_id' => env('GA4_MEASUREMENT_ID'),
    ],

    'devto' => [
        'api_key' => env('DEVTO_API_KEY'),
    ],

    'hashnode' => [
        'token' => env('HASHNODE_TOKEN'),
        'publication_id' => env('HASHNODE_PUBLICATION_ID'),
    ],

    'bluesky' => [
        'handle' => env('BLUESKY_HANDLE'),
        'password' => env('BLUESKY_APP_PASSWORD'),
    ],

    'mastodon' => [
        'instance' => env('MASTODON_INSTANCE'),
        'token' => env('MASTODON_ACCESS_TOKEN'),
    ],

    'assets' => [
        // Media CDN only. Keep ASSET_URL empty on Railway so /build JS/CSS stay same-origin
        // (GHA and Railway Vite hashes diverge). Prefer CDN_ASSET_URL.
        'base_url' => env('CDN_ASSET_URL')
            ?: env('VITE_ASSET_BASE_URL')
            ?: env('ASSET_URL')
            ?: (env('APP_ENV') === 'production' ? 'https://cdn.harun.dev' : ''),
    ],

];
