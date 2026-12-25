<?php

namespace App\Support;

use App\Models\BioLink;
use App\Models\BlogCommentThread;
use App\Models\MediaItem;
use App\Models\RoadmapCommentThread;
use App\Models\RoadmapReaction;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RyanChandler\Comments\Models\Comment;
use Throwable;

/**
 * Drops pages from Cloudflare's cache when something other than a deploy changes them.
 *
 * Optional: without CLOUDFLARE_PURGE_TOKEN and CLOUDFLARE_ZONE_ID nothing is sent, and
 * CacheablePublicPage keeps those pages at the edge for an hour instead of a day.
 * The token needs only "Zone > Cache Purge" on the harun.dev zone.
 */
class EdgeCache
{
    /** @var array<string, true> paths waiting for the end of the request */
    private static array $pending = [];

    private static bool $flushRegistered = false;

    public static function enabled(): bool
    {
        return filled(config('services.cloudflare.purge_token')) && filled(config('services.cloudflare.zone_id'));
    }

    /**
     * Queue site paths ("/blog", "/blog/some-post") for one purge at the end of the request
     * or command, so a bulk edit sends one call and the response is not held up.
     *
     * @param  list<string>  $paths
     */
    public static function purge(array $paths): void
    {
        if (! self::enabled() || $paths === []) {
            return;
        }

        foreach ($paths as $path) {
            self::$pending['/'.ltrim($path, '/')] = true;
        }

        if (! self::$flushRegistered) {
            self::$flushRegistered = true;
            app()->terminating(self::flush(...));
        }
    }

    public static function flush(): void
    {
        $paths = array_keys(self::$pending);
        self::$pending = [];

        if ($paths === [] || ! self::enabled()) {
            return;
        }

        $site = SiteCatalog::siteUrl();
        $urls = array_map(fn (string $path) => $site.($path === '/' ? '/' : $path), $paths);

        try {
            // Single-URL purges have a far higher rate limit than prefix purges. 30 URLs per call.
            foreach (array_chunk($urls, 30) as $chunk) {
                $response = Http::withToken((string) config('services.cloudflare.purge_token'))
                    ->timeout(5)
                    ->post('https://api.cloudflare.com/client/v4/zones/'.config('services.cloudflare.zone_id').'/purge_cache', ['files' => $chunk]);

                if (! $response->successful()) {
                    Log::warning('Edge cache purge failed', ['status' => $response->status(), 'urls' => $chunk]);
                }
            }
        } catch (Throwable $e) {
            // A page staying cached until its lifetime ends is better than a failed save.
            Log::warning('Edge cache purge failed', ['error' => $e->getMessage(), 'urls' => $urls]);
        }
    }

    /** Everything a newly public post shows up on. */
    public static function purgeForNewPost(string $slug): void
    {
        self::purge([
            '/', '/blog', '/blog/'.$slug, '/blog/feed.xml', '/sitemap.xml', '/llms.txt', '/llms-full.txt',
            // Service pages stay at the edge for a week, and leave the post out until it is public.
            ...ContentLinks::servicesListing($slug),
        ]);
    }

    /** Model events for the content that changes between deploys. Query-builder updates need their own purge call. */
    public static function registerModelHooks(): void
    {
        $bio = fn () => self::purge(['/bio', '/hrr']);
        BioLink::saved($bio);
        BioLink::deleted($bio);

        $media = fn (MediaItem $item) => self::purge(['/slides', '/videos', '/slides/'.$item->slug, '/videos/'.$item->slug]);
        MediaItem::saved($media);
        MediaItem::deleted($media);

        $reaction = fn (RoadmapReaction $reaction) => self::purge(['/roadmaps', '/roadmaps/'.$reaction->roadmap_slug]);
        RoadmapReaction::saved($reaction);
        RoadmapReaction::deleted($reaction);

        $comment = function (Comment $comment): void {
            $thread = $comment->commentable;

            if ($thread instanceof BlogCommentThread) {
                self::purge(['/blog/'.$thread->slug]);
            } elseif ($thread instanceof RoadmapCommentThread) {
                // The key is the page path under /roadmaps; the roadmap page itself shows the discussion count.
                self::purge(['/roadmaps', '/roadmaps/'.strtok($thread->key, '/'), '/roadmaps/'.$thread->key]);
            }
        };
        Comment::saved($comment);
        Comment::deleted($comment);
    }
}
