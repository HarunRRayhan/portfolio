---
title: "What to Cache at the Cloudflare Edge, and What Never to Cache"
seoTitle: "What to Cache at the Cloudflare Edge (and What Not To)"
slug: "what-to-cache-at-the-cloudflare-edge"
brief: "Cloudflare doesn't cache your HTML by default, and the session cookie most frameworks set on every page keeps it that way. Here's what I cache at the edge, for how long, what I never cache, and the curl checks that prove it works."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "79d4140c16da3722b5eaa3c7da6b35c5"
readTimeInMinutes: 13
coverImageUrl: "/blog-assets/what-to-cache-at-the-cloudflare-edge/cover-v2.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Cloudflare
    slug: cloudflare
  - name: Caching
    slug: caching
  - name: Performance
    slug: performance
  - name: DevOps
    slug: devops
---

<p>On July 30 my site went blank. Not a 500, not an error page. The HTML loaded fine, then every JavaScript and CSS file 404'd, and the page stayed empty.</p>

<p>Two builds had run for the same commit. GitHub Actions ran <code>npm run build</code> and uploaded the output to my CDN bucket. Railway ran its own <code>npm run build</code> inside the container. Vite names every file after a hash of its content, and the two builds didn't produce the same hashes. The HTML came from Railway and asked for Railway's file names. I'd pointed Laravel's <code>ASSET_URL</code> at the CDN, and the CDN only had the GitHub Actions file names. Every asset was a 404, and the app never started.</p>

<p>My first fix was a cleverer sync: download the CDN's manifest before the app starts. It never took effect, because Railway's pre-deploy command runs in a separate, throwaway container, and anything it writes is gone by the time the real one serves traffic. The fix that held, the same day, was a rule: JavaScript and CSS come from the same server that renders the HTML. Only media goes to the CDN host. That rule became the first line of a longer list of what belongs in Cloudflare's cache and what must never get near it. This post is that list, safest to riskiest, with the exact headers I send.</p>

<figure><img src="/blog-assets/what-to-cache-at-the-cloudflare-edge/diagram-july-30.jpg" alt="Diagram of the July 30 outage. GitHub Actions runs npm run build and uploads app-3f9a.js to the CDN bucket. Railway runs its own build, gets app-b71c.js, and the HTML it serves asks the CDN for that name. The CDN only has 3f9a, so it answers 404 for every JavaScript and CSS file and the page stays blank. The fix that held was to serve JS and CSS from the host that renders the HTML, harun.dev/build, and only media from cdn.harun.dev." width="1600" height="900" loading="lazy" decoding="async"><figcaption>Same commit, two builds, two sets of hashes. The fix was a rule about where files come from, not a smarter sync.</figcaption></figure>

<p>If you'd rather have an AI agent check your own setup against this post, hand it this URL and jump to "Audit your own setup" near the end. It has a prompt you can paste and a checklist with a read-only test and a pass condition for every item.</p>

<h2>The short version</h2>

<table>
  <thead>
    <tr><th>What</th><th>Where it's served from</th><th>Edge lifetime</th><th>Browser lifetime</th><th>Skip the cache when</th></tr>
  </thead>
  <tbody>
    <tr><td>Hashed JS and CSS</td><td>The app's own host (<code>/build/assets/</code>)</td><td>1 year, immutable</td><td>1 year, immutable</td><td>The file doesn't exist on this release</td></tr>
    <tr><td>Images, fonts, post media</td><td>A separate CDN host backed by R2</td><td>1 year, immutable, purged by prefix on deploy</td><td>1 year, immutable, so rename a file when it changes</td><td>Never, they're the same for everyone</td></tr>
    <tr><td>Public HTML that only a deploy changes</td><td>App host</td><td>1 week</td><td>0</td><td>Session cookie, <code>remember_</code> cookie, client-side navigation header, non-GET</td></tr>
    <tr><td>Public HTML that changes between deploys</td><td>App host</td><td>1 hour (1 day with runtime purge)</td><td>0</td><td>Same as above</td></tr>
    <tr><td>Feeds, <code>sitemap.xml</code>, <code>robots.txt</code>, <code>llms.txt</code></td><td>App host</td><td>1 hour</td><td>15 minutes</td><td>Same as above</td></tr>
    <tr><td>Logged-in pages, per-visitor pages, authenticated APIs, webhooks</td><td>App host</td><td>Never</td><td>Never</td><td>Always</td></tr>
  </tbody>
</table>

<p>The rest of the post is why each row looks the way it does.</p>

<h2>What Cloudflare caches on its own</h2>

<p>Less than most people think. Cloudflare's <a href="https://developers.cloudflare.com/cache/concepts/default-cache-behavior/" target="_blank" rel="noopener noreferrer">default cache behavior</a> decides by file extension, not by content type. The list is static files: <code>css</code>, <code>js</code>, <code>jpg</code>, <code>png</code>, <code>webp</code>, <code>avif</code>, <code>svg</code>, <code>woff2</code>, <code>pdf</code>, <code>mp4</code> and about fifty more. The docs are blunt about the rest: "The Cloudflare CDN does not cache HTML or JSON by default."</p>

<p>Even a static file is skipped when the request isn't a <code>GET</code>, when the response has a <code>Set-Cookie</code> header, or when <code>Cache-Control</code> says <code>private</code>, <code>no-store</code>, <code>no-cache</code> or <code>max-age=0</code>.</p>

<figure><img src="/blog-assets/what-to-cache-at-the-cloudflare-edge/diagram-will-it-cache.jpg" alt="Flowchart of four checks Cloudflare makes in order. 1: is it a GET, if not it is DYNAMIC. 2: is the URL eligible by file extension or a Cache Rule, if not it is DYNAMIC. 3: does the response have a Set-Cookie header, if yes it is a MISS every time because the cookie is kept and nothing is stored. 4: does Cache-Control say private, no-store, no-cache or max-age=0, if yes it is BYPASS. If all four pass, the response is stored: a MISS once, then HIT at about 0.04 seconds instead of 0.8 seconds from the origin." width="1600" height="900" loading="lazy" decoding="async"><figcaption>The four checks, in order. Fail the first two and Cloudflare never considers the response. Fail the last two and it sees the response but won't store it.</figcaption></figure>

<p>That second condition is the one that catches everyone. Laravel sets a session cookie and an XSRF cookie on every page response. Plenty of Rails, Django and Express apps do the same through their session or CSRF setup. WordPress usually doesn't for anonymous readers, but some plugins do, and it always does once someone signs in. Put that site behind Cloudflare and add a Cache Rule that marks the HTML "Eligible for cache," and nothing changes. Per <a href="https://developers.cloudflare.com/cache/concepts/cache-behavior/" target="_blank" rel="noopener noreferrer">Cloudflare's docs on <code>Set-Cookie</code></a>, with that setting a response that carries a cookie keeps its cookie and isn't stored, so every request is a <code>MISS</code> and goes to your origin. That's why so many sites behind Cloudflare feel uncached. Their images are cached. Their pages aren't.</p>

<p>Here is that logic, ready to poke at. Pick what the origin sends, send a few requests, and skip the clock ahead. Try the cookie scenario first.</p>

<div data-blog-activity="edge-cache"></div>

<p>Look at <code>cf-cache-status</code> on one of your HTML pages. If it says <code>DYNAMIC</code>, Cloudflare didn't consider it cacheable at all.</p>

<h2>Hashed JS and CSS: cache forever, on your own host</h2>

<p>A file called <code>app-4f9c2a1b.js</code> can never change. If its content changes, its name changes. That makes it the safest thing on your site to cache: a year, marked <code>immutable</code>, so browsers don't even ask whether it's fresh.</p>

<p>On harun.dev the web server sets that header only on build files that actually exist on this release. It's Caddy (FrankenPHP), and this is the block from my Caddyfile:</p>

<pre><code class="language-text"># Only existing, content-hashed build assets get immutable caching.
# Missing assets and Laravel responses must not inherit this policy.
@versionedAssets {
    path /build/assets/*
    file
}
header @versionedAssets Cache-Control &quot;public, max-age=31536000, immutable&quot;

# A chunk from the previous release (open tab, crawler mid-deploy) is gone from this
# container but kept on R2 for 30 days by the deploy workflow.
@missingAssets {
    path /build/assets/*
    not file
}
redir @missingAssets {$CDN_ASSET_URL:https://cdn.harun.dev}{uri} 302</code></pre>

<p>The <code>file</code> matcher matters. Without it, a request for a missing chunk falls through to the app, gets a 404 page, and that 404 inherits a one-year <code>immutable</code> header. Browsers read that as "never ask again," so one bad request during a deploy could pin a 404 for a year.</p>

<p>The second block handles the other side of a deploy. Someone with a tab open from the last release clicks a link, and their old JavaScript asks for a chunk the new container doesn't have. Instead of a 404, they get a redirect to the copy on the CDN bucket. The deploy deletes old build files from the bucket after 30 days, so it doesn't grow forever.</p>

<p>Now the July lesson. In Laravel, <code>ASSET_URL</code> rewrites every <code>asset()</code> and <code>@vite</code> URL to another host, so my setup was asking the CDN for files that only the container knew about. Now <code>ASSET_URL</code> stays empty on Railway, Vite's JS and CSS load from <code>harun.dev/build</code>, and the helper that rewrites media URLs to the CDN skips anything under <code>build/</code>. Media got its own CDN default later, without touching <code>ASSET_URL</code>.</p>

<p>This isn't a Laravel problem. Next.js has <a href="https://nextjs.org/docs/app/api-reference/config/next-config-js/assetPrefix" target="_blank" rel="noopener noreferrer"><code>assetPrefix</code></a>, Rails has <a href="https://guides.rubyonrails.org/asset_pipeline.html" target="_blank" rel="noopener noreferrer"><code>config.asset_host</code></a>, and any setup that builds twice can hit the same trap. Both docs tell you to point the CDN's origin at your own app, so the CDN pulls each file from the server that rendered the page and the hashes always match. A CDN that gets its files from a separate build upload is the version that breaks. The safe rule for any stack: hashed assets come from the same deploy that renders the HTML that names them. Cloudflare caches them at the edge anyway, since <code>js</code> and <code>css</code> are on its default list.</p>

<h2>Images and media: a separate CDN host</h2>

<p>Media is different. Blog covers, screenshots, fonts and case study images don't have hashed names. I keep their file names stable so post frontmatter and old links keep working. And they don't need to match a build, so they can live anywhere.</p>

<p>Mine live in a Cloudflare R2 bucket behind <code>cdn.harun.dev</code>. On every merge to <code>main</code>, a GitHub Actions workflow syncs <code>public/fonts</code>, <code>public/images</code>, <code>public/blog-assets</code>, <code>public/service-assets</code> and <code>public/case-studies-assets</code> to the bucket. Because the names are stable, a replaced image keeps its old URL, so the workflow purges the cache right after the sync. Only by prefix, and only on the CDN host:</p>

<pre><code class="language-bash">curl -sS -X POST &quot;https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/purge_cache&quot; \
  -H &quot;Authorization: Bearer $CLOUDFLARE_API_TOKEN&quot; \
  -H &quot;Content-Type: application/json&quot; \
  --data '{&quot;prefixes&quot;:[&quot;cdn.harun.dev/build&quot;,&quot;cdn.harun.dev/fonts&quot;,&quot;cdn.harun.dev/images&quot;,&quot;cdn.harun.dev/blog-assets&quot;,&quot;cdn.harun.dev/service-assets&quot;,&quot;cdn.harun.dev/case-studies-assets&quot;]}'</code></pre>

<p>If the prefix purge fails, the workflow falls back to purging the CDN hostname. It never sends <code>purge_everything</code>. That empties the cache for every host in the zone, including all the HTML I'm about to cache, for no gain on files that didn't change. Prefix, hostname and single-URL purge work on every plan, Free included, per Cloudflare's <a href="https://developers.cloudflare.com/cache/how-to/purge-cache/" target="_blank" rel="noopener noreferrer">purge docs</a>. Free allows 5 prefix or hostname purges a minute, so batch prefixes into one call.</p>

<p>One catch: a purge clears Cloudflare's copy, not your visitors' browsers. My CDN host sends <code>cache-control: public, max-age=31536000, immutable</code> on images, and that's right for a hashed file but dangerous for a stable name. When I replaced the cover image on my WAF post, readers who'd already loaded the old one kept it. The fix was to serve the new image under a new file name. If an image changes, rename it, because no purge will reach a browser.</p>

<h2>Public HTML: the part that actually makes a site fast</h2>

<p>This is the big one, and it takes three pieces that only work together: a Cache Rule in Cloudflare, an origin that stops setting cookies for anonymous visitors, and a purge plan.</p>

<figure><img src="/blog-assets/what-to-cache-at-the-cloudflare-edge/diagram-public-html.jpg" alt="Diagram of the three pieces for caching public HTML. An anonymous visitor with no cookie reaches the Cloudflare edge, where piece 1, the Cache Rule, matches GET requests on allowlisted paths and skips requests with the session cookie, a remember_ cookie or an x-inertia header. On a MISS, which takes about 0.8 seconds, the request goes to the origin, where piece 2, the middleware, drops Set-Cookie and sends public with s-maxage 3600. The response is stored at the edge and later requests are HITs in about 0.04 seconds. A signed-in visitor with the session cookie is skipped by the rule and gets a private page from the origin. Piece 3 is purging: the deploy purges page prefixes and changes purge exact URLs, never purge_everything." width="1600" height="900" loading="lazy" decoding="async"><figcaption>Each piece covers a hole in the other two. The rule keeps signed-in visitors out, the middleware makes anonymous responses storable, and purging keeps the copy honest.</figcaption></figure>

<h3>Piece 1: the Cache Rule</h3>

<p>I created it in the dashboard, under Caching, then Cache Rules. It's called "Cache anonymous public HTML" and it's been live since December 4.</p>

<table>
  <thead>
    <tr><th>Setting</th><th>Value</th></tr>
  </thead>
  <tbody>
    <tr><td>Match</td><td><code>GET</code> on my main hostname, for an allowlist of paths: <code>/</code>, <code>/about</code>, <code>/blog</code> and <code>/blog/*</code>, <code>/services/*</code>, the feeds and crawler files, and a few more</td></tr>
    <tr><td>Don't match when</td><td>The request has the session cookie, any cookie starting with <code>remember_</code>, or an <code>x-inertia</code> header</td></tr>
    <tr><td>Cache eligibility</td><td>Eligible for cache</td></tr>
    <tr><td>Edge TTL</td><td>Use cache-control header if present, bypass cache if not</td></tr>
    <tr><td>Browser TTL</td><td>Respect origin</td></tr>
    <tr><td>Cache key</td><td>Default</td></tr>
  </tbody>
</table>

<p>Every line is there for a reason.</p>

<p><strong>The cookie conditions</strong> keep signed-in people out. A visitor with a session might see their avatar, a draft, or an admin menu in the page. That HTML can never be shared. Laravel's "remember me" cookie can outlive the session, so I skip on it too. On WordPress the cookie to look for starts with <code>wordpress_logged_in_</code>. Whatever your stack, find the cookie that means "this person is signed in" and skip on it.</p>

<p><strong>The header condition</strong> is for client-side navigation. My frontend uses Inertia. When you click a link, it asks the same URL for a JSON page object instead of HTML, and marks the request with <code>X-Inertia</code>. Same URL, different body. If Cloudflare cached one, the next visitor could get the other. Next.js, Turbo and htmx all have their own version of this. Check what your router sends and skip on it.</p>

<p><strong>Edge TTL: bypass if no header.</strong> The rule makes pages eligible, but the origin decides how long. A page that sends no <code>Cache-Control</code> isn't cached at all. That makes the origin the single place that says "this is public," which is the safe way round. A rule that's broader than the origin's list is harmless.</p>

<p>I also don't use the "Ignore cache-control header and use this TTL" option for HTML. Per the same <a href="https://developers.cloudflare.com/cache/concepts/cache-behavior/" target="_blank" rel="noopener noreferrer"><code>Set-Cookie</code> docs</a>, with that option on, Cloudflare removes the <code>Set-Cookie</code> header and caches the response. A page meant for one signed-in visitor could then be stored and served to everyone.</p>

<p><strong>Browser TTL: Respect origin.</strong> This is the setting I'd tell anyone to check first. Cloudflare's default <a href="https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/" target="_blank" rel="noopener noreferrer">Browser Cache TTL is 4 hours</a> on every plan, and when the origin sends a lower <code>max-age</code>, Cloudflare overrides it. My HTML says <code>max-age=0</code> so browsers always come back to the edge. With the zone default in place, Cloudflare would rewrite that to 4 hours, and a reader would keep a stale page in their own browser for 4 hours, where no purge can reach it. Respect origin leaves my header alone.</p>

<p><strong>Default cache key.</strong> The default key includes the full query string, so <code>/blog?utm_source=x</code> and <code>/blog</code> are two cache entries. That's slightly wasteful and never wrong. The origin side, below, decides which query strings are allowed to be public at all.</p>

<h3>Piece 2: stop setting cookies for anonymous visitors</h3>

<p>Without this, the rule does nothing, because every response still has <code>Set-Cookie</code>. In Laravel I do it with a middleware. Here's a simplified version of mine:</p>

<pre><code class="language-php">&lt;?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// Simplified. The real one has more paths and a third tier for feeds.
class HrrCacheAnonymousPages
{
    private const STATIC_PATHS = '#^(?:about|privacy|terms|services(?:/[a-z0-9-]+)?)$#';
    private const LIVE_PATHS = '#^(?:|blog(?:/[a-z0-9-]+)?)$#';
    private const TRACKING = '/^(?:utm_[a-z0-9_]+|fbclid|gclid)$/';

    public function handle(Request $request, Closure $next): Response
    {
        $policy = $this-&gt;policyFor($request);

        if ($policy === null) {
            return $next($request);
        }

        // Keep the session in memory: no cookie, no database row per anonymous hit.
        config(['session.driver' =&gt; 'array']);

        $response = $next($request);

        // Defensive: if anything authenticated this request, leave it private.
        if ($request-&gt;user() !== null) {
            return $response;
        }

        foreach ($response-&gt;headers-&gt;getCookies() as $cookie) {
            $response-&gt;headers-&gt;removeCookie($cookie-&gt;getName(), $cookie-&gt;getPath(), $cookie-&gt;getDomain());
        }

        // A route sets this attribute when its page depends on who is asking.
        if ($response-&gt;getStatusCode() === 200 &amp;&amp; $request-&gt;attributes-&gt;get('hrr.varies') !== true) {
            $response-&gt;headers-&gt;set('Cache-Control', $policy);
        }

        return $response;
    }

    private function policyFor(Request $request): ?string
    {
        $cookies = array_keys($request-&gt;cookies-&gt;all());

        if (in_array(config('session.cookie'), $cookies, true)
            || array_filter($cookies, fn ($name) =&gt; str_starts_with($name, 'remember_')) !== []) {
            return null;
        }

        if (! $request-&gt;isMethod('GET') || $request-&gt;headers-&gt;has('X-Inertia')) {
            return null;
        }

        // Any query parameter that isn't tracking could change the page: stay private.
        if (array_filter(array_keys($request-&gt;query()), fn ($key) =&gt; ! preg_match(self::TRACKING, $key)) !== []) {
            return null;
        }

        $path = trim($request-&gt;path(), '/');

        return match (true) {
            preg_match(self::STATIC_PATHS, $path) === 1 =&gt; 'public, max-age=0, s-maxage=604800, stale-while-revalidate=604800',
            preg_match(self::LIVE_PATHS, $path) === 1 =&gt; 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
            default =&gt; null,
        };
    }
}</code></pre>

<p>Three things in there are easy to get wrong.</p>

<p>First, it only touches visitors who arrive with no session cookie at all. Anyone who already has one is left completely alone. The cookie check happens in both places, the Cache Rule and the middleware, on purpose.</p>

<p>Second, it only marks <code>200</code> responses public. A 404 or a redirect keeps its normal headers.</p>

<p>Third, the headers. <code>s-maxage</code> is for shared caches like Cloudflare. <code>max-age=0</code> is for the browser. So the edge keeps the page and the browser checks back every time, which costs about one round trip to the nearest Cloudflare location. <code>stale-while-revalidate</code> lets the edge serve the old copy for a moment while it fetches a new one, so the visitor who lands right after expiry doesn't pay for the miss.</p>

<p>Dropping the cookies has one side effect: forms. Laravel's CSRF protection needs an <code>XSRF-TOKEN</code> cookie before the first POST. So the frontend fetches one from <code>/sanctum/csrf-cookie</code> on the visitor's first <code>pointerdown</code>, <code>keydown</code>, <code>focusin</code> or <code>touchstart</code>, not on page load. Readers who only read never create a session. Anyone who starts typing in a form has the cookie long before they submit it.</p>

<p>The same idea works on any stack. The response for an anonymous <code>GET</code> on a public page must have no <code>Set-Cookie</code>, must send <code>Cache-Control</code> with <code>public</code> and <code>s-maxage</code>, and must not contain anything personal, including a CSRF token baked into the HTML. In WordPress, Rails or Express, that usually means finding which plugin or middleware writes a cookie on every request and stopping it for visitors who don't have one yet. Check the real response headers, not a settings page.</p>

<h3>Piece 3: lifetimes by what can change the page</h3>

<p>One lifetime for everything is either too short to help or too long to be correct. I sort pages by what can change them.</p>

<table>
  <thead>
    <tr><th>Tier</th><th>Pages</th><th>What changes them</th><th><code>Cache-Control</code></th></tr>
  </thead>
  <tbody>
    <tr><td>Static</td><td>About, products, privacy, terms, services, case studies</td><td>Only a deploy</td><td><code>public, max-age=0, s-maxage=604800, stale-while-revalidate=604800</code></td></tr>
    <tr><td>Live</td><td>Home, blog index and posts, slides, videos, roadmaps, bio</td><td>A scheduled post, a comment, a reaction, an admin edit</td><td><code>public, max-age=0, s-maxage=3600, stale-while-revalidate=86400</code></td></tr>
    <tr><td>Live, with runtime purge</td><td>Same</td><td>Same, but each change purges its URLs</td><td><code>public, max-age=0, s-maxage=86400, stale-while-revalidate=86400</code></td></tr>
  </tbody>
</table>

<p>A week is only safe for static pages because the deploy drops them. The last step of my deploy, after Railway reports the new web deployment live, purges the home page and the page prefixes on the main host. Not <code>/build</code>, not the CDN host, never everything. The order matters. If you purge before the new release is serving, the next visitor re-caches the old HTML for another week.</p>

<p>Live pages get an hour by default, or a day when the app holds a Cloudflare token that can only purge cache (Zone, Cache Purge, one zone). With it, saving a comment or a bio link queues the exact URLs that show it, and one purge call goes out at the end of the request. I use single-URL purges here, not prefixes, because the Free limit is 800 URLs a second against 5 prefix requests a minute. View counts are never purged, so a day is the most they lag. Keep that token narrow: my broad Cloudflare token never goes on the app servers.</p>

<h2>Feeds and crawler files</h2>

<p><code>/sitemap.xml</code>, <code>/robots.txt</code>, <code>/blog/feed.xml</code>, <code>/llms.txt</code> and <code>/llms-full.txt</code> are built from the same catalog as the blog, so they change when a post goes out. They get their own line:</p>

<pre><code class="language-text">Cache-Control: public, max-age=900, s-maxage=3600, stale-while-revalidate=86400</code></pre>

<p>One hour at the edge, 15 minutes in the client. Here a non-zero <code>max-age</code> is fine, since a feed reader that polls every few minutes doesn't need a fresh copy each time, and nobody's going to notice a 15-minute lag on a sitemap. When a new post goes public, the purge list for it includes the home page, <code>/blog</code>, the post, the feed, the sitemap and both <code>llms</code> files.</p>

<h2>What never to cache</h2>

<p>Everything above is opt-in by path. That's the safety model: nothing is public unless it's on the list, and nothing on the list is public for a visitor who might be signed in. These stay off the list for good.</p>

<p><strong>Logged-in pages.</strong> Dashboards, account pages, admin, anything behind auth. The cookie checks keep a signed-in visitor off cached pages, and these paths aren't on the allowlist in the first place.</p>

<p><strong>Pages that differ per visitor, even anonymous ones.</strong> This one's sneaky, because the URL looks public. My bio page is on the allowlist, but a bio link can have a country rule (read from Cloudflare's <code>Cf-Ipcountry</code> header) or an expiry date. A country rule means two visitors get two different pages from one URL. An expiry date has to take effect on time, not a day later. So if any link has either, the route sets a request attribute and the middleware leaves the response private. The page is cached only when it's the same for everyone. Any page that reads a geo header, an A/B cookie or the clock needs the same escape hatch.</p>

<p><strong>Authenticated API responses.</strong> Cloudflare doesn't cache JSON by default, and I don't cache any API responses at the edge on this site, so I have no numbers to share here. If you want to, be careful. A cached response that came from a request with an <code>Authorization</code> header or a session cookie can be served to someone else. At the very least, the rule has to skip any request with credentials, the origin has to send <code>private</code> on anything per-user, and you should test it with two different accounts before you trust it.</p>

<p><strong>Webhooks.</strong> They're POSTs, so Cloudflare won't cache them. The risk is the other edge feature: a WAF challenge can't be solved by a webhook sender, because it's a server. My challenge rules for general traffic exempt <code>/api/</code>, the webhook paths, feeds and the crawler files. I wrote that setup up in <a href="/blog/block-scanner-traffic-cloudflare-waf-rules">Block Scanner Traffic at the Edge With Cloudflare</a>.</p>

<p>Before the curl commands, the same list as a quiz: eight URLs modeled on my own site, each with one safe answer. Pick the longest lifetime that is still safe.</p>

<div data-blog-activity="cache-or-not"></div>

<h2>Proving it works</h2>

<p>Don't use <code>curl -I</code> for this. It sends a <code>HEAD</code> request. My Cache Rule matches <code>GET</code> only and my middleware ignores anything that isn't a <code>GET</code>, so a <code>HEAD</code> check shows <code>cf-cache-status: DYNAMIC</code> and a fresh <code>Set-Cookie</code> on a page that's cached for real visitors. I checked: that's exactly what mine returns. Send a real <code>GET</code> and throw the body away:</p>

<pre><code class="language-bash"># Run it twice. The first can say MISS or EXPIRED, the second should say HIT.
curl -s -o /dev/null -D - https://example.com/blog | grep -i -E '^(cf-cache-status|cache-control|set-cookie)'

# Time to first byte
curl -s -o /dev/null -w '%{time_starttransfer}\n' https://example.com/blog

# Same page with a query string that isn't tracking: private, so this is the origin's time
curl -s -o /dev/null -w '%{time_starttransfer}\n' &quot;https://example.com/blog?probe=$RANDOM&quot;

# With your REAL session cookie name it must not be a HIT
curl -s -o /dev/null -D - -H 'Cookie: YOUR_SESSION_COOKIE=test' https://example.com/blog | grep -i '^cf-cache-status'</code></pre>

<p>What you want on the second run: <code>cf-cache-status: HIT</code>, a <code>cache-control</code> line with <code>s-maxage</code>, and no <code>set-cookie</code> line at all. If you see <code>DYNAMIC</code>, the rule didn't match. If you see <code>MISS</code> every time, look for a stray cookie, because that's the <code>Set-Cookie</code> behavior from earlier. <code>BYPASS</code> usually means the origin sent <code>private</code> or no <code>Cache-Control</code> at all.</p>

<p>On my site, from my laptop today, the first-byte time on a cached page was about 0.04 seconds. The probe with a query string, which skips the cache and goes to the origin, took about 0.8 seconds. When I first measured it in early December, the origin took about 0.4 seconds, so treat those as what I saw on one site, not a benchmark. A 10 to 20 times drop on the most-read pages is why I did all this, and those requests cost my server nothing.</p>

<p>Don't skip the last command, and don't make up a cookie name for it. I tried <code>hrr_session=test</code> against my own site and it came back <code>HIT</code>, because the rule only skips on the real session cookie's name. A test that passes with a fake name proves nothing. With the real one, you get <code>DYNAMIC</code> and a private response, which is the proof that a signed-in person will never see a page cached for somebody else.</p>

<h2>Audit your own setup against this post (for you or your AI agent)</h2>

<p>You can paste this URL into an AI agent and ask it to check your site. The checklist below is written for that. Every check has an ID, a read-only test and a pass condition, so the agent doesn't have to guess what "correct" means. A person with a terminal can run the same checks. The checks are about behavior, not about Laravel: names like <code>/build/assets</code> are mine, so swap in your own.</p>

<p>A prompt you can paste, after filling in the angle brackets:</p>

<pre><code class="language-text">Read https://harun.dev/blog/what-to-cache-at-the-cloudflare-edge and audit my site against the checklist in its "Audit your own setup" section.

My site: &lt;https://example.com&gt;
Stack and host: &lt;framework, web server, where it runs&gt;
Session cookie name: &lt;the real name, for example laravel_session&gt;
Public pages to test: &lt;3 or 4 paths&gt;
A hashed asset URL from one of those pages: &lt;URL&gt;
A page that must never be cached: &lt;path&gt;

Rules: read-only. Use GET requests with curl and read my config files. Do not change any Cloudflare setting, do not purge anything, do not use a real person's login, and send no more than 30 requests in total. Never use HEAD (curl -I) for the cache checks.
For each check return PASS, FAIL or CANNOT CHECK with the exact header values you saw. If you could not see the Cloudflare dashboard or my config, say CANNOT CHECK. Do not guess PASS.
Then list the fixes, lowest risk first, and wait for my approval before changing anything.</code></pre>

<table>
  <thead>
    <tr><th>ID</th><th>Check</th><th>How to test</th><th>Pass</th><th>If it fails</th></tr>
  </thead>
  <tbody>
    <tr><td>C1</td><td>Hashed assets are cached for a year</td><td>GET one built JS or CSS file whose name contains a content hash</td><td><code>cache-control</code> has <code>max-age=31536000</code> or more and <code>immutable</code></td><td>Add a long <code>immutable</code> header, only for files whose names change with their content</td></tr>
    <tr><td>C2</td><td>A missing asset doesn't inherit that header</td><td>GET a hashed-looking URL that doesn't exist, such as <code>/build/assets/nope-12345.js</code></td><td>404 or a redirect, and no <code>immutable</code> in <code>cache-control</code></td><td>Scope the long header to files that exist (the <code>file</code> matcher in the Caddy block above)</td></tr>
    <tr><td>C3</td><td>Every asset the HTML names exists</td><td>List every script and stylesheet URL in the HTML of a public page, then GET each one</td><td>All return 200</td><td>The assets come from a different build than the HTML. Serve them from the deploy that renders the page</td></tr>
    <tr><td>C4</td><td>Media is cached and gets a new name when it changes</td><td>GET one image twice. Then read the deploy or upload process</td><td>Second GET has <code>cf-cache-status: HIT</code> and a long <code>cache-control</code>. Replaced images are renamed, not overwritten</td><td>Fix the cache rule, and rename changed files, because a purge can't reach browsers</td></tr>
    <tr><td>C5</td><td>Public HTML is cached and cookieless</td><td>GET a public page twice and read <code>cf-cache-status</code>, <code>cache-control</code> and <code>set-cookie</code> on the second response</td><td><code>HIT</code>, <code>public</code> and <code>s-maxage</code> in <code>cache-control</code>, and no <code>set-cookie</code></td><td><code>DYNAMIC</code>: the rule isn't matching. <code>MISS</code> every time: a cookie is being set. <code>BYPASS</code>: the origin sends <code>private</code> or no <code>Cache-Control</code></td></tr>
    <tr><td>C6</td><td>Browsers revalidate HTML</td><td>Read <code>cache-control</code> on the same response</td><td><code>max-age</code> is what your origin sends (<code>0</code> in my case), not <code>14400</code></td><td>Set Browser Cache TTL to "Respect Existing Headers" in Cloudflare</td></tr>
    <tr><td>C7</td><td>Signed-in visitors skip the cache</td><td>GET a public page with a cookie named exactly like your real session cookie, any value</td><td><code>cf-cache-status</code> is not <code>HIT</code> and <code>cache-control</code> is not <code>public</code></td><td>Add the session cookie, and any remember-me cookie, to the rule's skip conditions and to the origin's logic. A made-up cookie name proves nothing</td></tr>
    <tr><td>C8</td><td>No Edge TTL override on HTML</td><td>Read the Cache Rule for HTML (dashboard, Terraform or API)</td><td>It uses the origin's <code>Cache-Control</code>. If it overrides the TTL, it also skips signed-in cookies and the app never renders per-user HTML without one</td><td>Switch to "Use cache-control header if present", because the override strips <code>Set-Cookie</code> and caches</td></tr>
    <tr><td>C9</td><td>Private pages and APIs stay private</td><td>With a dedicated test account, GET an account page and an authenticated API route</td><td><code>cache-control</code> has <code>private</code> or <code>no-store</code>, and the status is not <code>HIT</code></td><td>Send <code>private</code> from the origin for anything per-user, and keep those paths off the rule's list</td></tr>
    <tr><td>C10</td><td>Per-visitor public pages aren't shared</td><td>Search the code for pages that read a country header, an A/B cookie or the clock, then check their <code>cache-control</code></td><td>Those responses are <code>private</code>, or excluded from the rule</td><td>Mark them private, as the bio page does when a link has a country rule</td></tr>
    <tr><td>C11</td><td>Feeds and crawler files are cached briefly</td><td>GET <code>/sitemap.xml</code>, <code>/robots.txt</code> and your feed twice</td><td>Second GET is <code>HIT</code>, and <code>s-maxage</code> is a day or less</td><td>Add a short <code>s-maxage</code> and purge them when a post goes out</td></tr>
    <tr><td>C12</td><td>Purges are narrow</td><td>Search CI, deploy scripts and app code for <code>purge_everything</code>. Check the token's permissions if you can</td><td>No <code>purge_everything</code>. Deploys purge by prefix, host or URL. Any token on app servers is limited to Cache Purge on one zone</td><td>Purge by prefix or URL, and move the broad token off the servers</td></tr>
  </tbody>
</table>

<p>Read <code>cf-cache-status</code> like this: <code>HIT</code> was served from Cloudflare's cache, <code>MISS</code> wasn't there yet or couldn't be stored, <code>EXPIRED</code> was there but stale, <code>DYNAMIC</code> wasn't treated as cacheable at all, and <code>BYPASS</code> was deliberately skipped. Run each cache check twice, because the first request fills the cache.</p>

<p>For comparison, this is what a passing C5 and C7 look like on my site, from a real run on the day I wrote this:</p>

<pre><code class="language-text"># C5: second GET of a public page
cf-cache-status: HIT
cache-control: max-age=0, public, s-maxage=3600, stale-while-revalidate=86400
(no set-cookie line)

# C7: same page with my real session cookie name
cf-cache-status: DYNAMIC
cache-control: no-cache, private</code></pre>

<p>A few rules keep the audit honest. An agent should report <code>CANNOT CHECK</code> for anything it can't see, never <code>PASS</code>. It shouldn't change settings, purge, or send a real person's cookies or tokens. It shouldn't hammer your site, since a handful of requests is enough. And it should treat the fixes as a proposal for you to approve, because a wrong cache rule on a live site is how a page meant for one person ends up shown to another.</p>

<p>Hope you enjoyed this one. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
