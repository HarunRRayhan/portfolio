---
title: "What to Cache at the Cloudflare Edge, and What Never to Cache"
seoTitle: "What to Cache at the Cloudflare Edge (and What Not To)"
slug: "what-to-cache-at-the-cloudflare-edge"
brief: "Cloudflare doesn't cache your HTML by default, and the session cookie most frameworks set on every page keeps it that way. Here's what I cache at the edge, for how long, what I never cache, and the curl checks that prove it works."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "79d4140c16da3722b5eaa3c7da6b35c5"
readTimeInMinutes: 13
coverImageUrl: "/blog-assets/what-to-cache-at-the-cloudflare-edge/cover.jpg"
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

<p>That second condition is the one that catches everyone. Laravel sets a session cookie and an XSRF cookie on every page response. Plenty of Rails, Django and Express apps do the same through their session or CSRF setup. WordPress usually doesn't for anonymous readers, but some plugins do, and it always does once someone signs in. Put that site behind Cloudflare and add a Cache Rule that marks the HTML "Eligible for cache," and nothing changes. Per <a href="https://developers.cloudflare.com/cache/concepts/cache-behavior/" target="_blank" rel="noopener noreferrer">Cloudflare's docs on <code>Set-Cookie</code></a>, with that setting a response that carries a cookie keeps its cookie and isn't stored, so every request is a <code>MISS</code> and goes to your origin. That's why so many sites behind Cloudflare feel uncached. Their images are cached. Their pages aren't.</p>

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

<p>Hope you enjoyed this one. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
