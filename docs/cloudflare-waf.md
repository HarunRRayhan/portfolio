# Cloudflare WAF rules (abuse protection)

Live since 2026-12-08 on the `harun.dev` zone (Free plan). The rules are code:

| File | Role |
| --- | --- |
| `scripts/cloudflare-waf/rules.mjs` | The rules. Source of truth. Every rule's description starts with `abuse: ` |
| `scripts/cloudflare-waf/cloudflare-waf.mjs` | `check` (offline), `plan` (read the zone, change nothing), `apply --yes`, `disable --yes` (rollback), `remove --yes` |
| `scripts/cloudflare-waf/expression.mjs` | A small evaluator for the rules language subset the rules use |
| `scripts/cloudflare-waf/cloudflare-waf.test.mjs` | Runs the real expressions against every public route and post slug (none may match) and against scanner paths seen live (all must match). CI runs it |

Write-up for readers: the blog post `block-scanner-traffic-cloudflare-waf-rules`. The generic version
is the RayStack skill `cloudflare-abuse-review` (1.4.0).

## The rules

| Rule | Action | Matches |
| --- | --- | --- |
| block scanner probes | block | `/.env`, `/.git`, `/wp-*`, `/xmlrpc`, `/phpmyadmin`, `.php`, `.sql`, `.bak` and similar, as whole path segments, on `harun.dev` and `www.harun.dev` only |
| challenge empty user agents | managed challenge | `http.user_agent eq ""`, minus the exemptions below |
| challenge hosting networks on pages | managed challenge | 20 commodity hosting ASNs, minus the exemptions. Never AWS, Google, Azure or Cloudflare |
| challenge Tor and risky countries on sign-in and forms | managed challenge | `T1 CN RU KP IR` on login, register, contact, subscribe, consultation, booking, payments |

Every challenge rule exempts verified bots (`cf.client.bot`), `/api/`, `/github/sponsors/webhook`,
`/socialreins/webhook/`, `/.well-known/`, `/cdn-cgi/`, feeds, `robots.txt`, `sitemap.xml`, `llms*.txt`.
A server cannot solve a challenge, so a new webhook or API prefix goes into `EXEMPT_PREFIXES` in
`rules.mjs` before it ships.
Fediverse servers (Mastodon, Misskey, Pleroma and similar, `FEDIVERSE_AGENTS`) are exempt by user agent: they
fetch a new post for its link preview card from rented servers, and were challenged on 2026-12-09 until this
exemption. Three crawlers that are not Cloudflare verified bots but send readers or agents here (PulseGate, PeerPush,
Tenty; `WANTED_CRAWLER_AGENTS`) are exempt the same way. After shipping a rule, read the challenged requests by user
agent a day later and exempt any wanted crawler it caught.

## Operating notes

- **Token.** `CLOUDFLARE_WAF_API_TOKEN` in `.secrets/cloudflare.env`: Zone WAF Read + Edit on the
  harun.dev zone only. The older broad token cannot read rulesets. Never put either on Railway.
- **Deploy.** `node scripts/cloudflare-waf/cloudflare-waf.mjs plan`, read it, then `apply --yes`.
  `PUT` replaces a whole phase, so the script keeps every rule that does not start with `abuse: `.
- **Propagation.** A new rule reaches every edge location within about a minute. Probe a URL several
  times before calling a rule broken: one 403 and one 404 for the same path right after a deploy is normal.
- **Rate limiting.** The Free plan has one rate limiting rule and it is taken by "Unverified client burst
  cap" (150 requests per 10 seconds per IP, from 2026-10-02). `rateLimitRules` in `rules.mjs` holds a
  POST throttle for sign-in and forms that `apply` skips while the slot is taken. On Pro it deploys as is.
- **AI crawlers are welcome and rate limited in the app, not at the edge.** Do not add a rule that blocks or
  challenges them. Every challenge rule exempts `cf.client.bot` (verified bots), and the Free plan's rate
  limiting rules cannot match on user agent. `LimitContentCrawls` caps each IP per minute by class
  (`config/ai.php`: `search_ai` 300, `browser` 120, `bulk` 20, env `AI_CRAWL_LIMIT_*`) and answers `429` with
  `Retry-After`. It only sees uncached requests. Measured on 2026-12-08: about 400 of 8,000 requests a day.
- **Slots.** 4 of 5 custom rules are used. Keep one free for the weekly pattern.
- **Weekly loop.** Read 7 days of analytics (GraphQL `httpRequestsAdaptiveGroups`: path, status, method, user
  agent, country), list patterns no rule covers, add them to `rules.mjs` with a scanner-path test, replay
  the window through the new expressions (no match may have a 2xx or 3xx), then `plan` and `apply`.
- **Match whole segments.** `contains "wp-config"` would block a post slugged `wp-config-guide`. Use a slash
  on both sides, or `starts_with` / `ends_with`. The slug test in the test file guards this.
- **Rollback.** `node scripts/cloudflare-waf/cloudflare-waf.mjs disable --yes` (rules stay, turned off) or
  `remove --yes`. Or switch the rules off in the dashboard: Security, Security rules.
- **Checks after a change.** Scanner paths return 403. Real pages, feeds and `robots.txt` return 200. An empty
  user agent on `/blog` returns 403 with `cf-mitigated: challenge`. The API and webhook paths answer from the
  app (401), not from Cloudflare.
- **Adding a hostname to the zone** (a new subdomain) is not covered: every rule is scoped to
  `harun.dev` and `www.harun.dev` through `HOSTS` in `rules.mjs`.
