<?php

use App\Http\Controllers\Admin\ApiKeyController;
use App\Http\Controllers\Admin\BioLinkController;
use App\Http\Controllers\Admin\Consultation\AvailabilityController as ConsultationAvailabilityController;
use App\Http\Controllers\Admin\Consultation\BookingController as ConsultationBookingController;
use App\Http\Controllers\Admin\Consultation\CouponController as ConsultationCouponController;
use App\Http\Controllers\Admin\Consultation\GoogleOAuthController as ConsultationGoogleOAuthController;
use App\Http\Controllers\Admin\ContactSubmissionController as AdminContactSubmissionController;
use App\Http\Controllers\Admin\MediaItemController;
use App\Http\Controllers\Admin\MediumCrosspostController;
use App\Http\Controllers\Admin\NewsletterController as AdminNewsletterController;
use App\Http\Controllers\Admin\RoadmapAccessController as AdminRoadmapAccessController;
use App\Http\Controllers\Admin\ScheduleBlogPostController;
use App\Http\Controllers\Admin\SearchController as AdminSearchController;
use App\Http\Controllers\Admin\ShortLinkController;
use App\Http\Controllers\Admin\SponsorshipController as AdminSponsorshipController;
use App\Http\Controllers\Auth\AgreementController;
use App\Http\Controllers\BlogCommentController;
use App\Http\Controllers\Consultation\BookController;
use App\Http\Controllers\Consultation\BookingAccessController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\NewsletterController;
use App\Http\Controllers\OperationalHealthController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicProfileController;
use App\Http\Controllers\RoadmapCommentController;
use App\Http\Controllers\RoadmapController;
use App\Http\Controllers\Sponsorship\GithubSponsorsWebhookController;
use App\Http\Controllers\Sponsorship\PaymentRequestController;
use App\Http\Controllers\Sponsorship\ScanRequestController;
use App\Http\Middleware\CacheablePublicPage;
use App\Models\BioLink;
use App\Models\BioLinkClick;
use App\Models\BlogCommentThread;
use App\Models\BlogCrosspost;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Models\ShortLinkClick;
use App\Services\CountryResolver;
use App\Support\AiCrawlerPolicy;
use App\Support\BlogRepository;
use App\Support\CaseStudyRepository;
use App\Support\ContentLinks;
use App\Support\LegacyBlogRedirect;
use App\Support\LlmSiteIndex;
use App\Support\MediaEmbeds;
use App\Support\PublicSitemap;
use App\Support\SeoCatalog;
use App\Support\SeoMeta;
use App\Support\SiteCatalog;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::domain('blog.harun.dev')->any('{path?}', function (Request $request, ?string $path = null) {
    return redirect()->away(LegacyBlogRedirect::absoluteUrl($path, $request->getQueryString()), 301);
})->where('path', '.*');

Route::get('/', function () {
    return Inertia::render('Homepage');
})->name('home');

// The admin dashboard view is served at /admin/dashboard; /admin itself just
// redirects there. The payload-building logic lives in this closure.
$renderDashboard = function () {
    $blog = new BlogRepository;
    $posts = $blog->posts();
    $publishedPosts = array_values(array_filter($posts, fn (array $post) => $blog->isPublic($post)));
    $unpublishedPosts = array_values(array_filter($posts, fn (array $post) => ! $blog->isPublic($post)));
    $scheduledPosts = array_values(array_filter($unpublishedPosts, fn (array $post) => $blog->isScheduled($post)));
    $draftPosts = array_values(array_filter($unpublishedPosts, fn (array $post) => ! $blog->isScheduled($post)));

    $postsByMonth = [];
    foreach ($publishedPosts as $post) {
        $month = Carbon::parse($post['publishedAt'])->format('Y-m');
        $postsByMonth[$month] = ($postsByMonth[$month] ?? 0) + 1;
    }

    $postsTrend = [];
    for ($i = 5; $i >= 0; $i--) {
        $month = Carbon::now()->subMonths($i);
        $postsTrend[] = [
            'label' => $month->format('M'),
            'count' => $postsByMonth[$month->format('Y-m')] ?? 0,
        ];
    }

    return Inertia::render('Dashboard', [
        'stats' => [
            'totalPosts' => count($posts),
            'publishedPosts' => count($publishedPosts),
            'scheduledPosts' => count($scheduledPosts),
            'draftPosts' => count($draftPosts),
            'previewReadyDrafts' => count(array_filter($unpublishedPosts, fn (array $post) => ! empty($blog->previewUrl((string) $post['slug'])))),
        ],
        'panelStatus' => 'Ready',
        'panelStatusDetail' => 'Protected by auth + verified and wired to the live blog content source.',
        'recentPosts' => array_slice($blog->indexPosts(), 0, 5),
        'scheduledPostsList' => array_map(function (array $post) use ($blog): array {
            $summary = $blog->summarizePost($post, 0, false);

            return [
                'title' => $summary['title'],
                'slug' => $summary['slug'],
                'brief' => $summary['brief'],
                'readTimeLabel' => $summary['readTimeLabel'],
                'scheduledForHuman' => $summary['scheduledForHuman'],
                'draftPreviewUrl' => $summary['draftPreviewUrl'],
            ];
        }, $scheduledPosts),
        'draftPostsList' => array_map(function (array $post) use ($blog): array {
            $summary = $blog->summarizePost($post, 0, false);

            return [
                'title' => $summary['title'],
                'slug' => $summary['slug'],
                'brief' => $summary['brief'],
                'publishedAtHuman' => $summary['publishedAtHuman'],
                'readTimeLabel' => $summary['readTimeLabel'],
                'draftPreviewUrl' => $summary['draftPreviewUrl'],
            ];
        }, $draftPosts),
        'postsTrend' => $postsTrend,
        'scheduleTimezone' => BlogRepository::SCHEDULE_TIMEZONE,
    ]);
};

Route::get('/admin/dashboard', $renderDashboard)
    ->middleware(['auth', 'verified', 'role:admin'])
    ->name('dashboard');

Route::get('/admin', fn () => redirect()->route('dashboard'))
    ->middleware(['auth', 'verified', 'role:admin'])
    ->name('admin');

// Legacy bookmark support: the dashboard used to live at /dashboard.
Route::redirect('/dashboard', '/admin/dashboard');

Route::get('/admin/analytics', function () {
    $since = now()->subDays(29)->startOfDay();
    $blog = new BlogRepository;
    $publishedSlugs = collect($blog->posts())
        ->filter(fn (array $post) => $blog->isPublic($post))
        ->pluck('slug');

    return Inertia::render('Admin/Analytics', [
        'bioClicks' => BioLinkClick::query()->where('created_at', '>=', $since)->count(),
        'shortClicks' => ShortLinkClick::query()->where('created_at', '>=', $since)->count(),
        'bioLinks' => BioLink::query()->count(),
        'shortLinks' => ShortLink::query()->count(),
        'blogViews' => (int) DB::table('blog_post_views')->whereIn('slug', $publishedSlugs)->sum('count'),
    ]);
})->middleware(['auth', 'verified', 'role:admin'])->name('admin.analytics');

Route::get('/admin/posts', function () {
    $blog = new BlogRepository;
    $posts = collect($blog->posts());
    $views = DB::table('blog_post_views')->whereIn('slug', $posts->pluck('slug'))->pluck('count', 'slug');
    $published = $posts->filter(fn (array $post) => $blog->isPublic($post));
    $scheduled = $posts->filter(fn (array $post) => $blog->isScheduled($post));

    return Inertia::render('Admin/Posts/Index', [
        'stats' => [
            'totalPosts' => $posts->count(),
            'publishedPosts' => $published->count(),
            'scheduledPosts' => $scheduled->count(),
            'draftPosts' => $posts->count() - $published->count() - $scheduled->count(),
            'totalViews' => (int) $published->sum(fn (array $post) => (int) ($views[$post['slug']] ?? 0)),
        ],
        'posts' => $posts->map(fn (array $post) => $blog->withCalendar($blog->summarizePost(
            $post,
            (int) ($views[$post['slug']] ?? 0),
            false,
        )))->all(),
        'scheduleTimezone' => BlogRepository::SCHEDULE_TIMEZONE,
        'today' => now()->timezone(BlogRepository::SCHEDULE_TIMEZONE)->toDateString(),
    ]);
})->middleware(['auth', 'verified', 'role:admin'])->name('admin.posts.index');

Route::post('/admin/posts/{slug}/schedule', [ScheduleBlogPostController::class, 'store'])
    ->middleware(['auth', 'verified', 'role:admin'])
    ->name('admin.posts.schedule');

Route::post('/admin/posts/{slug}/medium', [MediumCrosspostController::class, 'store'])
    ->middleware(['auth', 'verified', 'role:admin'])
    ->name('admin.posts.medium');

Route::get('/admin/posts/analytics', function () {
    $blog = new BlogRepository;
    $posts = collect($blog->posts())->filter(fn (array $post) => $blog->isPublic($post));
    $views = DB::table('blog_post_views')->whereIn('slug', $posts->pluck('slug'))->pluck('count', 'slug');
    $rows = $posts->map(fn (array $post) => [
        'title' => (string) $post['title'],
        'slug' => (string) $post['slug'],
        'url' => $blog->relativeUrl((string) $post['slug']),
        'views' => (int) ($views[$post['slug']] ?? 0),
    ])->sortByDesc('views')->values();

    return Inertia::render('Admin/Posts/Analytics', [
        'totalViews' => (int) $rows->sum('views'),
        'postsWithViews' => $rows->where('views', '>', 0)->count(),
        'publishedPosts' => $rows->count(),
        'posts' => $rows->all(),
    ]);
})->middleware(['auth', 'verified', 'role:admin'])->name('admin.posts.analytics');

// Content results for the admin command palette
Route::get('/admin/search', AdminSearchController::class)
    ->middleware(['auth', 'verified', 'role:admin', 'throttle:120,1'])
    ->name('admin.search');

// Admin CRUD for link-in-bio entries
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/bio')
    ->name('admin.bio.')
    ->group(function () {
        Route::get('/', [BioLinkController::class, 'index'])->name('index');
        Route::get('/analytics', [BioLinkController::class, 'analytics'])->name('analytics');
        Route::get('/create', [BioLinkController::class, 'create'])->name('create');
        Route::post('/', [BioLinkController::class, 'store'])->name('store');
        Route::post('/reorder', [BioLinkController::class, 'reorder'])->name('reorder');
        Route::post('/bulk', [BioLinkController::class, 'bulk'])->middleware('throttle:30,1')->name('bulk');
        Route::get('/{bioLink}/edit', [BioLinkController::class, 'edit'])->name('edit');
        Route::put('/{bioLink}', [BioLinkController::class, 'update'])->name('update');
        Route::patch('/{bioLink}/toggle', [BioLinkController::class, 'toggle'])->name('toggle');
        Route::delete('/{bioLink}', [BioLinkController::class, 'destroy'])->name('destroy');
    });

// Admin CRUD for slides/videos media items
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/media')
    ->name('admin.media.')
    ->group(function () {
        Route::get('/', [MediaItemController::class, 'index'])->name('index');
        Route::get('/create', [MediaItemController::class, 'create'])->name('create');
        Route::post('/', [MediaItemController::class, 'store'])->name('store');
        Route::post('/reorder', [MediaItemController::class, 'reorder'])->name('reorder');
        Route::post('/bulk', [MediaItemController::class, 'bulk'])->middleware('throttle:30,1')->name('bulk');
        Route::get('/{mediaItem}/edit', [MediaItemController::class, 'edit'])->name('edit');
        Route::put('/{mediaItem}', [MediaItemController::class, 'update'])->name('update');
        Route::patch('/{mediaItem}/toggle', [MediaItemController::class, 'toggle'])->name('toggle');
        Route::delete('/{mediaItem}', [MediaItemController::class, 'destroy'])->name('destroy');
    });

// Admin CRUD for the URL shortener
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/short')
    ->name('admin.short.')
    ->group(function () {
        Route::get('/', [ShortLinkController::class, 'index'])->name('index');
        Route::get('/analytics', [ShortLinkController::class, 'analytics'])->name('analytics');
        Route::get('/create', [ShortLinkController::class, 'create'])->name('create');
        Route::post('/', [ShortLinkController::class, 'store'])->name('store');
        Route::post('/bulk', [ShortLinkController::class, 'bulk'])->middleware('throttle:30,1')->name('bulk');
        Route::get('/{shortLink}/edit', [ShortLinkController::class, 'edit'])->name('edit');
        Route::put('/{shortLink}', [ShortLinkController::class, 'update'])->name('update');
        Route::patch('/{shortLink}/toggle', [ShortLinkController::class, 'toggle'])->name('toggle');
        Route::delete('/{shortLink}', [ShortLinkController::class, 'destroy'])->name('destroy');
    });

// Admin management of Sanctum API keys used by the public /api/v1 endpoints
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/api-keys')
    ->name('admin.api-keys.')
    ->group(function () {
        Route::get('/', [ApiKeyController::class, 'index'])->name('index');
        Route::post('/', [ApiKeyController::class, 'store'])->name('store');
        Route::delete('/{id}', [ApiKeyController::class, 'destroy'])->name('destroy');
    });

// Admin newsletter: subscribers, campaign history, template preview and sending
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/newsletter')
    ->name('admin.newsletter.')
    ->group(function () {
        Route::get('/', [AdminNewsletterController::class, 'index'])->name('index');
        Route::get('/campaigns', [AdminNewsletterController::class, 'campaigns'])->name('campaigns');
        Route::get('/campaigns/{campaign}/preview', [AdminNewsletterController::class, 'campaignPreview'])
            ->where('campaign', '[0-9]+')
            ->name('campaigns.preview');
        Route::post('/campaigns/send', [AdminNewsletterController::class, 'sendNow'])
            ->middleware('throttle:5,1')
            ->name('send');
        Route::get('/templates', [AdminNewsletterController::class, 'templates'])->name('templates');
        Route::get('/templates/preview', [AdminNewsletterController::class, 'preview'])->name('preview');
        Route::post('/templates/test', [AdminNewsletterController::class, 'sendTest'])
            ->middleware('throttle:5,1')
            ->name('test');
        Route::patch('/{subscriber}/status', [AdminNewsletterController::class, 'toggleStatus'])
            ->where('subscriber', '[0-9]{1,18}')
            ->name('status');
        // POST, not GET: reveal() writes an audit-log entry and consumes
        // throttle budget, so it needs CSRF protection -- a GET here could
        // be triggered by an admin's browser just following a link.
        Route::post('/{subscriber}/reveal', [AdminNewsletterController::class, 'reveal'])
            ->where('subscriber', '[0-9]{1,18}')
            ->middleware('throttle:30,1')
            ->name('reveal');
    });

// Admin inbox for contact form messages
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/contacts')
    ->name('admin.contacts.')
    ->group(function () {
        Route::get('/', [AdminContactSubmissionController::class, 'index'])->name('index');
        Route::post('/bulk', [AdminContactSubmissionController::class, 'bulk'])->middleware('throttle:30,1')->name('bulk');
        Route::patch('/{submission}', [AdminContactSubmissionController::class, 'update'])->where('submission', '[0-9]{1,18}')->name('update');
        Route::delete('/{submission}', [AdminContactSubmissionController::class, 'destroy'])->where('submission', '[0-9]{1,18}')->name('destroy');
    });

// GitHub Sponsors: list, manual grants, revoke
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/sponsorships')
    ->name('admin.sponsorships.')
    ->group(function () {
        Route::get('/', [AdminSponsorshipController::class, 'index'])->name('index');
        Route::post('/', [AdminSponsorshipController::class, 'store'])->name('store');
        Route::post('/{sponsorship}/revoke', [AdminSponsorshipController::class, 'revoke'])->where('sponsorship', '[0-9]{1,18}')->name('revoke');
    });

Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/roadmap-access')
    ->name('admin.roadmap-access.')
    ->group(function () {
        Route::get('/', [AdminRoadmapAccessController::class, 'index'])->name('index');
        Route::post('/', [AdminRoadmapAccessController::class, 'store'])->name('store');
        Route::post('/requests/{paymentRequest}/approve', [AdminRoadmapAccessController::class, 'approve'])->where('paymentRequest', '[0-9a-z]{26}')->name('approve');
        Route::post('/requests/{paymentRequest}/decline', [AdminRoadmapAccessController::class, 'decline'])->where('paymentRequest', '[0-9a-z]{26}')->name('decline');
        Route::post('/{grant}/revoke', [AdminRoadmapAccessController::class, 'revoke'])->where('grant', '[0-9]{1,18}')->name('revoke');
    });

// Paid consultation admin
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin/consultations')
    ->name('admin.consultations.')
    ->group(function () {
        Route::get('/bookings', [ConsultationBookingController::class, 'index'])->name('bookings.index');
        Route::get('/bookings/{booking}', [ConsultationBookingController::class, 'show'])->name('bookings.show');
        Route::post('/bookings/{booking}/approve', [ConsultationBookingController::class, 'approve'])->name('bookings.approve');
        Route::post('/bookings/{booking}/decline', [ConsultationBookingController::class, 'decline'])->name('bookings.decline');
        Route::post('/bookings/{booking}/propose-reschedule', [ConsultationBookingController::class, 'proposeReschedule'])->name('bookings.propose-reschedule');
        Route::post('/bookings/{booking}/approve-cancel', [ConsultationBookingController::class, 'approveCancel'])->name('bookings.approve-cancel');
        Route::post('/bookings/{booking}/deny-cancel', [ConsultationBookingController::class, 'denyCancel'])->name('bookings.deny-cancel');
        Route::post('/bookings/{booking}/deny-reschedule', [ConsultationBookingController::class, 'denyReschedule'])->name('bookings.deny-reschedule');

        Route::get('/availability', [ConsultationAvailabilityController::class, 'edit'])->name('availability.edit');
        Route::put('/availability', [ConsultationAvailabilityController::class, 'update'])->name('availability.update');

        Route::get('/coupons', [ConsultationCouponController::class, 'index'])->name('coupons.index');
        Route::post('/coupons', [ConsultationCouponController::class, 'store'])->name('coupons.store');
        Route::put('/coupons/{coupon}', [ConsultationCouponController::class, 'update'])->name('coupons.update');
        Route::delete('/coupons/{coupon}', [ConsultationCouponController::class, 'destroy'])->name('coupons.destroy');

        Route::get('/google/redirect', [ConsultationGoogleOAuthController::class, 'redirect'])->name('google.redirect');
        Route::get('/google/callback', [ConsultationGoogleOAuthController::class, 'callback'])->name('google.callback');
        Route::post('/google/disconnect', [ConsultationGoogleOAuthController::class, 'disconnect'])->name('google.disconnect');
    });

// Shared by the click-recording routes below: a raw 'src' value (query or
// body) is untrusted visitor input, so we normalize defensively rather than
// reject it — bad input just means no source tag, never a dropped click.
$normalizeClickSource = fn ($value): ?string => is_string($value) && $value !== '' ? mb_substr($value, 0, 60) : null;

// Public short-link redirect + click tracking (no auth needed). 302 so
// browsers/CDNs never cache the redirect and skip recording a hit.
Route::get('/s/{code}', function (string $code, Request $request, CountryResolver $countries) use ($normalizeClickSource) {
    $link = ShortLink::query()->active()->where('code', $code)->first();

    abort_unless($link, 404);

    $country = $countries->resolve($request);

    ShortLinkClick::create([
        'short_link_id' => $link->id,
        'ip_address' => $request->ip(),
        'country' => $country,
        'user_agent' => $request->userAgent(),
        'referer' => $request->header('referer'),
        'source' => $normalizeClickSource($request->query('src')),
    ]);

    return redirect()->away($link->resolveDestination($country), 302);
})->name('short.redirect');

// Public link-in-bio landing page (DB-driven, no auth)
Route::get('/bio', function (Request $request, CountryResolver $countries) {
    $country = $countries->resolve($request);

    $links = BioLink::query()
        ->active()
        ->visibleForLocale('en')
        ->orderBy('priority')
        ->orderBy('id')
        ->get(['id', 'label', 'description', 'url', 'short_link_id', 'icon', 'thumbnail_path', 'featured', 'tab', 'tab_slug', 'include_countries', 'exclude_countries', 'expires_at'])
        ->load('shortLink:id,code')
        // A country rule makes the page differ per visitor, and an expiry date has to take effect
        // on time, so either one keeps the page out of the edge cache.
        ->tap(fn ($all) => $request->attributes->set(CacheablePublicPage::VARIES, $all->contains(
            fn (BioLink $link) => filled($link->include_countries) || filled($link->exclude_countries) || $link->expires_at !== null
        )))
        ->filter(fn (BioLink $link) => $link->isVisibleInCountry($country))
        ->values()
        ->map(fn (BioLink $link) => [
            'id' => $link->id,
            'label' => $link->label,
            'description' => $link->description,
            'url' => $link->url,
            'share_url' => $link->shortLink?->short_url ?? $link->url,
            'icon' => $link->icon,
            'thumbnail_url' => $link->thumbnail_url,
            'featured' => (bool) $link->featured,
            'tab' => $link->tab ?? 'default',
            'tab_slug' => $link->tab_slug ?? Str::slug($link->tab ?? 'default'),
        ])
        ->all();

    $slugs = collect($links)->pluck('tab_slug')->unique();
    $share = ShortLink::shareUrls([url('/bio') => 'Bio page']
        + $slugs->mapWithKeys(fn (string $slug) => [url('/bio').'?tab='.$slug => "Bio: {$slug}"])->all());
    $pageShareUrl = $share[url('/bio')];
    $tabShareUrls = $slugs->mapWithKeys(fn (string $slug) => [$slug => $share[url('/bio').'?tab='.$slug]]);

    return Inertia::render('Bio', [
        'links' => $links,
        'page_share_url' => $pageShareUrl,
        'tab_share_urls' => $tabShareUrls,
        'locale' => 'en',
    ]);
});

// Bangla-language twin of /bio. Same component and same data, minus the
// Products tab and with the Bangla-audience social handles in place of the
// English ones (LinkedIn/GitHub/website/email are shared, so they stay).
Route::get('/hrr', function (Request $request, CountryResolver $countries) {
    app()->setLocale('bn');

    $country = $countries->resolve($request);

    $links = BioLink::query()
        ->active()
        ->visibleForLocale('bn')
        // Products is English-only. Null-safe because Postgres drops rows
        // where the comparison is NULL, which would silently hide any link
        // saved before tab_slug was backfilled.
        ->where(fn ($q) => $q->whereNull('tab_slug')->orWhere('tab_slug', '!=', 'products'))
        ->orderBy('priority')
        ->orderBy('id')
        ->get(['id', 'label', 'description', 'url', 'short_link_id', 'icon', 'thumbnail_path', 'featured', 'tab', 'tab_slug', 'include_countries', 'exclude_countries', 'expires_at'])
        ->load('shortLink:id,code')
        // A country rule makes the page differ per visitor, and an expiry date has to take effect
        // on time, so either one keeps the page out of the edge cache.
        ->tap(fn ($all) => $request->attributes->set(CacheablePublicPage::VARIES, $all->contains(
            fn (BioLink $link) => filled($link->include_countries) || filled($link->exclude_countries) || $link->expires_at !== null
        )))
        ->filter(fn (BioLink $link) => $link->isVisibleInCountry($country))
        ->values()
        ->map(fn (BioLink $link) => [
            'id' => $link->id,
            'label' => $link->label,
            'description' => $link->description,
            'url' => $link->url,
            'share_url' => $link->shortLink?->short_url ?? $link->url,
            'icon' => $link->icon,
            'thumbnail_url' => $link->thumbnail_url,
            'featured' => (bool) $link->featured,
            'tab' => $link->tab ?? 'default',
            'tab_slug' => $link->tab_slug ?? Str::slug($link->tab ?? 'default'),
        ])
        ->all();

    $slugs = collect($links)->pluck('tab_slug')->unique();
    $share = ShortLink::shareUrls([url('/hrr') => 'Bio (Bangla) page']
        + $slugs->mapWithKeys(fn (string $slug) => [url('/hrr').'?tab='.$slug => "Bio (Bangla): {$slug}"])->all());
    $pageShareUrl = $share[url('/hrr')];
    $tabShareUrls = $slugs->mapWithKeys(fn (string $slug) => [$slug => $share[url('/hrr').'?tab='.$slug]]);

    return Inertia::render('Bio', [
        'links' => $links,
        'page_share_url' => $pageShareUrl,
        'tab_share_urls' => $tabShareUrls,
        'locale' => 'bn',
    ]);
});

// Click tracking for bio links (no auth needed)
Route::post('/bio/click', function (Request $request, CountryResolver $countries) use ($normalizeClickSource) {
    $data = $request->validate([
        'id' => ['required', 'integer', 'exists:bio_links,id'],
    ]);

    BioLinkClick::create([
        'bio_link_id' => $data['id'],
        'ip_address' => $request->ip(),
        'country' => $countries->resolve($request),
        'user_agent' => $request->userAgent(),
        'referer' => $request->header('referer'),
        'source' => $normalizeClickSource($request->input('src')),
    ]);

    return response()->noContent();
})->middleware('throttle:30,1')->name('bio.click');

Route::get('/about', function () {
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    return Inertia::render('About', [
        'canonicalUrl' => $siteUrl.'/about',
    ]);
})->name('about');

Route::redirect('/sponsor', '/sponsor-me', 301)->name('sponsor.legacy');

// Short links for sharing. 302, so they can be pointed elsewhere later without caches holding the old target.
Route::redirect('/r', '/roadmaps')->name('short.roadmaps');
Route::redirect('/rs', '/raystack')->name('short.raystack');

Route::get('/sponsor-me', function () {
    return Inertia::render('Sponsor', [
        'canonicalUrl' => rtrim(config('app.url', url('/')), '/').'/sponsor-me',
        'sponsorsUrl' => config('sponsors.url'),
        'contactUrl' => route('contact'),
        'contactEmail' => config('mail.owner.address'),
    ]);
})->name('sponsor');

Route::get('/products', function () {
    return Inertia::render('Products');
})->name('products');

Route::get('/raystack', function () {
    // Cached so the page never waits on GitHub; a failed fetch is cached briefly as false.
    $github = function (string $key, string $path, callable $pick) {
        $value = Cache::get($key);
        if ($value === null) {
            try {
                $response = Http::timeout(2)->acceptJson()->withUserAgent('harun.dev')
                    ->get('https://api.github.com/repos/HarunRRayhan/RayStack'.$path);
                $value = $response->successful() ? ($pick($response->json()) ?? false) : false;
            } catch (Throwable) {
                $value = false;
            }
            Cache::put($key, $value, $value === false ? 300 : 3600);
        }

        return $value === false ? null : $value;
    };

    return Inertia::render('RayStack', [
        'stars' => $github('raystack.github.stars', '', fn ($json) => is_int($json['stargazers_count'] ?? null) ? $json['stargazers_count'] : null),
        'version' => $github('raystack.github.version', '/releases/latest', fn ($json) => is_string($json['tag_name'] ?? null) && preg_match('/^v\d+\.\d+\.\d+$/', $json['tag_name']) ? $json['tag_name'] : null),
    ]);
})->name('raystack');

Route::get('/services', function () {
    return Inertia::render('Services', [
        'serviceIndex' => SiteCatalog::serviceIndex(),
    ]);
})->name('services');

Route::get('/services/cloud-architecture', function () {
    return Inertia::render('Services/CloudArchitecture');
})->name('services.cloud-architecture');

Route::get('/services/devops', function () {
    return Inertia::render('Services/DevOps');
})->name('services.devops');

Route::get('/services/infrastructure-as-code', function () {
    return Inertia::render('Services/InfrastructureAsCode');
})->name('services.infrastructure-as-code');

Route::get('/services/serverless-infrastructure', function () {
    return Inertia::render('Services/ServerlessInfrastructure');
})->name('services.serverless-infrastructure');

Route::get('/services/automated-deployment', function () {
    return Inertia::render('Services/AutomatedDeployment');
})->name('services.automated-deployment');

Route::get('/services/security-consulting', function () {
    return Inertia::render('Services/SecurityConsulting');
})->name('services.security-consulting');

Route::get('/services/performance-optimization', function () {
    return Inertia::render('Services/PerformanceOptimization');
})->name('services.performance-optimization');

Route::get('/services/infrastructure-migration', function () {
    return Inertia::render('Services/InfrastructureMigration');
})->name('services.infrastructure-migration');

Route::get('/services/mlops', function () {
    return Inertia::render('Services/MLOps');
})->name('services.mlops');

Route::get('/services/database-migration', function () {
    return Inertia::render('Services/DatabaseMigration');
})->name('services.database-migration');

Route::get('/services/monitoring-observability', function () {
    return Inertia::render('Services/MonitoringObservability');
})->name('services.monitoring-observability');

Route::get('/services/database-optimization', function () {
    return Inertia::render('Services/DatabaseOptimization');
})->name('services.database-optimization');

Route::get('/services/aws-cloud', function () {
    return Inertia::render('Services/AWSCloud');
})->name('services.aws-cloud');

Route::get('/services/multi-cloud-architecture', function () {
    return Inertia::render('Services/MultiCloudArchitecture');
})->name('services.multi-cloud-architecture');

Route::get('/services/vibe-scaling', function () {
    return Inertia::render('Services/VibeScaling');
})->name('services.vibe-scaling');

Route::get('/services/vibe-code-migration', function () {
    return Inertia::render('Services/VibeCodeMigration');
})->name('services.vibe-code-migration');

$redirectToConsultation = function (Request $request) {
    $query = $request->getQueryString();
    $destination = '/consultation'.($query ? '?'.$query : '');

    return redirect()->to($destination, 301);
};

Route::get('/consultation', [BookController::class, 'show'])->name('consultation');
foreach (['/book', '/booking', '/consultations'] as $legacyConsultationPath) {
    Route::get($legacyConsultationPath, $redirectToConsultation);
}

Route::get('/book/availability', [BookController::class, 'availability'])
    ->middleware('throttle:60,1')
    ->name('book.availability');
Route::post('/book', [BookController::class, 'store'])
    ->middleware(['throttle:10,1', 'auth', 'verified'])
    ->name('book.store');

Route::get('/book/b/{publicId}', [BookingAccessController::class, 'show'])
    ->where('publicId', '[0-9a-z]{20,32}')
    ->name('book.status');
Route::post('/book/b/{publicId}/cancel', [BookingAccessController::class, 'requestCancel'])
    ->where('publicId', '[0-9a-z]{20,32}')
    ->middleware('throttle:10,1')
    ->name('book.cancel');
Route::post('/book/b/{publicId}/reschedule', [BookingAccessController::class, 'requestReschedule'])
    ->where('publicId', '[0-9a-z]{20,32}')
    ->middleware('throttle:10,1')
    ->name('book.reschedule');
Route::post('/book/b/{publicId}/pick-proposed', [BookingAccessController::class, 'pickProposed'])
    ->where('publicId', '[0-9a-z]{20,32}')
    ->middleware('throttle:10,1')
    ->name('book.pick-proposed');

Route::get('/sponsor-me/pay', [PaymentRequestController::class, 'create'])->name('sponsor.pay');
Route::post('/sponsor-me/pay', [PaymentRequestController::class, 'store'])->middleware('throttle:5,1')->name('sponsor.pay.store');
Route::get('/sponsor-me/pay/{paymentRequest}', [PaymentRequestController::class, 'show'])->where('paymentRequest', '[0-9a-z]{26}')->name('sponsor.pay.show');
Route::post('/sponsor-me/pay/{paymentRequest}/paid', [PaymentRequestController::class, 'paid'])->where('paymentRequest', '[0-9a-z]{26}')->middleware('throttle:10,1')->name('sponsor.pay.paid');
Route::post('/github/sponsors/webhook', GithubSponsorsWebhookController::class)->name('github.sponsors.webhook');

Route::get('/contact', function () {
    return Inertia::render('Contact');
})->name('contact');

Route::post('/contact', [ContactController::class, 'submit'])
    ->middleware('throttle:5,1')
    ->name('contact.submit');

Route::post('/subscribe', [NewsletterController::class, 'subscribe'])
    ->middleware('throttle:5,1')
    ->name('subscribe');

Route::post('/subscribe/name', [NewsletterController::class, 'name'])
    ->middleware('throttle:5,1')
    ->name('subscribe.name');

Route::post('/newsletter/account', [AgreementController::class, 'subscribe'])
    ->middleware(['auth', 'throttle:10,1'])
    ->name('newsletter.account');

Route::delete('/newsletter/account', [AgreementController::class, 'unsubscribe'])
    ->middleware(['auth', 'throttle:10,1'])
    ->name('newsletter.account.unsubscribe');

Route::get('/newsletter/confirm/{subscriber}', [NewsletterController::class, 'confirm'])
    ->where('subscriber', '[0-9]+')
    ->middleware(['signed', 'throttle:30,1'])
    ->name('newsletter.confirm');

Route::get('/newsletter/unsubscribe/{subscriber}', [NewsletterController::class, 'unsubscribe'])
    ->where('subscriber', '[0-9]+')
    ->middleware('signed')
    ->name('newsletter.unsubscribe');

// Signed per-delivery links: the open pixel and the click redirect in each newsletter.
Route::get('/newsletter/o/{delivery}', [NewsletterController::class, 'open'])
    ->where('delivery', '[0-9]+')
    ->middleware(['signed', 'throttle:120,1'])
    ->name('newsletter.open');

Route::get('/newsletter/c/{delivery}', [NewsletterController::class, 'click'])
    ->where('delivery', '[0-9]+')
    ->middleware(['signed', 'throttle:120,1'])
    ->name('newsletter.click');

Route::get('/roadmaps', [RoadmapController::class, 'index'])->name('roadmaps.index');
Route::get('/leaderboard', [LeaderboardController::class, 'index'])->name('leaderboard');
Route::get('/u/{slug}', [PublicProfileController::class, 'show'])->where('slug', '[a-z0-9_]{3,30}')->name('profile.public');
Route::get('/earn', [LeaderboardController::class, 'earn'])->name('earn');
Route::patch('/leaderboard/visibility', [LeaderboardController::class, 'visibility'])->middleware(['auth', 'throttle:roadmap-actions'])->name('leaderboard.visibility');
Route::get('/roadmaps/search', [RoadmapController::class, 'search'])->middleware('throttle:60,1')->name('roadmaps.search');
Route::get('/roadmaps/{slug}', [RoadmapController::class, 'show'])->where('slug', '[a-z0-9-]{1,64}')->name('roadmaps.show');
Route::delete('/roadmaps/comments/{comment}', [RoadmapCommentController::class, 'destroy'])->where('comment', '[0-9]{1,18}')->middleware(['auth', 'throttle:roadmap-actions'])->name('roadmaps.comments.destroy');
Route::get('/roadmaps/{slug}/{topic}/{lesson}', [RoadmapController::class, 'lesson'])->where(['slug' => '[a-z0-9-]{1,64}', 'topic' => '[a-z0-9-]{1,64}', 'lesson' => '[a-z0-9-]{1,64}'])->name('roadmaps.lesson');
Route::middleware(['auth', 'throttle:10,1'])->where(['slug' => '[a-z0-9-]{1,64}', 'topic' => '[a-z0-9-]{1,64}', 'lesson' => '[a-z0-9-]{1,64}'])->group(function () {
    Route::post('/roadmaps/{slug}/comments', [RoadmapCommentController::class, 'storeRoadmap'])->name('roadmaps.comments');
    Route::post('/roadmaps/{slug}/{topic}/comments', [RoadmapCommentController::class, 'storeTopic'])->name('roadmaps.topic.comments');
    Route::post('/roadmaps/{slug}/{topic}/{lesson}/comments', [RoadmapCommentController::class, 'storeLesson'])->name('roadmaps.lesson.comments');
});
Route::get('/roadmaps/{slug}/{topic}', [RoadmapController::class, 'topic'])->where(['slug' => '[a-z0-9-]{1,64}', 'topic' => '[a-z0-9-]{1,64}'])->name('roadmaps.topic');
Route::post('/roadmaps/{slug}/view', [RoadmapController::class, 'view'])->where('slug', '[a-z0-9-]{1,64}')->middleware('throttle:30,1')->name('roadmaps.view');
Route::middleware(['auth', 'throttle:roadmap-actions'])
    ->prefix('roadmaps/{slug}')
    ->where(['slug' => '[a-z0-9-]{1,64}', 'lesson' => '[a-z0-9-]{1,64}'])
    ->name('roadmaps.')
    ->group(function () {
        Route::post('/start', [RoadmapController::class, 'start'])->name('start');
        Route::post('/lessons/{lesson}', [RoadmapController::class, 'complete'])->name('lessons.complete');
        Route::delete('/lessons/{lesson}', [RoadmapController::class, 'uncomplete'])->name('lessons.uncomplete');
        Route::post('/love', [RoadmapController::class, 'love'])->name('love');
        Route::post('/wishlist', [RoadmapController::class, 'wishlist'])->name('wishlist');
    });

Route::get('/case-studies', function (Request $request) {
    if ($request->getRequestUri() === '/case-studies/') {
        return redirect('/case-studies', 301);
    }

    $repo = new CaseStudyRepository;
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $seo = SeoCatalog::forPath('/case-studies');

    return Inertia::render('CaseStudies/Index', [
        'studies' => $repo->indexStudies(),
        'canonicalUrl' => $siteUrl.'/case-studies',
        'seo' => $seo?->toArray(),
    ]);
})->name('case-studies.index');

Route::get('/case-studies/feed.xml', function () {
    $repo = new CaseStudyRepository;
    $studies = array_slice($repo->indexStudies(), 0, 20);
    $escape = fn (string $value): string => htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    $siteUrl = rtrim(config('app.url', url('/')), '/');
    $publishedAt = now()->toRfc2822String();

    $items = collect($studies)->map(function (array $study) use ($escape, $repo) {
        $url = $repo->absoluteUrl($study['slug']);
        $description = (string) ($study['brief'] ?? $study['problem'] ?? '');
        $pubDate = Carbon::parse($study['publishedAt'])->toRfc2822String();

        return '<item>'
            .'<title>'.$escape($study['codename']).'</title>'
            .'<link>'.$escape($url).'</link>'
            .'<guid isPermaLink="true">'.$escape($url).'</guid>'
            .'<pubDate>'.$escape($pubDate).'</pubDate>'
            .'<description>'.$escape($description).'</description>'
            .'</item>';
    })->implode('');

    $xml = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Case Studies | Harun R. Rayhan</title>
    <link>{$escape($siteUrl.'/case-studies')}</link>
    <description>Work from real engagements. The client name stays off the page.</description>
    <language>en</language>
    <lastBuildDate>{$escape($publishedAt)}</lastBuildDate>
    {$items}
  </channel>
</rss>
XML;

    return response($xml, 200)->header('Content-Type', 'application/rss+xml; charset=UTF-8');
})->name('case-studies.feed');

Route::get('/case-studies/{slug}', function (string $slug) {
    $repo = new CaseStudyRepository;
    $study = $repo->find($slug);

    abort_unless($study, 404);

    if ((bool) ($study['draft'] ?? false)) {
        abort(404);
    }

    $detail = $repo->toDetailPayload($study);
    $canonicalUrl = $repo->absoluteUrl($slug);
    $seo = SeoCatalog::forCaseStudy(
        (string) $detail['title'],
        (string) ($detail['brief'] ?? ''),
        $canonicalUrl,
        isset($detail['coverImageUrl']) ? (string) $detail['coverImageUrl'] : null,
        isset($detail['publishedAtIso']) ? (string) $detail['publishedAtIso'] : null,
    );

    return Inertia::render('CaseStudies/Detail', [
        'study' => $detail,
        'relatedStudies' => $repo->related($slug, 3),
        'canonicalUrl' => $canonicalUrl,
        'siteUrl' => rtrim(config('app.url', url('/')), '/'),
        'seo' => $seo->toArray(),
    ]);
})->name('case-studies.show');

$mediaDetailPayload = function (MediaItem $item, string $type, string $siteUrl): array {
    $path = $type === 'slide' ? 'slides' : 'videos';
    $canonicalUrl = $siteUrl.'/'.$path.'/'.$item->slug;

    return [
        'type' => $type,
        'slug' => $item->slug,
        'title' => $item->title,
        'summary' => $item->summary,
        'thumbnailUrl' => $item->thumbnail_url,
        'sourceLabel' => $item->source_label,
        'publishedAtHuman' => $item->published_at?->format('M j, Y'),
        // shareUrl is the external source link. pageShareUrl is the short,
        // trackable link for this site's media detail page and is the one used
        // by the QR/share sheet.
        'shareUrl' => $item->share_url,
        'pageShareUrl' => ShortLink::getOrCreateForUrl($canonicalUrl, $item->title)?->short_url ?? $canonicalUrl,
        'embedUrl' => $type === 'slide'
            ? MediaEmbeds::slideEmbedUrl($item->url)
            : MediaEmbeds::youtubeEmbedUrl($item->url),
        'detailUrl' => '/'.$path.'/'.$item->slug,
    ];
};

Route::get('/slides', function (Request $request) {
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $items = MediaItem::query()->active()->ofType('slide')
        ->orderBy('priority')
        ->orderByRaw('published_at IS NULL')
        ->orderByDesc('published_at')
        ->orderByDesc('id')
        ->get();

    return Inertia::render('Media/Index', [
        'type' => 'slide',
        'items' => $items->map(fn (MediaItem $item) => [
            'slug' => $item->slug,
            'title' => $item->title,
            'summary' => $item->summary,
            'thumbnailUrl' => $item->thumbnail_url,
            'sourceLabel' => $item->source_label,
            'publishedAtHuman' => $item->published_at?->format('M j, Y'),
            'detailUrl' => '/slides/'.$item->slug,
        ]),
        'canonicalUrl' => $siteUrl.'/slides',
        'seo' => SeoCatalog::forMedia(
            'Slides | Harun R. Rayhan',
            'Talk decks and presentations on cloud, DevOps, and AWS. Open any deck in the browser, and the matching recorded talk is linked where one exists.',
            $siteUrl.'/slides',
        )->toArray(),
    ]);
})->name('slides.index');

Route::get('/slides/{slug}', function (string $slug) use ($mediaDetailPayload) {
    $item = MediaItem::query()->active()->ofType('slide')->where('slug', $slug)->first();
    abort_unless($item, 404);
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $related = MediaItem::query()->active()->ofType('slide')
        ->where('slug', '!=', $slug)
        ->orderBy('priority')
        ->orderByRaw('published_at IS NULL')
        ->orderByDesc('published_at')
        ->orderByDesc('id')
        ->limit(3)
        ->get();

    $itemPayload = $mediaDetailPayload($item, 'slide', $siteUrl);
    $paired = MediaItem::query()->active()->ofType('video')->where('slug', $slug)->first();

    return Inertia::render('Media/Detail', [
        'type' => 'slide',
        'item' => $itemPayload,
        'paired' => $paired ? $mediaDetailPayload($paired, 'video', $siteUrl) : null,
        'related' => $related->map(fn (MediaItem $r) => [
            'slug' => $r->slug, 'title' => $r->title,
            'thumbnailUrl' => $r->thumbnail_url, 'detailUrl' => '/slides/'.$r->slug,
        ]),
        'canonicalUrl' => $siteUrl.'/slides/'.$item->slug,
        'seo' => (new SeoMeta(
            title: $item->title,
            description: (string) ($item->summary ?? $item->title),
            canonicalUrl: $siteUrl.'/slides/'.$item->slug,
            ogImage: $item->thumbnail_url,
            jsonLd: [SeoCatalog::articleGraph(
                'Article',
                $item->title,
                (string) ($item->summary ?? $item->title),
                $siteUrl.'/slides/'.$item->slug,
                $item->published_at?->toAtomString(),
                $item->thumbnail_url,
            )],
        ))->toArray(),
    ]);
})->name('slides.show');

Route::get('/videos', function (Request $request) {
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $items = MediaItem::query()->active()->ofType('video')
        ->orderBy('priority')
        ->orderByRaw('published_at IS NULL')
        ->orderByDesc('published_at')
        ->orderByDesc('id')
        ->get();

    return Inertia::render('Media/Index', [
        'type' => 'video',
        'items' => $items->map(fn (MediaItem $item) => [
            'slug' => $item->slug,
            'title' => $item->title,
            'summary' => $item->summary,
            'thumbnailUrl' => $item->thumbnail_url,
            'sourceLabel' => $item->source_label,
            'publishedAtHuman' => $item->published_at?->format('M j, Y'),
            'detailUrl' => '/videos/'.$item->slug,
        ]),
        'canonicalUrl' => $siteUrl.'/videos',
        'seo' => SeoCatalog::forMedia(
            'Videos | Harun R. Rayhan',
            'Recorded talks and walkthroughs on cloud, DevOps, and AWS. Each video is listed with its date, and matching slides are linked when they exist.',
            $siteUrl.'/videos',
        )->toArray(),
    ]);
})->name('videos.index');

Route::get('/videos/{slug}', function (string $slug) use ($mediaDetailPayload) {
    $item = MediaItem::query()->active()->ofType('video')->where('slug', $slug)->first();
    abort_unless($item, 404);
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $related = MediaItem::query()->active()->ofType('video')
        ->where('slug', '!=', $slug)
        ->orderBy('priority')
        ->orderByRaw('published_at IS NULL')
        ->orderByDesc('published_at')
        ->orderByDesc('id')
        ->limit(3)
        ->get();

    $itemPayload = $mediaDetailPayload($item, 'video', $siteUrl);
    $paired = MediaItem::query()->active()->ofType('slide')->where('slug', $slug)->first();

    return Inertia::render('Media/Detail', [
        'type' => 'video',
        'item' => $itemPayload,
        'paired' => $paired ? $mediaDetailPayload($paired, 'slide', $siteUrl) : null,
        'related' => $related->map(fn (MediaItem $r) => [
            'slug' => $r->slug, 'title' => $r->title,
            'thumbnailUrl' => $r->thumbnail_url, 'detailUrl' => '/videos/'.$r->slug,
        ]),
        'canonicalUrl' => $siteUrl.'/videos/'.$item->slug,
        'seo' => SeoCatalog::forVideo($item, $siteUrl.'/videos/'.$item->slug)->toArray(),
    ]);
})->name('videos.show');

Route::get('/blog', function (Request $request) {
    if ($request->getRequestUri() === '/blog/') {
        return redirect('/blog', 301);
    }

    $blog = new BlogRepository;
    $siteUrl = rtrim(config('app.url', url('/')), '/');

    $seo = SeoCatalog::forPath('/blog');

    return Inertia::render('Blog/Index', [
        'publication' => $blog->publication(),
        'posts' => $blog->indexPosts(),
        'canonicalUrl' => $siteUrl.'/blog',
        'seo' => $seo?->toArray(),
    ]);
})->name('blog.index');

$redirectLegacyBlogAlias = function (Request $request) {
    $target = LegacyBlogRedirect::harunAlias('/'.$request->path());

    abort_if($target === null, 404);

    $query = $request->getQueryString();

    return redirect()->to($target.($query !== null && $query !== '' ? '?'.$query : ''), 301);
};

Route::get('/feed', $redirectLegacyBlogAlias);
Route::get('/rss', $redirectLegacyBlogAlias);
Route::get('/blog/feed', $redirectLegacyBlogAlias);
Route::get('/blog/rss', $redirectLegacyBlogAlias);
Route::get('/blog/rss.xml', $redirectLegacyBlogAlias);
Route::get('/blog/sponsor', $redirectLegacyBlogAlias);
Route::get('/blog/archive', $redirectLegacyBlogAlias);
Route::get('/blog/tag/{tag?}', $redirectLegacyBlogAlias)->where('tag', '.*');
Route::get('/blog/page/{page?}', $redirectLegacyBlogAlias)->where('page', '.*');

Route::get('/blog/feed.xml', function () {
    $blog = new BlogRepository;
    $publication = $blog->publication();
    $posts = array_slice($blog->indexPosts(), 0, 20);
    $escape = fn (string $value): string => htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    $siteUrl = rtrim(config('app.url', url('/')), '/');
    $publishedAt = now()->toRfc2822String();

    $items = collect($posts)->map(function (array $post) use ($escape, $blog) {
        $postUrl = $blog->absoluteUrl($post['slug']);
        $description = $post['brief'];
        $pubDate = Carbon::parse($post['publishedAt'])->toRfc2822String();

        return '<item>'
            ."<title>{$escape($post['title'])}</title>"
            ."<link>{$escape($postUrl)}</link>"
            ."<guid isPermaLink=\"true\">{$escape($postUrl)}</guid>"
            ."<pubDate>{$escape($pubDate)}</pubDate>"
            ."<description>{$escape($description)}</description>"
            .'</item>';
    })->implode('');

    $xml = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <atom:link rel="hub" href="https://pubsubhubbub.appspot.com/"/>
    <atom:link rel="self" href="{$escape($siteUrl.'/blog/feed.xml')}"/>
    <title>{$escape($publication['title'])}</title>
    <link>{$escape($siteUrl.'/blog')}</link>
    <description>{$escape('AWS, DevOps, Laravel, and serverless articles from Harun.')}</description>
    <language>en</language>
    <lastBuildDate>{$escape($publishedAt)}</lastBuildDate>
    {$items}
  </channel>
</rss>
XML;

    return response($xml, 200)->header('Content-Type', 'application/rss+xml; charset=UTF-8');
})->name('blog.feed');

Route::get('/blog/{slug}/draft/{previewToken}', function (Request $request, string $slug, string $previewToken) {
    $blog = new BlogRepository;
    $post = $blog->find($slug);

    abort_unless($post, 404);

    if ($blog->isPublic($post)) {
        return redirect('/blog/'.$slug, 301);
    }

    $isDraft = (bool) ($post['draft'] ?? false);
    $expectedToken = (string) ($post['draftToken'] ?? '');

    if ($isDraft) {
        abort_unless($expectedToken !== '' && hash_equals($expectedToken, $previewToken), 404);
    } else {
        abort(404);
    }

    $payload = $blog->toPostPagePayload($post);
    $canonicalUrl = $blog->absoluteUrl($slug);
    $publication = $blog->publication();
    $seo = SeoCatalog::forBlogPost(
        (string) $payload['title'],
        (string) $payload['brief'],
        $canonicalUrl,
        isset($payload['coverImageUrl']) ? (string) $payload['coverImageUrl'] : null,
        true,
        isset($payload['publishedAtIso']) ? (string) $payload['publishedAtIso'] : null,
        isset($publication['title']) ? (string) $publication['title'] : null,
        isset($publication['url']) ? (string) $publication['url'] : null,
        isset($post['seoTitle']) ? (string) $post['seoTitle'] : null,
    );

    $response = Inertia::render('Blog/Post', [
        'publication' => $blog->publication(),
        'post' => $payload,
        'relatedPosts' => $blog->related($slug, 3),
        'adjacentPosts' => $blog->adjacent($slug),
        'relatedService' => ContentLinks::forPost($post),
        'canonicalUrl' => $canonicalUrl,
        'siteUrl' => rtrim(request()->root(), '/'),
        'commentCount' => 0,
        'comments' => [],
        'seo' => $seo->toArray(),
    ]);

    return $response;
})->where('previewToken', '[A-Fa-f0-9]{32}')->middleware(['auth', 'verified', 'role:admin'])->name('blog.preview');

// Track blog post views
Route::post('/blog/{slug}/view', function (string $slug) {
    $blog = new BlogRepository;
    $post = $blog->find($slug);
    abort_unless($post, 404);
    abort_unless($blog->isPublic($post), 404);
    // Persist to database immediately, warm the cache
    $now = Carbon::now();
    DB::table('blog_post_views')->upsert(
        ['slug' => $slug, 'count' => 1, 'created_at' => $now, 'updated_at' => $now],
        'slug',
        ['count' => DB::raw('blog_post_views.count + 1'), 'updated_at' => $now]
    );
    $viewRow = DB::table('blog_post_views')->where('slug', $slug)->first(['count']);
    $count = $viewRow ? (int) $viewRow->count : 0;
    Cache::put('post.views.'.$slug, $count, 3600);

    return response()->json(['views' => $count]);
})->middleware('throttle:30,1')->name('blog.view');

// Blog post
Route::get('/blog/{slug}', function (Request $request, string $slug) {
    // A legacy asset path collapsed into one segment (/blog/$) still lands
    // here, so hand it to the alias map before treating it as a slug.
    $alias = LegacyBlogRedirect::harunAlias('/blog/'.$slug);

    if ($alias !== null) {
        return redirect($alias, 301);
    }

    $blog = new BlogRepository;
    $post = $blog->find($slug);

    abort_unless($post, 404);

    if (! $blog->isPublic($post)) {
        abort(404);
    }

    // Comments are public and the same for everyone, so one cache entry per post.
    $commentCacheKey = 'blog.post.'.$slug.'.comments';
    $commentCount = 0;
    $comments = [];

    try {
        $commentPayload = Cache::remember($commentCacheKey, now()->addMinutes(5), function () use (
            $blog,
            $slug,
            $post,
        ): array {
            $thread = BlogCommentThread::resolveForPost(
                $slug,
                (string) $post['title'],
                $blog->absoluteUrl($slug),
                (string) ($post['sourceUrl'] ?? $blog->sourceUrl($slug)),
            );

            return [
                'count' => $thread->commentCount(),
                'comments' => $thread->commentTree(),
            ];
        });

        $commentCount = $commentPayload['count'];
        $comments = $commentPayload['comments'];
    } catch (Throwable $exception) {
        report($exception);
    }

    $payload = $blog->toPostPagePayload($post);
    $canonicalUrl = $blog->absoluteUrl($slug);
    $publication = $blog->publication();
    $seo = SeoCatalog::forBlogPost(
        (string) $payload['title'],
        (string) $payload['brief'],
        $canonicalUrl,
        isset($payload['coverImageUrl']) ? (string) $payload['coverImageUrl'] : null,
        false,
        isset($payload['publishedAtIso']) ? (string) $payload['publishedAtIso'] : null,
        isset($publication['title']) ? (string) $publication['title'] : null,
        isset($publication['url']) ? (string) $publication['url'] : null,
        isset($post['seoTitle']) ? (string) $post['seoTitle'] : null,
    );

    $response = Inertia::render('Blog/Post', [
        'publication' => $blog->publication(),
        'post' => $payload,
        'relatedPosts' => $blog->related($slug, 3),
        'adjacentPosts' => $blog->adjacent($slug),
        'relatedService' => ContentLinks::forPost($post),
        'canonicalUrl' => $canonicalUrl,
        'siteUrl' => rtrim(request()->root(), '/'),
        'commentCount' => $commentCount,
        'comments' => $comments,
        'seo' => $seo->toArray(),
        // Admin-only: never serialized for visitors.
        'mediumAdmin' => $request->user()?->isAdmin() ? [
            'postUrl' => $canonicalUrl,
            'publishedUrl' => BlogCrosspost::where(['slug' => $slug, 'platform' => 'medium'])->value('remote_url'),
            'saveUrl' => route('admin.posts.medium', $slug),
        ] : null,
    ]);

    return $response;
})->name('blog.post');

Route::post('/blog/{slug}/comments', [BlogCommentController::class, 'store'])
    ->middleware(['auth', 'throttle:20,1'])
    ->name('blog.comments.store');

Route::get('/sitemap.xml', function () {
    return response(PublicSitemap::xml(), 200)->withHeaders([
        'Content-Type' => 'application/xml; charset=UTF-8',
        'Cache-Control' => 'public, max-age=900',
    ]);
})->name('sitemap');

Route::get('/robots.txt', function () {
    return response(AiCrawlerPolicy::robotsTxt(SiteCatalog::siteUrl()), 200)->withHeaders([
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Cache-Control' => 'public, max-age=900',
    ]);
})->name('robots');

// /llms.txt and /llms-full.txt follow the llmstxt.org convention: a markdown index
// of the site written for LLM consumption. Both are generated from SiteCatalog
// (same lists as /sitemap.xml) so they never drift from what is published.

Route::get('/llms.txt', function () {
    return response(LlmSiteIndex::brief(), 200)->withHeaders([
        'Content-Type' => 'text/markdown; charset=UTF-8',
        'Cache-Control' => 'public, max-age=900',
    ]);
})->name('llms');

Route::get('/llms-full.txt', function () {
    return response(LlmSiteIndex::full(), 200)->withHeaders([
        'Content-Type' => 'text/markdown; charset=UTF-8',
        'Cache-Control' => 'public, max-age=900',
    ]);
})->name('llms.full');

Route::get('/{indexNowKey}.txt', function (string $indexNowKey) {
    $key = strtolower((string) config('ai.indexnow_key'));
    abort_unless($key !== '' && hash_equals($key, strtolower($indexNowKey)), 404);

    return response($key, 200)->header('Content-Type', 'text/plain; charset=UTF-8');
})->where('indexNowKey', '[A-Fa-f0-9]{8,128}')->name('indexnow.key');

Route::middleware('auth')->group(function () {
    Route::get('/consultation/scan', [ScanRequestController::class, 'create'])->name('consultation.scan');
    Route::post('/consultation/scan', [ScanRequestController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::patch('/profile/public', [PublicProfileController::class, 'update'])->middleware('throttle:roadmap-actions')->name('profile.public.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

// Legal Routes
Route::get('/privacy', function () {
    return Inertia::render('Privacy');
})->name('privacy');

Route::get('/terms', function () {
    return Inertia::render('Terms');
})->name('terms');

// Scheduler readiness is separate so a new web deployment never waits on a scheduler rollout.
Route::get('/health', [OperationalHealthController::class, 'web'])->withoutMiddleware('web')->name('health');
Route::get('/health/scheduler', [OperationalHealthController::class, 'scheduler'])->withoutMiddleware('web')->name('health.scheduler');

// Multi-segment legacy blog paths (/blog/_next/..., /blog/cdn-cgi/..., a
// hostname leaked into a post body). Single-segment slugs are handled by the
// /blog/{slug} route above, so anything reaching here would have 404'd.
Route::get('/blog/{legacyPath}', $redirectLegacyBlogAlias)->where('legacyPath', '.*');

require __DIR__.'/auth.php';
