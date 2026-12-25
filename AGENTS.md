# Project rules

## Secrets and production

- Check `/Users/rayhan/Code/harundev/.secrets` before work involving credentials, integrations, or deployment.
- Read secrets only into environment variables. Never print, paste, or commit secret values.
- Production services are `web`, `scheduler`, and shared PostgreSQL. Run migrations through `railway.web.json`'s `preDeployCommand`.
- Railway operations use `RAILWAY_PROJECT_TOKEN` and `RAILWAY_PROJECT_ID` from `.secrets/railway.env`; do not request account login when the project token is available.
- Authenticate Railway GraphQL requests with a project token using the `Project-Access-Token` header. `Authorization: Bearer` is for account or workspace tokens.

## Newsletter

- The weekly newsletter runs automatically on Tuesday at 11:00 `America/New_York`. Do not add a `NEWSLETTER_ENABLED` switch. Send only when a post was published in the preceding seven days, and keep one campaign per week.
- Railway service variables override code defaults. Before calling a newsletter release live, check the actual schedule and mail variables on both `web` and `scheduler`, their latest deployment status, and the public image URLs used by the email.

## Consultation behavior

- Use `/consultation` as the canonical public booking page and navigation label `Consultation`. Redirect GET requests for `/book`, `/booking`, and `/consultations` to `/consultation`, preserving query parameters; keep existing `/book` submission and availability endpoints unless intentionally migrated.
- Persist booking timestamps in UTC. The owner schedule timezone is `Asia/Dhaka` unless explicitly changed in admin settings.
- Public availability is grouped by the visitor-selected timezone. Default the picker to the visitor's browser timezone and show the IANA name with its UTC offset.
- Google Calendar busy periods must block public slots and be checked again during booking validation. Events explicitly marked Free remain available.
- The booking form keeps coupon codes out of the visible UI. Accept coupon links through the `coupon` or `coupon_code` query parameter.
- Company name is optional and must remain nullable for existing bookings.
- The launch promotion is `$100` off for the first `1,001` booking requests. Keep the count in `consultation_booking_promotion_claimed_count` and do not reset it manually.
- Customer consultation mail goes to the booking's `client_email`. Admin alerts and the contact form go to `config('mail.owner')`, which reads `MAIL_TO_ADDRESS` and `MAIL_TO_NAME`. Never add a `to` key in `config/mail.php`. Laravel treats `mail.to` as a global always-to: it rewrites every recipient and display name, and drops cc/bcc. `Mail::fake()` does not reproduce that redirect. Assert recipients on the array transport's Symfony envelope.
- Approve and decline may include a customer message. Store it on `consultation_bookings.client_message`, separate from `admin_note`, and send it in that same request. In the admin review form the message field sits above Approve and Decline, and the internal note sits directly under those buttons. Customer emails show the message immediately after the greeting and never include the internal note.
- The consultation mail header is the bio photo `public/images/brand/harun-logo-email.png` (rounded-square PNG, 72px), served with `App\Support\Cdn`. Do not put Laravel's `logo` class on that image; the default mail CSS forces `.logo` to 75×75. The newsletter uses the same file.

## Verification

- Run the relevant PHPUnit tests and `npm run build` before shipping. `npm run check` runs the PR checks in CI order; `npm run check:quick` is typecheck and PHPUnit only. CI fails on PHP formatting, so run `vendor/bin/pint` (or `vendor/bin/pint --dirty`) before pushing PHP changes. CI also runs `npm run lint` (ESLint: unused imports and variables, rules of hooks, hook dependencies); `npx eslint resources/js --fix` removes unused imports. CI also runs `npm run format:check` (Prettier: no semicolons, 2 spaces, single quotes, 120 columns); run `npm run format` before pushing TypeScript changes. `npm install`/`npm ci` points git at `.githooks/`, whose pre-commit hook runs the same three checks on staged files (Pint only when PHP 8.4/8.5 and `vendor/` are present).
- Use the `local-verify` skill for real browser checks. Keep browser checks read-only when verifying production.
- Worktree `.env` files may link to the main checkout. Do not edit or swap them for local checks; use process environment overrides and an isolated database copy. Keep preview `APP_ENV`, `APP_KEY`, `MAIL_MAILER`, and `DB_DATABASE` on that process only. `phpunit.xml` sets those names in both `<env force="true">` and `<server>`, because Laravel reads `$_SERVER` before `$_ENV` and a shell export would otherwise survive the env entry.
- Frontend releases need separate checks for Railway `web` and `scheduler`, the GitHub asset-sync workflow, and the live response. CI build variables can change asset hashes; verify the hash from the published manifest or workflow rather than assuming a local hash will be served.

## Products catalog

- Keep product order: CloudPloy, SkaleAgents, Toolblip, Crontinel, Appnary, Amazing Plugins, RayStack. RayStack's primary site is the internal `/raystack` page, so its card opens in the same tab.
- Each product card links only to its primary product website. Do not add GitHub, Laravel package, or WordPress.org links to the cards; this does not change the shared footer's social links.
- Keep the illustrated covers, category filters, search, and empty-result reset. Account for the fixed navigation when checking the page's top spacing on mobile and desktop.
- Railway and R2 can publish different valid bundle hashes. Compare live HTML against the origin manifest, and verify the CDN manifest/bundle against the asset-sync workflow separately.

## Admin dashboard

- Keep Overview, Posts, Bio page, Short links, Content, Consultations, and Account grouped in `AuthenticatedLayout.tsx`. General analytics belongs under Overview; post and bio analytics belong in their own sections.
- In the wide sidebar, groups start closed when no choice is saved and open on click. A click-opened group stays open across Inertia navigation and reloads until its heading is clicked again. In the narrow sidebar, flyouts open on hover or focus and remain temporary.
- When changing navigation state, check a child-link click, a full reload, explicit close, and the narrow flyout in an authenticated browser.

## Blog posts

- Close every post with linked X (`https://x.com/harundotdev`) and bio (`https://harun.dev/bio`), both `target="_blank"` `rel="noopener noreferrer"`. Do not leave bare X URLs. Details: `.cursor/rules/blog-post-closing.mdc`.
- The post catalog is file-backed in `resources/blog/posts`. Admin post pages read it through `BlogRepository`; they do not edit post files.
- `blog_post_views` stores cumulative counts per slug, not daily events. Label post analytics as all-time and do not derive a daily trend from `updated_at`.
- Keep draft test fixtures temporary and outside the shipped post catalog. When removing or changing catalog entries, invalidate the repository metadata cache so production does not retain stale drafts or titles.
- A shipped draft needs `publishedAt` later than now. `blog:publish-scheduled` publishes due drafts, and CI runs it against `resources/blog/posts`. After a catalog deploy, the database cache key `blog.repository.payload.meta4.*` can keep the previous draft or title for about 15 minutes.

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
- **Only `harun.dev` (Cloudflare-proxied) should be a public route to `web`.** The Railway-generated `*.up.railway.app` domain bypasses Cloudflare entirely and must stay removed (service → Settings → Networking) — any code that trusts a Cloudflare-only header (`Cf-Ipcountry`, etc.) depends on this staying true.
- **Auth is passwordless** (Google, GitHub, Turnstile-gated magic link, optional passkeys). There is no password login. Turnstile keys live in `.secrets/cloudflare.env` (`TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`). The passkey RP ID and the Turnstile hostname check both use the host of `APP_URL`, so production `APP_URL` must stay exactly `https://harun.dev`. Until a user agrees to the Terms (`users.terms_accepted_at`), sign-in lands on `/welcome` (agree + optional passkey) and `EnsureTermsAccepted` sends any `auth` route there; public pages stay open.
- **All payments are GitHub Sponsors. Stripe is fully removed (code, tables, keys); never add Stripe back or build anything on it.** Webhook: `POST /github/sponsors/webhook` (HMAC secret `GITHUB_SPONSORS_WEBHOOK_SECRET` in `.secrets/github.env` and Railway `web`). Tier node ids go in `GITHUB_SPONSORS_TIER_{LIGHT,PRO,MAX,MONTHLY}` (+ `_URL`); an unmapped tier is a silent donation, no credit. Credits attach by GitHub numeric id, and credit bookings still need Harun's approval. `/admin/sponsorships` grants/revokes credits; revoke is the refund path (GitHub sends no refund event). Setup: `docs/checklists/github-sponsors-setup.md`.
- **Client IP comes from `CF-Connecting-IP`** (`TrustCloudflareClientIp`); `X-Forwarded-For` is not trusted, since any client can set it. Rate limits and Turnstile depend on this, so the origin must stay Cloudflare-only.
- **Cloudflare WAF rules are code** (live since 2026-12-08): `scripts/cloudflare-waf/rules.mjs`, pushed with
  `node scripts/cloudflare-waf/cloudflare-waf.mjs plan|apply --yes` using `CLOUDFLARE_WAF_API_TOKEN` (Zone WAF
  Edit on this zone; the broad token cannot read rulesets). Free plan: 5 custom rules (4 used), 1 rate limit
  rule (taken by "Unverified client burst cap"), no regex. Rules own the `abuse: ` description prefix and the
  script never touches other rules. Match whole path segments, never bare substrings (`wp-config-guide` is a
  possible slug), and scope to `harun.dev` and `www.harun.dev` only. A new webhook or API prefix goes into the
  challenge exemptions in `rules.mjs` first, because a server cannot solve a challenge. `cloudflare-waf.test.mjs`
  must stay green: it runs the real expressions against every route and post slug. New rules take about a minute
  to reach every edge location. AI crawlers are wanted traffic: never block or challenge them at the edge
  (challenge rules exempt `cf.client.bot`, Fediverse servers and a short list of wanted unverified crawlers by user agent:
  `FEDIVERSE_AGENTS`, `WANTED_CRAWLER_AGENTS`); their speed limit is `LimitContentCrawls` in the app (`ai.limits.*`).
  A day after changing a rule, read the challenged requests by user agent and exempt any wanted caller it caught.
  Details and rollback: `docs/cloudflare-waf.md`.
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
  `/privacy`, `/terms`, `/bio`, `/hrr`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`, `/services[/*]`,
  `/case-studies[/*]`, `/blog[/*]`, `/roadmaps[/*]`, `/slides[/*]`, `/videos[/*]` (widened 2026-12-07) and skips the request when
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
  privacy, terms, services, case studies) change only with a deploy: `s-maxage` one week. Live pages
  (home, blog index and posts, slides, videos, roadmaps, `/bio`, `/hrr`) can change between deploys
  (scheduled post, comment, reaction, admin edit): one hour, or one day once the app can purge them
  (next point). Roadmap pages are live, not static: they render comments, loves and view counts.
  Feeds and crawler files (`/blog/feed.xml`, `/case-studies/feed.xml`, `/sitemap.xml`, `/robots.txt`,
  `/llms.txt`, `/llms-full.txt`) are cookieless with one hour at the edge and 15 minutes in the client.
  All send `stale-while-revalidate`. Browsers always get `max-age=0` for HTML.
- **The bio pages are cached only when they are the same for everyone.** If any listed link has a
  country rule or an expiry date, the route sets the `CacheablePublicPage::VARIES` request attribute and
  the response stays private. Use that attribute for any other page that can depend on the visitor.
- **Runtime purge is optional (`App\Support\EdgeCache`).** With `CLOUDFLARE_PURGE_TOKEN` (a token with
  only Zone > Cache Purge) and `CLOUDFLARE_ZONE_ID` on Railway `web` and `scheduler`, model events on
  bio links, media items, comments and roadmap reactions, and `blog:ping` for a newly public post
  (including the service pages that list it in `ContentLinks::READING`), purge the exact URLs at the
  end of the request. Without them nothing is sent and live pages keep the
  one-hour lifetime. Both are set on `web` and `scheduler` since 2026-12-25. Never put the broad token from `.secrets/cloudflare.env` on Railway. A
  query-builder update fires no model event, so it needs its own `EdgeCache::purge()` call.
- **The deploy purges the cached pages.** The last step of the `activate` job, after Railway reports the
  new `web` deployment live, purges `https://harun.dev/` and the page prefixes on `harun.dev` (not
  `/build`, not the CDN host, never `purge_everything`). A new public path needs three edits: the tier
  regex in `CacheablePublicPage`, the prefix list in `deploy.yml`, and the Cache Rule's path list. A page
  that a non-deploy event can change belongs in the live tier.
- **Security while speeding up:** Only rewrite public media paths; do not move
  secrets, sessions, or `/build` onto the CDN; do not weaken auth/CSP for speed.

## Blog

- **Weekly topic shortlist** lives outside this repo at
  `~/Work/blog-writer-output/weekly-shortlist-YYYY-MM-DD.md`. When asked what
  to post, show the scored top 10 with a one-line angle each, wait for a
  number, then draft. Don't default-pick and write in the same turn. Details
  are in `.claude/agents/blog-writer.md`.
- **Check a post before its PR:** `php artisan blog:check {slug}` (no slug = every post still marked
  `draft: true`, `--all` = whole catalog). It fails on a past `publishedAt` on a draft, a missing cover or
  image file, closing links that are missing or not new-tab, an em dash, and a figure with no registered
  id or GIF fallback. PHPUnit runs `blog:check --all --ci` on the real catalog, so a post that breaks a
  rule fails the PR. `--ci` lets a draft wait for its cover and figure GIFs; a published post may not.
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
- **"For AI agents"** is a dropdown beside Share in the post header (`AgentMenuButton`): Open in Claude, ChatGPT or
  Perplexity (`lib/agentTargets.ts`, a short prompt that points at the canonical URL, because the prompt travels in a query
  string) and "Copy for AI agents". The share menu also keeps a "Copy for AI agents" tile (`agentPost` prop on
  `ShareButton`/`ShareSheet`, blog posts only). Copy puts a Markdown prompt on the clipboard: an agent preamble, the post converted from
  `contentHtml`, and a `Source:` line with the canonical URL. The converter is `resources/js/lib/postToMarkdown.ts`
  (needs a DOMParser, so it only runs on click), tested by `tests/frontend/post-to-markdown.test.mjs`. There is no
  counter or analytics behind it. A new HTML construct in posts needs a case in that converter and a test.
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
- **The Medium import variant must never be cached.** `BlogRepository::toPostPagePayload` serves a different body to the Embedly user agent (tables as paragraphs, code as bare `<pre>` with `<br>`), and the edge cache key has no user agent. The app sets `CacheablePublicPage::VARIES` for that variant so it is never stored. The "Cache anonymous public HTML" rule also skips `http.user_agent contains "Embedly"` (dashboard only; added 2026-12-19). Keep that skip condition: without it Medium reads the cached reader HTML. Verified on 2026-12-19 against a cached post: readers get `HIT`; an Embedly user agent gets `DYNAMIC` with `cache-control: no-cache, private` and the Medium variant.
- **Medium** has no publish API. Admins see a panel under each post (`mediumAdmin` prop, `admin.posts.medium`) to open Medium's importer and record the story URL in `blog_crossposts` (platform `medium`). Manual steps: `docs/checklists/blog-distribution.md`.
- **Frontend / media after merge** ship via the GitHub Action
  "Build and Sync Assets to R2". That workflow syncs assets, purges CDN prefixes
  only, waits for the main-branch PR checks on the same commit, then deploys
  Railway `web` and `scheduler`. A failed main check blocks activation even
  when the pull request checks were already green.
