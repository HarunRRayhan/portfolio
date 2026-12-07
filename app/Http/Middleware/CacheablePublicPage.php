<?php

namespace App\Http\Middleware;

use App\Support\EdgeCache;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets Cloudflare cache anonymous responses for an allowlist of public pages, feeds and indexes.
 *
 * Cloudflare will not cache a response that sets cookies, and every Laravel page response
 * sets a session and an XSRF cookie. For a visitor with no cookies at all this middleware
 * keeps the session in memory (no database row per hit), drops the cookies, and marks the
 * response `public, s-maxage`. Anyone who already has a session or remember-me cookie is
 * left alone, so signed-in pages are never marked public. A matching Cloudflare cache rule
 * must also bypass on those cookies; this header alone caches nothing without that rule.
 * The client fetches /sanctum/csrf-cookie before its first form POST (lib/csrfCookie.ts).
 *
 * How long the edge keeps a response depends on what can change it:
 * - STATIC pages change only with a deploy, and the deploy workflow purges them, so they stay a week.
 * - LIVE pages can change between deploys (a scheduled post, a comment or reaction, an admin
 *   edit of the media or bio lists). They stay an hour, or a day when EdgeCache can purge them.
 *   Counters such as views are never purged, so a day is the most they lag.
 * - FILES are feeds and crawler indexes built from the same catalog as the live pages.
 * Past its lifetime the edge may serve the stale copy while it fetches a new one.
 */
class CacheablePublicPage
{
    // Roadmaps: index, roadmap, topic and lesson. `search` is a JSON endpoint and stays private.
    private const STATIC_PATHS = '#^(?:about|products|raystack|privacy|terms|(?:services|case-studies)(?:/[a-z0-9-]+)?)$#';

    // The home page lists recent posts, so it follows the blog. Roadmap pages show comments,
    // loves and view counts. The bio pages are cached only when no link is limited by country.
    private const LIVE_PATHS = '#^(?:|bio|hrr|(?:blog|slides|videos)(?:/[a-z0-9-]+)?|roadmaps(?:/(?!search$)[a-z0-9-]+(?:/[a-z0-9-]+){0,2})?)$#';

    /** Request attribute a route sets when its response depends on who is asking (e.g. their country). */
    public const VARIES = 'edge.varies';

    private const FILE_PATHS = '#^(?:(?:blog|case-studies)/feed\.xml|sitemap\.xml|robots\.txt|llms(?:-full)?\.txt)$#';

    private const STATIC_POLICY = 'public, max-age=0, s-maxage=604800, stale-while-revalidate=604800';

    private const LIVE_POLICY = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

    private const PURGED_LIVE_POLICY = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=86400';

    // Feed readers and crawlers may keep their own copy for 15 minutes, as before.
    private const FILE_POLICY = 'public, max-age=900, s-maxage=3600, stale-while-revalidate=86400';

    private const TRACKING_PARAMS = '/^(?:utm_[a-z0-9_]+|fbclid|gclid)$/';

    public function handle(Request $request, Closure $next): Response
    {
        $policy = $this->policy($request);

        if ($policy === null) {
            return $next($request);
        }

        config(['session.driver' => 'array']);

        $response = $next($request);

        // Defensive: if anything authenticated this request, keep it private.
        if ($request->user() !== null) {
            return $response;
        }

        foreach ($response->headers->getCookies() as $cookie) {
            $response->headers->removeCookie($cookie->getName(), $cookie->getPath(), $cookie->getDomain());
        }

        if ($response->getStatusCode() === 200 && $request->attributes->get(self::VARIES) !== true) {
            $response->headers->set('Cache-Control', $policy);
        }

        return $response;
    }

    /** The Cache-Control value for this request, or null when it must stay private. */
    private function policy(Request $request): ?string
    {
        // Any session or remember-me cookie means a possibly signed-in visitor.
        // CompleteLogin always remembers, so a remember cookie can outlive the session.
        if ($request->cookies->has((string) config('session.cookie'))
            || array_filter(array_keys($request->cookies->all()), fn ($name) => str_starts_with((string) $name, 'remember_')) !== []) {
            return null;
        }

        if (! $request->isMethod('GET')
            || $request->headers->has('X-Inertia')
            || array_filter(array_keys($request->query()), fn ($key) => preg_match(self::TRACKING_PARAMS, (string) $key) !== 1) !== []) {
            return null;
        }

        $path = trim($request->path(), '/');

        return match (true) {
            preg_match(self::STATIC_PATHS, $path) === 1 => self::STATIC_POLICY,
            preg_match(self::LIVE_PATHS, $path) === 1 => EdgeCache::enabled() ? self::PURGED_LIVE_POLICY : self::LIVE_POLICY,
            preg_match(self::FILE_PATHS, $path) === 1 => self::FILE_POLICY,
            default => null,
        };
    }
}
