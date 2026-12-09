// Cloudflare WAF rules for harun.dev (Free plan: 5 custom rules, 1 rate limiting rule).
//
// Source of truth. `node scripts/cloudflare-waf/cloudflare-waf.mjs plan|apply` pushes these, and
// `cloudflare-waf.test.mjs` proves real routes never match them. Notes: docs/cloudflare-waf.md.
//
// Rules stick to what the Free plan allows: no regex, only lower(), starts_with(), ends_with(),
// contains, in {...} and the known-bots field. Paths are matched as whole segments (with the
// slash on both sides) and never as bare substrings, because a blog slug such as
// `wp-config-guide` or `xmlrpc-explained` is a real URL.

export const PLAN = { customRules: 5, rateLimitRules: 1, expressionLength: 4096 }

/** Every rule this file owns starts with this, so `apply` leaves other rules alone. */
export const OWNED_PREFIX = 'abuse: '

/** Hosts these rules protect. cdn., cm., sm. and blog. are other services in the same zone. */
export const HOSTS = ['harun.dev', 'www.harun.dev']

const q = (value) => JSON.stringify(value)
const set = (values) => `{${values.map(q).join(' ')}}`
const any = (parts) => parts.map((part) => `(${part})`).join(' or ')

const PATH = 'http.request.uri.path'
const LOWER_PATH = `lower(${PATH})`
const onSite = `http.host in ${set(HOSTS)}`

// Callers that must never meet a challenge: webhooks, the API, feeds, crawler files, cert and
// passkey validation, Cloudflare's own endpoints. Server-to-server calls cannot solve a challenge.
const EXEMPT_PREFIXES = [
  '/api/',
  '/github/sponsors/webhook',
  '/socialreins/webhook/',
  '/.well-known/',
  '/cdn-cgi/',
]
const EXEMPT_FILES = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/feed', '/blog/feed.xml', '/case-studies/feed.xml']
// Fediverse servers (Mastodon and friends) fetch a post's page to build its link preview card. They run on
// rented servers, so the hosting-network rule used to challenge them and the card never appeared. They only read
// public pages, so a faked user agent gains nothing beyond skipping a challenge.
export const FEDIVERSE_AGENTS = ['mastodon', 'misskey', 'pleroma', 'akkoma', 'friendica', 'lemmy', 'pixelfed', 'peertube']
// Crawlers that are not Cloudflare verified bots but send readers or agents here, seen challenged on 2026-12-08/09:
// PulseGate (an AI search indexer), PeerPush and Tenty (product directories that link back). AI and directory crawlers
// are wanted traffic, so they are not challenged; their speed limit is the app's `LimitContentCrawls`.
export const WANTED_CRAWLER_AGENTS = ['pulsegate', 'peerpushbot', 'tentycrawler']
const notExempt = `not cf.client.bot and not (${any([
  ...EXEMPT_PREFIXES.map((prefix) => `starts_with(${PATH}, ${q(prefix)})`),
  `${PATH} in ${set(EXEMPT_FILES)}`,
  ...[...FEDIVERSE_AGENTS, ...WANTED_CRAWLER_AGENTS].map((agent) => `lower(http.user_agent) contains ${q(agent)}`),
])})`

// 1. Scanner probes. Block them, they have no legitimate reader.
const SCANNER_SEGMENTS = [
  '/.env',
  '/.git',
  '/.svn',
  '/.hg',
  '/.aws',
  '/.ssh',
  '/.ds_store',
  '/.dev.vars',
  '/.vscode',
  '/.idea',
  '/wp-admin/',
  '/wp-content/',
  '/wp-includes/',
  '/wp-json/',
  '/vendor/phpunit',
  '/cgi-bin/',
]
const SCANNER_PREFIXES = ['/wp-', '/wp/', '/wordpress', '/xmlrpc', '/phpmyadmin', '/pma/', '/admin.php']
const SCANNER_SUFFIXES = ['.php', '.phtml', '.sql', '.bak', '.old', '.orig', '.swp']
const scannerProbes = `${onSite} and (${any([
  ...SCANNER_SEGMENTS.map((segment) => `${LOWER_PATH} contains ${q(segment)}`),
  `${LOWER_PATH} eq "/wp"`,
  ...SCANNER_PREFIXES.map((prefix) => `starts_with(${LOWER_PATH}, ${q(prefix)})`),
  ...SCANNER_SUFFIXES.map((suffix) => `ends_with(${LOWER_PATH}, ${q(suffix)})`),
])})`

// 3. Rented-server networks that browse pages. Never AWS, Google, Azure or Cloudflare: CI, link
// previews and webhook senders run there.
export const HOSTING_ASNS = [
  14061, // DigitalOcean
  20473, // Vultr
  16276, // OVHcloud
  51167, // Contabo
  63949, // Akamai Connected Cloud (Linode)
  12876, // Scaleway
  47583, // Hostinger
  8560, // IONOS
  26347, // DreamHost
  22612, // Namecheap
  9009, // M247
  16265, // Leaseweb
  60781, // Leaseweb
  197540, // netcup
  54290, // Hostwinds
  45102, // Alibaba Cloud
  45090, // Tencent Cloud
  9123, // TimeWeb
  15003, // Nobis
  24940, // Hetzner
]

// 4. Sign-in and forms: challenge Tor and the countries that send the most abuse here.
export const RISKY_COUNTRIES = ['T1', 'CN', 'RU', 'KP', 'IR']
const SENSITIVE_PATHS = [
  '/login',
  '/register',
  '/welcome',
  '/contact',
  '/subscribe',
  '/consultation',
  '/book',
  '/sponsor-me/pay',
  '/account/restore',
]
const SENSITIVE_PREFIXES = ['/login/', '/passkeys/', '/book/', '/sponsor-me/pay/']

// Rate limit: the POST endpoints that send mail or write rows.
export const RATE_LIMITED_POSTS = [
  '/login/magic-link',
  '/passkeys/login',
  '/account/restore',
  '/contact',
  '/subscribe',
  '/subscribe/name',
  '/newsletter/account',
  '/book',
  '/sponsor-me/pay',
]

export const customRules = [
  {
    description: `${OWNED_PREFIX}block scanner probes (.env, .git, wp-*, xmlrpc, .php, backups)`,
    action: 'block',
    expression: scannerProbes,
    enabled: true,
  },
  {
    description: `${OWNED_PREFIX}challenge empty user agents`,
    action: 'managed_challenge',
    expression: `${onSite} and http.user_agent eq "" and ${notExempt}`,
    enabled: true,
  },
  {
    description: `${OWNED_PREFIX}challenge hosting networks on pages`,
    action: 'managed_challenge',
    expression: `${onSite} and ip.src.asnum in {${HOSTING_ASNS.join(' ')}} and ${notExempt}`,
    enabled: true,
  },
  {
    description: `${OWNED_PREFIX}challenge Tor and high-risk countries on sign-in and forms`,
    action: 'managed_challenge',
    expression: `${onSite} and ip.src.country in ${set(RISKY_COUNTRIES)} and (${any([
      `${PATH} in ${set(SENSITIVE_PATHS)}`,
      ...SENSITIVE_PREFIXES.map((prefix) => `starts_with(${PATH}, ${q(prefix)})`),
    ])}) and not cf.client.bot`,
    enabled: true,
  },
]

export const rateLimitRules = [
  {
    description: `${OWNED_PREFIX}throttle sign-in and form posts`,
    action: 'block',
    expression: `${onSite} and http.request.method eq "POST" and ${PATH} in ${set(RATE_LIMITED_POSTS)}`,
    enabled: true,
    ratelimit: {
      characteristics: ['cf.colo.id', 'ip.src'],
      period: 10,
      requests_per_period: 5,
      mitigation_timeout: 10,
    },
  },
]

export const phases = {
  http_request_firewall_custom: customRules,
  http_ratelimit: rateLimitRules,
}
