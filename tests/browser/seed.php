<?php

use App\Models\ConsultationAvailabilityWindow;
use App\Models\ConsultationBooking;
use App\Models\ConsultationGoogleCredential;
use App\Models\ConsultationTier;
use App\Models\ContactSubmission;
use App\Models\ShortLink;
use App\Models\User;
use App\Services\Sponsorship\SponsorCreditService;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Str;

// This fixture is CLI-only and may only change the browser runner's temporary DB.
if (PHP_SAPI !== 'cli' || getenv('BROWSER_TEST_RUN') !== '1') {
    exit(1);
}

require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$database = realpath(config('database.connections.sqlite.database'));
$temporaryRoot = realpath(sys_get_temp_dir());
if (config('database.default') !== 'sqlite' || ! $database || ! $temporaryRoot
    || ! str_starts_with($database, $temporaryRoot.DIRECTORY_SEPARATOR.'harundev-browser-')) {
    throw new RuntimeException('Browser fixtures require the isolated runner database.');
}

ConsultationGoogleCredential::query()->delete();
$user = User::firstOrNew(['email' => 'browser-admin@example.test']);
$user->forceFill([
    'name' => 'Browser test admin',
    'password' => Str::random(64),
    'role' => 'admin',
    'email_verified_at' => now(),
])->save();

// Signed-in consultation tests: a user holding one Pro and one Max call credit.
$client = User::firstOrNew(['email' => 'browser-client@example.test']);
$client->forceFill([
    'name' => 'Browser test client',
    'password' => Str::random(64),
    'provider_name' => 'github',
    'provider_id' => '9000001',
    'email_verified_at' => now(),
])->save();
foreach (['pro', 'max'] as $slug) {
    app(SponsorCreditService::class)->recordSponsorship([
        'github_sponsor_id' => '9000001', 'github_login' => 'browser-client',
        'github_sponsorship_node_id' => 'browser-'.$slug, 'tier_slug' => $slug,
        'started_at' => now()->toIso8601String(),
    ]);
}

ConsultationAvailabilityWindow::query()->delete();
ConsultationAvailabilityWindow::create([
    'weekday' => 1, 'start_time' => '10:00:00', 'end_time' => '16:00:00', 'is_active' => true,
]);

$tier = ConsultationTier::where('slug', 'pro')->firstOrFail();
ConsultationBooking::create([
    'consultation_tier_id' => $tier->id,
    'client_name' => 'Browser validation client',
    'client_email' => 'browser-client@example.test',
    'starts_at' => now()->addDays(7),
    'ends_at' => now()->addDays(7)->addMinutes(30),
    'status' => 'pending_approval',
    'list_price_cents' => 24900,
    'amount_due_cents' => 14900,
    'access_token_hash' => hash('sha256', random_bytes(32)),
]);

for ($i = 1; $i <= 26; $i++) {
    ConsultationBooking::create([
        'consultation_tier_id' => $tier->id,
        'client_name' => 'Browser pagination client '.$i,
        'client_email' => 'browser-page-'.$i.'@example.test',
        'company_name' => 'Browser Pagination Co',
        'starts_at' => now()->subDays($i),
        'ends_at' => now()->subDays($i)->addMinutes(30),
        'status' => 'confirmed',
        'list_price_cents' => 24900,
        'amount_due_cents' => 14900,
        'access_token_hash' => hash('sha256', random_bytes(32)),
    ]);
}
ConsultationBooking::create([
    'consultation_tier_id' => $tier->id,
    'client_name' => 'Browser cancellation',
    'client_email' => 'browser-cancellation@example.test',
    'starts_at' => now()->addDays(14),
    'ends_at' => now()->addDays(14)->addMinutes(30),
    'status' => 'cancel_requested',
    'list_price_cents' => 24900,
    'amount_due_cents' => 14900,
    'access_token_hash' => hash('sha256', random_bytes(32)),
]);

// Admin contacts list: three unread messages for the bulk-action test.
ContactSubmission::query()->delete();
foreach (['Ada', 'Grace', 'Linus'] as $name) {
    ContactSubmission::create([
        'name' => $name, 'email' => strtolower($name).'@example.test', 'subject' => "Question from {$name}",
        'message' => 'Browser fixture message.', 'status' => 'sent',
    ]);
}

// Admin short links list: three links for the bulk-action test.
ShortLink::query()->where('code', 'like', 'bulk-%')->delete();
foreach (['alpha', 'beta', 'gamma'] as $code) {
    ShortLink::create(['code' => "bulk-{$code}", 'destination_url' => "https://example.com/bulk-{$code}", 'title' => "Bulk {$code}"]);
}
