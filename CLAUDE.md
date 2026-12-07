# CLAUDE.md

Project-specific notes for Claude Code sessions working in this repo.

## Shipping

Done means shipped: open a PR, self-review the diff, get CI green, merge to `main`, then
wait for the "Build and Sync Assets to R2" deploy to finish and confirm it. Don't stop at
"PR opened" or ask before merging. Stop and report only if CI or the deploy fails.

## Secrets

Local secrets live in this repo under `.secrets/` (same flat layout as
cloudploy-workspace):

```
.secrets/cloudflare.env          # real values — never committed
.secrets/cloudflare.env.example  # template — committed
.secrets/github.env
.secrets/github.env.example
…
```

`.gitignore` tracks only `.secrets/*.example`. Fill in the matching `.env`
files in place. After a clean checkout, agents can seed missing `.env` files
from examples with `./scripts/link-secrets.sh`.

## Infra (Railway + Cloudflare)

- **Railway's `preDeployCommand` runs in a separate, ephemeral container from the actual runtime instance.** Files written there (e.g. a downloaded database) do NOT persist to the serving container's filesystem unless a Railway volume is attached to the service. Don't assume a predeploy write is visible at runtime.
- **`web` and `scheduler` are separate Railway services with no shared volume.** A file downloaded or written on one is invisible to the other. There is no production queue-worker service.
- **Consultation owner mail is `config('mail.owner')` (`MAIL_TO_ADDRESS`).** Never add Laravel's `mail.to` key. That setting is a global always-to and sends customer mail to the owner. Customer approve/decline notes, the internal-note placement, and the wordmark header are in `AGENTS.md`.
- **Only `harun.dev` (Cloudflare-proxied) should be a public route to `web`.** The Railway-generated `*.up.railway.app` domain bypasses Cloudflare entirely and must stay removed (service → Settings → Networking) — any code that trusts a Cloudflare-only header (`Cf-Ipcountry`, etc.) depends on this staying true.
- **Auth is passwordless** (Google, GitHub, Turnstile-gated magic link, optional passkeys). There is no password login. Turnstile keys live in `.secrets/cloudflare.env` (`TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`). The passkey RP ID and the Turnstile hostname check both use the host of `APP_URL`, so production `APP_URL` must stay exactly `https://harun.dev`. Until a user agrees to the Terms (`users.terms_accepted_at`), sign-in lands on `/welcome` (agree + optional passkey) and `EnsureTermsAccepted` sends any `auth` route there; public pages stay open.
- **All payments are GitHub Sponsors. Stripe is fully removed (code, tables, keys); never add Stripe back or build anything on it.** Webhook: `POST /github/sponsors/webhook` (HMAC secret `GITHUB_SPONSORS_WEBHOOK_SECRET` in `.secrets/github.env` and Railway `web`). Tier node ids go in `GITHUB_SPONSORS_TIER_{LIGHT,PRO,MAX,MONTHLY}` (+ `_URL`); an unmapped tier is a silent donation, no credit. Credits attach by GitHub numeric id, and credit bookings still need Harun's approval. `/admin/sponsorships` grants/revokes credits; revoke is the refund path (GitHub sends no refund event). Setup: `docs/checklists/github-sponsors-setup.md`.
- **Client IP comes from `CF-Connecting-IP`** (`TrustCloudflareClientIp`); `X-Forwarded-For` is not trusted, since any client can set it. Rate limits and Turnstile depend on this, so the origin must stay Cloudflare-only.
- **Visitor country comes from Cloudflare's `Cf-Ipcountry` request header** (`app/Services/CountryResolver.php`), not a local GeoIP database — Cloudflare resolves it free at the edge on every proxied request. Prefer this pattern for any future IP-geo need before reaching for a paid or self-hosted service.

## Claude Code auto-mode permission gate

The auto-mode classifier blocks these Railway/infra actions from Bash even after explicit user go-ahead in chat — don't retry in a loop, ask the user to do it manually (Railway dashboard or their own terminal):
- `railway ssh`
- `railway volume add` / `delete`
- `railway domain delete`
- `railway variable delete`
- `railway connect` (DB tunnel)

## Performance / CDN / SEO

- **Media CDN vs same-origin `/build`:** Serve images and blog/service/case-study
  assets from `https://cdn.harun.dev` (`CDN_ASSET_URL` / `VITE_ASSET_BASE_URL`,
  `App\Support\Cdn`, `getImageUrl()`). Keep Vite JS/CSS on **`harun.dev/build`**
  (leave Laravel `ASSET_URL` empty). Pointing `ASSET_URL` at the CDN caused a
  production hash mismatch / blank app — do not repeat. Details:
  `docs/cdn-image-usage.md`.
- **Deploy cache purge:** GHA syncs `build`/`fonts`/`images`/`blog-assets`/
  `service-assets`/`case-studies-assets` to R2, then purges **prefixes on
  `cdn.harun.dev` only**. Never restore `purge_everything` — it nukes HTML edge
  cache on `harun.dev` for no gain on hashed assets.
- **Public pages are server-rendered through an allowlist.** A new public page needs
  its route name in `Inertia::disableSsr` (`AppServiceProvider`) and its component in
  the page map in `resources/js/ssr.tsx`; miss either and the first response is an
  empty `#app` (roadmaps were, so Google left them "Discovered, not indexed"; fixed in
  #539). Logged-in users and drafts skip SSR. Title, description, canonical, OG and
  JSON-LD ship in the Blade first response regardless. Don't propose a Next rewrite.
- **`/blog` TTFB:** `BlogRepository` caches **metadata only** (~15 min,
  key `blog.repository.payload.meta1.*`). Full HTML is hydrated on demand via
  `withContent()` for post pages / `llms-full`. Index cards use canonical URLs
  for `shareUrl` (short `/s/...` links stay on post pages). View counts use one
  `blog.views.map.*` cache — do not reintroduce per-slug `Cache::put` storms on
  the index. With `CACHE_STORE=database`, a fat HTML blob in cache was the main
  `/blog` vs homepage gap.
- **Anonymous HTML is edge-cacheable (`CacheablePublicPage`).** For cookieless GETs on a short
  allowlist it drops the session/XSRF cookies and sends an edge lifetime by tier (below). The Cloudflare Cache Rule
  "Cache anonymous public HTML" has been live since 2026-12-04 (dashboard only; the API token cannot
  edit Cache Rules). It matches GET on `harun.dev` for `/`, `/about`, `/products`, `/raystack`,
  `/privacy`, `/terms`, `/services[/*]`, `/case-studies[/*]`, `/blog[/*]`, `/roadmaps[/*]` and skips the request when
  it has the `harun_r_rayhan_session` cookie, any `remember_` cookie or an `x-inertia` header. Edge TTL
  respects the origin Cache-Control (bypass if absent), **Browser TTL must stay "Respect origin TTL"**
  (otherwise Cloudflare rewrites `max-age=0` to the zone's 4 h and browsers keep stale HTML), and the
  cache key is the default (keeps the query string). Check with `curl -s -o /dev/null -D-` (a GET;
  `curl -I` sends HEAD, which the middleware deliberately ignores): `cf-cache-status: HIT`, TTFB ~0.04 s
  against ~0.4 s uncached. Rollback = disable the rule. Edits to the allowlist in `PATHS` need the
  rule's path list widened to match; the origin header alone decides what is public, so a rule that is
  broader than `PATHS` is harmless. Visitors get their XSRF cookie from `/sanctum/csrf-cookie` on first
  interaction (`lib/csrfCookie.ts`). Never add a page that renders per-visitor data to the allowlist.
- **Edge lifetimes are tiered by what can change the page.** Static pages (about, products, raystack,
  privacy, terms, services, case studies, roadmaps) change only with a deploy: `s-maxage` one week.
  Live pages (home, blog index and posts, slides, videos) can change between deploys (scheduled post,
  comment, admin media edit): one hour. Feeds and crawler files (`/blog/feed.xml`,
  `/case-studies/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`) are cookieless
  with one hour at the edge and 15 minutes in the client. All send `stale-while-revalidate`. Browsers
  always get `max-age=0` for HTML. `/bio` stays uncached: it varies by visitor country.
- **The deploy purges the cached pages.** The last step of the `activate` job, after Railway reports the
  new `web` deployment live, purges `https://harun.dev/` and the page prefixes on `harun.dev` (not
  `/build`, not the CDN host, never `purge_everything`). A new public path needs three edits: the tier
  regex in `CacheablePublicPage`, the prefix list in `deploy.yml`, and the Cache Rule's path list. A page
  that a non-deploy event can change belongs in the live tier unless that event also purges it. There
  is no runtime purge: Railway has no Cloudflare token.
- **Security while speeding up:** Only rewrite public media paths; do not move
  secrets, sessions, or `/build` onto the CDN; do not weaken auth/CSP for speed.

## Blog

- **Weekly topic shortlist** lives outside this repo at
  `~/Code/blog-writer/output/weekly-shortlist-YYYY-MM-DD.md`. When asked what
  to post, show the scored top 10 with a one-line angle each, wait for a
  number, then draft. Don't default-pick and write in the same turn. Details
  are in `.claude/agents/blog-writer.md`.
- **Check a post before its PR:** `php artisan blog:check {slug}` (no slug = every post still marked
  `draft: true`, `--all` = whole catalog). It fails on a past `publishedAt` on a draft, a missing cover or
  image file, closing links that are missing or not new-tab, an em dash, and a figure with no registered
  id or GIF fallback. PHPUnit runs `blog:check --all --ci` on the real catalog, so a post that breaks a
  rule fails the PR. `--ci` lets a draft wait for its cover and figure GIFs; a published post may not.
- **Post closing:** always link X and the bio in new tabs
  (`https://x.com/harundotdev`, `https://harun.dev/bio`, both with
  `target="_blank"` `rel="noopener noreferrer"`). Rule file:
  `.cursor/rules/blog-post-closing.mdc`.
- **Draft `publishedAt` stays in the future.** `blog:publish-scheduled` publishes every
  draft that is already due, and CI runs that command on the real catalog. A past timestamp
  rewrites the file during PHPUnit and can block the Railway release. Set the real timestamp
  only when publishing.
- **Catalog cache is keyed per deploy.** `BlogRepository::cacheKey()` adds a fingerprint of
  the post files' names, mtimes and sizes, so a deploy that adds or edits a post reads a new
  `blog.repository.payload.meta4.*` row at once instead of the old one for ~15 minutes.
  Admin-calendar schedules are read live from the DB, not from this cache. Do not purge all
  of Cloudflare to bust it.
- **Post headings get ids on the server.** `BlogRepository::toPostPagePayload()` adds a slug id to every
  `<h2>`/`<h3>` (an id written in the post is kept) and sends the list as `headings`. The page uses it for
  the "In this article" menu (3+ `<h2>`), the `#` section links and deep links. Medium's importer
  (Embedly) gets neither. Don't write heading ids in posts unless a link depends on one.
- **HTML tables in posts are supported.** `resources/js/Pages/Blog/Post.tsx`
  styles `<table>` (borders, padding, zebra rows, horizontal scroll shell).
  Prefer a real table over a smashed plain-text comparison.
- **Cross-posting** (`blog:crosspost`, hourly in `routes/console.php`): sends public posts
  that are 3-7 days old (`--delay-days`, `--within-days`), oldest first, at most one per platform
  every 3 days (`--gap-days`), to dev.to (default; Hashnode is opt-in via `--to=devto,hashnode`) with `canonical_url` back to harun.dev. daily.dev can't be posted to (no API, rejects personal blogs) but ingests dev.to. `blog:ping` (every minute) announces each new post once, as soon as its page returns 200 (scheduled and deploy-published alike): IndexNow + WebSub ping, plus a Bluesky link card and a Mastodon post (no delay/gap rules; each channel has its own ledger row and retries every minute on failure). Keys: `.secrets/bluesky.env`, `.secrets/mastodon.env`; channel skipped when missing. Keys
  in `.secrets/devto.env` / `.secrets/hashnode.env` (platform skipped when missing). Ledger:
  `blog_crossposts`. Hashnode has no draft path (drafts can't carry the canonical), so it
  always publishes. Its API needs a Pro plan on the publication (otherwise `gql.hashnode.com`
  301s to a docs page, and the command fails). React figures can't run there: each becomes a demo link plus
  `public/blog-assets/{slug}/activity-{id}[-{algorithm}].gif`. Regenerate GIFs with
  `node scripts/capture-activity-gifs.mjs <slug>` (local server, admin login for drafts).
  Commit new GIFs before the post goes public so the R2 sync has them.
- **Medium** has no publish API. Admins see a panel under each post (`mediumAdmin` prop, `admin.posts.medium`) to open Medium's importer and record the story URL in `blog_crossposts` (platform `medium`). Manual steps: `docs/checklists/blog-distribution.md`.
- **Frontend / media after merge** ship via the GitHub Action
  "Build and Sync Assets to R2". That workflow syncs assets, purges CDN prefixes
  only, waits for the main-branch PR checks on the same commit, then deploys
  Railway `web` and `scheduler`. A failed main check blocks activation even
  when the pull request checks were already green.
