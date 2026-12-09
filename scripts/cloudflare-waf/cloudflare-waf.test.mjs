// Run: node --test scripts/cloudflare-waf/cloudflare-waf.test.mjs
// Proves, with the real expressions, that every real route passes the WAF rules untouched and
// that the scanner traffic seen at the edge is stopped.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { validate } from './cloudflare-waf.mjs'
import { compile, request } from './expression.mjs'
import { HOSTING_ASNS, customRules, rateLimitRules } from './rules.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const [scanners, emptyAgent, hosting, sensitive] = customRules.map((rule) => compile(rule.expression))
const [throttle] = rateLimitRules.map((rule) => compile(rule.expression))
const anyCustom = (ctx) => [scanners, emptyAgent, hosting, sensitive].some((rule) => rule(ctx))

const blogSlugs = readdirSync(resolve(root, 'resources/blog/posts'))
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.replace(/\.md$/, ''))

// Public pages and assets the site serves, plus a slug for every post in the catalog.
const REAL_PATHS = [
  '/', '/about', '/products', '/raystack', '/privacy', '/terms', '/bio', '/hrr', '/consultation', '/contact',
  '/login', '/register', '/blog', '/blog/feed.xml', '/case-studies', '/case-studies/feed.xml', '/services',
  '/services/laravel-development', '/roadmaps', '/roadmaps/devops', '/roadmaps/system-design/214', '/slides', '/videos',
  '/sponsor-me', '/sponsor-me/pay', '/s/aB3xYz', '/rs', '/book/availability', '/sitemap.xml', '/robots.txt', '/llms.txt',
  '/llms-full.txt', '/feed', '/favicon.ico', '/site.webmanifest', '/build/assets/app-Dk3k1.js', '/images/brand/harun-logo-email.png',
  '/blog-assets/your-agent-is-only-as-good-as-your-codebase/cover.jpg', '/sanctum/csrf-cookie', '/.well-known/security.txt',
  '/admin/posts', '/api/v1/posts', '/github/sponsors/webhook', '/socialreins/webhook/1',
  ...blogSlugs.map((slug) => `/blog/${slug}`),
]

// Paths that reached the origin as 404 or 403 on the live site in the 24 hours before these rules.
const SCANNER_PATHS = [
  '/wp-login.php', '/xmlrpc.php', '/.git/HEAD', '/.git/config', '/.env', '/.env.test', '/.env.gz', '/.env.bak', '/.dev.vars',
  '/wp-config.php', '/wp-config.php.bak', '/wp-config.php.old', '/wordpress/wp-config.php', '/cms/wp-config.php',
  '/blog/wp-config.php', '/wp-content/themes/seotheme/db.php', '/wp-includes/ID3/about.php', '/blog/w.php', '/blog/adminfuns.php',
  '/blog/wp-content/plugins/index.php', '/blog/index/function.php', '/wp', '/wordpress', '/phpmyadmin/index.php', '/.ENV',
  '/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php', '/cgi-bin/luci', '/backup.sql', '/site.zip.bak', '/admin.php',
]

test('the rules parse and fit the Free plan', () => {
  assert.deepEqual(validate(), [])
})

test('no real route is blocked or challenged for a normal visitor', () => {
  for (const path of REAL_PATHS) assert.equal(anyCustom(request(path)), false, `matched a custom rule: ${path}`)
})

test('no real route is blocked for a visitor in a risky country or on a hosting network, outside sign-in and forms', () => {
  const pages = REAL_PATHS.filter((path) => path.startsWith('/blog') || path === '/' || path === '/about')
  for (const path of pages) {
    assert.equal(scanners(request(path, { 'ip.src.country': 'CN' })), false, path)
    assert.equal(sensitive(request(path, { 'ip.src.country': 'RU' })), false, path)
  }
})

test('every scanner path seen on the live site is blocked', () => {
  for (const path of SCANNER_PATHS) assert.equal(scanners(request(path)), true, `not blocked: ${path}`)
})

test('blog slugs that mention scanner words are not blocked', () => {
  for (const slug of ['wp-config-guide', 'xmlrpc-explained-for-wordpress', 'harden-phpmyadmin', 'env-files-and-git-ignore']) {
    assert.equal(scanners(request(`/blog/${slug}`)), false, slug)
  }
})

test('the rules only protect harun.dev and www', () => {
  assert.equal(scanners(request('/.env', { 'http.host': 'cdn.harun.dev' })), false)
  assert.equal(scanners(request('/index.php', { 'http.host': 'cm.harun.dev' })), false)
  assert.equal(scanners(request('/.env', { 'http.host': 'www.harun.dev' })), true)
})

test('an empty user agent is challenged, except for the API and webhooks', () => {
  assert.equal(emptyAgent(request('/blog', { 'http.user_agent': '' })), true)
  assert.equal(emptyAgent(request('/blog', { 'http.user_agent': 'curl/8.7.1' })), false)
  assert.equal(emptyAgent(request('/api/v1/posts', { 'http.user_agent': '' })), false)
  assert.equal(emptyAgent(request('/github/sponsors/webhook', { 'http.user_agent': '', 'http.request.method': 'POST' })), false)
})

test('hosting networks are challenged on pages, never on the API, webhooks, feeds, bots or hyperscalers', () => {
  assert.equal(hosting(request('/blog', { 'ip.src.asnum': 14061 })), true)
  assert.equal(hosting(request('/blog', { 'ip.src.asnum': 14061, 'cf.client.bot': true })), false)
  for (const path of ['/api/v1/posts', '/github/sponsors/webhook', '/socialreins/webhook/1', '/blog/feed.xml', '/sitemap.xml', '/.well-known/security.txt']) {
    assert.equal(hosting(request(path, { 'ip.src.asnum': 14061 })), false, path)
  }
  for (const asn of [16509, 15169, 396982, 8075, 13335]) {
    assert.equal(HOSTING_ASNS.includes(asn), false, `AWS, Google, Azure or Cloudflare ASN ${asn} must not be listed`)
  }
})

test('fediverse link-preview fetchers on rented servers are not challenged, ordinary browsers there still are', () => {
  const mastodon = 'Mastodon/5.0.0 (http.rb/5.3.1; +https://mastodon.social/) Bot'
  for (const path of ['/', '/blog', '/blog/block-scanner-traffic-cloudflare-waf-rules']) {
    assert.equal(hosting(request(path, { 'ip.src.asnum': 24940, 'http.user_agent': mastodon })), false, path)
  }
  assert.equal(emptyAgent(request('/blog', { 'http.user_agent': '' })), true)
  assert.equal(hosting(request('/blog', { 'ip.src.asnum': 24940 })), true)
  assert.equal(hosting(request('/blog', { 'ip.src.asnum': 24940, 'http.user_agent': 'python-requests/2.32' })), true)
})

test('wanted crawlers that are not verified bots are not challenged on a hosting network, scanners still are', () => {
  for (const agent of ['PulseGate-Indexer/1.0 (+https://www.pulsegate.ai/bot)', 'PeerPushBot/1.0 (+https://peerpush.com)', 'TentyCrawler/1.0 (+https://tenty.dev/toolbox#crawler)']) {
    assert.equal(hosting(request('/blog', { 'ip.src.asnum': 24940, 'http.user_agent': agent })), false, agent)
  }
  assert.equal(hosting(request('/', { 'ip.src.asnum': 24940, 'http.user_agent': 'Mozilla/5.0 (compatible; InternetData.io/1.0; +https://internetdata.io/scan)' })), true)
})

test('Tor and risky countries are challenged on sign-in and forms only', () => {
  assert.equal(sensitive(request('/login', { 'ip.src.country': 'T1' })), true)
  assert.equal(sensitive(request('/contact', { 'ip.src.country': 'CN', 'http.request.method': 'POST' })), true)
  assert.equal(sensitive(request('/passkeys/login-options', { 'ip.src.country': 'RU' })), true)
  assert.equal(sensitive(request('/login', { 'ip.src.country': 'US' })), false)
  assert.equal(sensitive(request('/login', { 'ip.src.country': 'T1', 'cf.client.bot': true })), false)
  assert.equal(sensitive(request('/blog', { 'ip.src.country': 'T1' })), false)
})

test('the rate limit counts POSTs to sign-in and forms only', () => {
  for (const path of ['/login/magic-link', '/contact', '/subscribe', '/book', '/sponsor-me/pay']) {
    assert.equal(throttle(request(path, { 'http.request.method': 'POST' })), true, path)
    assert.equal(throttle(request(path)), false, `GET ${path}`)
  }
  for (const path of ['/blog/some-post/view', '/bio/click', '/api/v1/posts', '/github/sponsors/webhook', '/roadmaps/devops/view']) {
    assert.equal(throttle(request(path, { 'http.request.method': 'POST' })), false, path)
  }
})
