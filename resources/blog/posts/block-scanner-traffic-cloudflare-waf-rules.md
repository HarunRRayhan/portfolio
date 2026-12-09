---
title: "Block Scanner Traffic at the Edge With Cloudflare, Without Breaking Your Site"
seoTitle: "Cloudflare WAF Rules That Block Scanners, Safely"
slug: "block-scanner-traffic-cloudflare-waf-rules"
brief: "About 10% of my site's requests were scanners probing for .env and wp-login. Here's the Cloudflare WAF setup I built from the advice going around, tested against real traffic, and shipped on the Free plan, plus the RayStack skill that does it for your site."
publishedAt: "2026-12-09T04:44:00.000Z"
readTimeInMinutes: 13
coverImageUrl: "/blog-assets/block-scanner-traffic-cloudflare-waf-rules/cover-v2.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Cloudflare
    slug: cloudflare
  - name: Security
    slug: security
  - name: DevOps
    slug: devops
  - name: AI
    slug: ai
  - name: RayStack
    slug: raystack
---

<p>Over the last two days, a few posts on X about Cloudflare WAF abuse protection landed in my feed. They share the same shape: four or five simple rules that drop scanner traffic, a long list of paths nobody legitimate ever requests, a list of hosting-provider networks to challenge, and a weekly habit of reading the access logs and asking an AI agent to find new scanners and update the rules. I took those general lists as the starting point and built them for this site, checking every rule against my real routes and logs.</p>

<p>I run harun.dev on Cloudflare's Free plan. So I asked a boring question first: how bad is it for me? I pulled the last 24 hours of traffic. <strong>5,257 requests</strong> hit harun.dev. <strong>521 of them, about 10%, were scanners</strong> asking for <code>/.env</code>, <code>/.git/HEAD</code>, <code>/wp-login.php</code> and <code>/blog/w.php</code>. My site doesn't run PHP at all.</p>

<p>This post is the whole setup, in the order I did it, with the mistakes I'd have made if I'd copied the rules from X. At the end there's a RayStack skill that runs the same process on your site, and a button at the top of this page that copies the whole guide so your own AI agent can follow it.</p>

<p>This is where it ends up: four custom rules in Cloudflare's Security rules page, one Block and three Managed Challenge, with one of the five Free slots still open. The one rate limiting rule at the bottom was already on my zone.</p>

<p><img src="/blog-assets/block-scanner-traffic-cloudflare-waf-rules/dashboard-security-rules.png" alt="Cloudflare dashboard, Security rules: four custom rules (one Block, three Managed Challenge) and one rate limiting rule, Unverified client burst cap" /></p>

<h2>What you get on the Free plan</h2>

<p>I checked Cloudflare's docs before designing anything, because the limits shape the rules.</p>

<table>
  <thead>
    <tr><th>Limit</th><th>Free plan</th></tr>
  </thead>
  <tbody>
    <tr><td>Custom WAF rules</td><td>5</td></tr>
    <tr><td>Regex in expressions</td><td>No (use <code>contains</code>, <code>starts_with</code>, <code>ends_with</code>, <code>in {...}</code>)</td></tr>
    <tr><td>Rate limiting rules</td><td>1, counted per IP over 10 seconds, action Block for 10 seconds</td></tr>
    <tr><td>Actions</td><td>Block, Managed Challenge, Skip (no Log)</td></tr>
    <tr><td>Known bots field</td><td><code>cf.client.bot</code> works on every plan</td></tr>
  </tbody>
</table>

<p>Four custom rules fit comfortably and leave one free for the next scanner pattern.</p>

<h2>Step 1: Look at your own traffic first</h2>

<p>The first step is the right one: don't write a rule until you've seen what's hitting you. Cloudflare's GraphQL analytics works on the Free plan with an API token that has <strong>Analytics: Read</strong>. This query groups the last 24 hours by path, status and user agent for one hostname:</p>

<pre><code class="language-bash">curl -s https://api.cloudflare.com/client/v4/graphql \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{
    "query": "query($z:String!,$s:Time!,$u:Time!){viewer{zones(filter:{zoneTag:$z}){httpRequestsAdaptiveGroups(limit:10000,filter:{datetime_geq:$s,datetime_leq:$u,clientRequestHTTPHost:\"example.com\"},orderBy:[count_DESC]){count dimensions{clientRequestPath edgeResponseStatus clientRequestHTTPMethodName userAgent clientCountryName}}}}}",
    "variables": {"z":"YOUR_ZONE_ID","s":"2026-12-07T00:00:00Z","u":"2026-12-08T00:00:00Z"}
  }'</code></pre>

<p>Here's what mine said, in the 24 hours before the rules existed:</p>

<table>
  <thead>
    <tr><th>Pattern</th><th>Requests</th><th>What the site did with them</th></tr>
  </thead>
  <tbody>
    <tr><td>Scanner paths (<code>.env</code>, <code>.git</code>, <code>wp-*</code>, <code>.php</code>, backups)</td><td>521</td><td>198 reached Laravel and got a 404, 130 got a redirect from the app, 185 got a 429 from a burst cap I set in October, 8 were already 403</td></tr>
    <tr><td>Empty user agent</td><td>307</td><td>187 got a 429, 43 were served a real page, the rest were 301s, 404s and one 403</td></tr>
    <tr><td>Tor or a high-risk country on sign-in or a form</td><td>0</td><td>Nothing yet</td></tr>
  </tbody>
</table>

<p>Two things stood out. Every scanner request cost a trip through PHP, and the 429s only started after the scanner had already sent 150 requests in 10 seconds. The burst cap works, but it works late. A rule that answers at the edge answers before my server hears about it.</p>

<h2>Step 2: Don't paste other people's rules</h2>

<p>This is the part that would have hurt. Read every line of a copied rule against your own routes first.</p>

<ul>
  <li><strong><code>starts_with(path, "/blog/")</code> blocks my blog.</strong> Lists of blocked paths often include it, because plenty of sites have no <code>/blog/</code>. Mine does. On harun.dev the scanners that hit <code>/blog/w.php</code> and <code>/blog/wp-content/plugins/index.php</code> are blocked by what they end with (<code>.php</code>), not by where they start.</li>
  <li><strong><code>path in {"/.well-known/"}</code> breaks certificate checks, passkeys and <code>security.txt</code>.</strong> I exempt it from every challenge rule instead.</li>
  <li><strong><code>contains "wp-"</code> blocks a post called <code>wp-config-guide</code>.</strong> I might write that post. A bare substring match is a bug waiting for a slug. Match whole path segments (a slash on both sides) or the start or end of the path.</li>
  <li><strong>The ASN list includes networks my own tools use.</strong> Challenging every cloud network would challenge GitHub's webhooks, my CI health checks and link-preview fetchers. I never list AWS, Google Cloud, Azure or Cloudflare. I only list commodity rented-server hosts, and I use Managed Challenge, not Block, so a person on a VPN can still get in.</li>
  <li><strong>Mastodon servers browse from rented servers too.</strong> I found this one on launch day. Within an hour of publishing this post, about twenty Mastodon servers fetched it to build link preview cards, and every one of them got a challenge page instead of the article, because Mastodon instances often run on the same hosts I challenge. No card, no preview. The fix is a user agent exemption for Mastodon and its relatives (Misskey, Pleroma and similar). A faked user agent only skips a challenge on a public page, so I'm fine with that trade. Check your own challenged requests by user agent the day after you ship, not only before.</li>
  <li><strong>A challenge can't be solved by a server.</strong> My site takes API calls, a GitHub Sponsors webhook and another webhook from servers with odd user agents. Every challenge rule exempts <code>/api/</code>, the webhooks, feeds, <code>robots.txt</code>, <code>sitemap.xml</code>, <code>/.well-known/</code>, <code>/cdn-cgi/</code> and verified bots.</li>
</ul>

<p>Also scope every rule to your own hostnames. My zone also serves a CDN host and a few other subdomains. A <code>.php</code> block on the whole zone could break one of them. Mine only matches <code>harun.dev</code> and <code>www.harun.dev</code>.</p>

<h2>Step 3: The four rules</h2>

<p>All four share a description prefix, <code>abuse: </code>. That matters in step 5, when a script needs to know which rules are mine.</p>

<h3>Rule 1: block scanner probes (action: Block)</h3>

<p>Nobody legitimate asks my site for these. No challenge needed, just a 403.</p>

<pre><code class="language-text">http.host in {"harun.dev" "www.harun.dev"}
and (
  lower(http.request.uri.path) contains "/.env"
  or lower(http.request.uri.path) contains "/.git"
  or lower(http.request.uri.path) contains "/.svn"
  or lower(http.request.uri.path) contains "/.hg"
  or lower(http.request.uri.path) contains "/.aws"
  or lower(http.request.uri.path) contains "/.ssh"
  or lower(http.request.uri.path) contains "/.ds_store"
  or lower(http.request.uri.path) contains "/.dev.vars"
  or lower(http.request.uri.path) contains "/.vscode"
  or lower(http.request.uri.path) contains "/.idea"
  or lower(http.request.uri.path) contains "/wp-admin/"
  or lower(http.request.uri.path) contains "/wp-content/"
  or lower(http.request.uri.path) contains "/wp-includes/"
  or lower(http.request.uri.path) contains "/wp-json/"
  or lower(http.request.uri.path) contains "/vendor/phpunit"
  or lower(http.request.uri.path) contains "/cgi-bin/"
  or lower(http.request.uri.path) eq "/wp"
  or starts_with(lower(http.request.uri.path), "/wp-")
  or starts_with(lower(http.request.uri.path), "/wp/")
  or starts_with(lower(http.request.uri.path), "/wordpress")
  or starts_with(lower(http.request.uri.path), "/xmlrpc")
  or starts_with(lower(http.request.uri.path), "/phpmyadmin")
  or starts_with(lower(http.request.uri.path), "/pma/")
  or ends_with(lower(http.request.uri.path), ".php")
  or ends_with(lower(http.request.uri.path), ".phtml")
  or ends_with(lower(http.request.uri.path), ".sql")
  or ends_with(lower(http.request.uri.path), ".bak")
  or ends_with(lower(http.request.uri.path), ".old")
  or ends_with(lower(http.request.uri.path), ".orig")
  or ends_with(lower(http.request.uri.path), ".swp")
)</code></pre>

<p>Wrapping the path in <code>lower()</code> catches <code>/.ENV</code>. Keep the <code>.php</code> lines only if none of your own URLs end in <code>.php</code>. Keep the WordPress lines only if you don't run WordPress.</p>

<p>This is rule 1 as Cloudflare shows it after the script deploys it. The expression is the one above, the action is Block, and the character counter (1,737 of 4,000) tells you how much room is left on the Free plan.</p>

<p><img src="/blog-assets/block-scanner-traffic-cloudflare-waf-rules/dashboard-rule-editor.png" alt="Cloudflare dashboard, Edit custom rule: rule name 'abuse: block scanner probes', the expression, and the action set to Block" /></p>

<h3>The exemption block, pasted into every challenge rule</h3>

<pre><code class="language-text">not cf.client.bot
and not (
  starts_with(http.request.uri.path, "/api/")
  or starts_with(http.request.uri.path, "/github/sponsors/webhook")
  or starts_with(http.request.uri.path, "/socialreins/webhook/")
  or starts_with(http.request.uri.path, "/.well-known/")
  or starts_with(http.request.uri.path, "/cdn-cgi/")
  or http.request.uri.path in {"/robots.txt" "/sitemap.xml" "/llms.txt" "/llms-full.txt" "/feed" "/blog/feed.xml" "/case-studies/feed.xml"}
  or lower(http.user_agent) contains "mastodon"
  or lower(http.user_agent) contains "misskey"
)</code></pre>

<p>Swap in your own API prefix and webhook paths. The last two lines are there because of what happened the hour I published this post, which is in the list of things I got wrong below.</p>

<h3>Rule 2: challenge empty user agents (action: Managed Challenge)</h3>

<pre><code class="language-text">http.host in {"harun.dev" "www.harun.dev"}
and http.user_agent eq ""
and (exemption block)</code></pre>

<p>Every browser, feed reader and good crawler sends a user agent. In my data, 43 empty-agent requests got a real page, mostly <code>/blog</code>, fetched again and again. A challenge is the right answer.</p>

<h3>Rule 3: challenge commodity hosting networks (action: Managed Challenge)</h3>

<pre><code class="language-text">http.host in {"harun.dev" "www.harun.dev"}
and ip.src.asnum in {14061 20473 16276 51167 63949 12876 47583 8560 26347 22612 9009 16265 60781 197540 54290 45102 45090 9123 15003 24940}
and (exemption block)</code></pre>

<p>Those are DigitalOcean, Vultr, OVHcloud, Contabo, Akamai Connected Cloud (Linode), Scaleway, Hostinger, IONOS, DreamHost, Namecheap, M247, Leaseweb (two numbers), netcup, Hostwinds, Alibaba Cloud, Tencent Cloud, TimeWeb, Nobis and Hetzner. It's a short list on purpose. The longer community list on X is a good place to find candidates. Add a network when you've seen abuse from it in your own Security Events, not before.</p>

<h3>Rule 4: challenge Tor and risky countries on sign-in and forms only (action: Managed Challenge)</h3>

<pre><code class="language-text">http.host in {"harun.dev" "www.harun.dev"}
and ip.src.country in {"T1" "CN" "RU" "KP" "IR"}
and (
  http.request.uri.path in {"/login" "/register" "/welcome" "/contact" "/subscribe" "/consultation" "/book" "/sponsor-me/pay" "/account/restore"}
  or starts_with(http.request.uri.path, "/login/")
  or starts_with(http.request.uri.path, "/passkeys/")
  or starts_with(http.request.uri.path, "/book/")
  or starts_with(http.request.uri.path, "/sponsor-me/pay/")
)
and not cf.client.bot</code></pre>

<p><code>T1</code> is Cloudflare's code for Tor. This is the common "high-risk countries" rule, narrowed. A reader in any country can read every article. Only the sign-in and form pages ask people from those places to pass a challenge first. Pick the countries from your own logs.</p>

<h2>Step 4: Test the rules before Cloudflare sees them</h2>

<p>This is the step I'd keep even if I dropped everything else. A WAF rule that blocks a real page is an outage you caused. Cloudflare validates the syntax of an expression. It can't tell you the expression matches the wrong thing.</p>

<p>The Free plan's rule language is small, so I wrote a tiny evaluator in about 120 lines of JavaScript (<code>and</code>, <code>or</code>, <code>not</code>, <code>eq</code>, <code>contains</code>, <code>in</code>, <code>lower</code>, <code>starts_with</code>, <code>ends_with</code>). It throws on anything it doesn't know, so my rules stay inside the part of the language I can prove. Then a normal <code>node --test</code> file runs the real expressions against real paths:</p>

<pre><code class="language-javascript">test('no real route is blocked or challenged for a normal visitor', () => {
  for (const path of REAL_PATHS) {
    assert.equal(anyCustom(request(path)), false, `matched a custom rule: ${path}`)
  }
})

test('every scanner path seen on the live site is blocked', () => {
  for (const path of SCANNER_PATHS) {
    assert.equal(scanners(request(path)), true, `not blocked: ${path}`)
  }
})

test('blog slugs that mention scanner words are not blocked', () => {
  for (const slug of ['wp-config-guide', 'xmlrpc-explained-for-wordpress', 'harden-phpmyadmin']) {
    assert.equal(scanners(request(`/blog/${slug}`)), false, slug)
  }
})</code></pre>

<p><code>REAL_PATHS</code> is every public route plus a slug for every post file in the blog folder, so a future post can't quietly become a blocked URL. <code>SCANNER_PATHS</code> is copied from the 404 list in step 1. The tests also check that webhooks, the API and feeds are never challenged, and that none of AWS, Google, Azure or Cloudflare's network numbers sneak into the hosting list. It runs in CI on every pull request.</p>

<p>Then I replayed the real 24 hours through the same expressions. Rule 1 matched 521 requests, and <strong>none of them had been served a 200</strong>. The 130 redirects were scanner paths too, like <code>/blog/.env.production</code>. If any real page had matched, I'd have seen it here.</p>

<h2>Step 5: Deploy without touching what's already there</h2>

<p>You need an API token with <strong>Zone, Zone WAF, Edit</strong>, scoped to your one zone. I'd already had a token with "Firewall Services: Edit" in my secrets file. It doesn't work for this. The Rulesets API answered <code>request is not authorized</code>. The WAF permission is a different one.</p>

<p>The Rulesets API replaces a whole phase when you <code>PUT</code> it. If you only send your rules, you delete everyone else's. Read first, keep what isn't yours, add what is:</p>

<pre><code class="language-bash">URL="https://api.cloudflare.com/client/v4/zones/$ZONE_ID/rulesets/phases/http_request_firewall_custom/entrypoint"

# 1. Read what's there now
curl -s -H "Authorization: Bearer $TOKEN" "$URL" | jq '.result.rules' > current.json

# 2. Keep rules that don't start with "abuse: ", add ours (abuse-rules.json is an array of
#    {description, action, expression, enabled})
jq -n --slurpfile cur current.json --slurpfile ours abuse-rules.json '{
  rules: (
    [$cur[0][] | select((.description // "") | startswith("abuse: ") | not)
               | del(.version, .last_updated, .ref, .categories)]
    + $ours[0]
  )
}' > body.json

# 3. Deploy
curl -s -X PUT -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "$URL" --data @body.json</code></pre>

<p>I wrapped that in a small script with a <code>plan</code> mode that prints what it would add, keep, change or leave alone, and an <code>apply --yes</code> mode. <code>plan</code> found something I didn't know about: <strong>my zone already had a rate limiting rule</strong>, "Unverified client burst cap", 150 requests per 10 seconds per IP. It's where those 185 429s came from. The Free plan allows exactly one rate limiting rule, so the "5 requests per 10 seconds on login and form posts" rule I'd planned had nowhere to go. The script skipped it and told me why. I left the burst cap alone. The framework already throttles my sign-in and form routes per IP, and rule 4 challenges the countries I worry about most.</p>

<p>If you're on Pro, you get two rate limiting rules and a 60-second window, which is where a rule like "5 requests per minute on login" actually becomes possible.</p>

<h2>Step 6: Check it live, and wait a minute</h2>

<p>I probed the live site right after deploying. The first answers were confusing: <code>/.env</code> returned 403, but <code>/.git/HEAD</code> and <code>/xmlrpc.php</code> still returned 404. Same rule, different answers. It was propagation. A new rule takes up to a minute to reach every Cloudflare edge location. I ran the probes again at ten-second gaps and everything settled on 403 within the minute.</p>

<table>
  <thead>
    <tr><th>Request</th><th>Result</th></tr>
  </thead>
  <tbody>
    <tr><td><code>/.env</code>, <code>/.git/HEAD</code>, <code>/wp-login.php</code>, <code>/xmlrpc.php</code>, <code>/blog/w.php</code>, <code>/wp-config.php.bak</code></td><td>403</td></tr>
    <tr><td><code>/</code>, <code>/blog</code>, a blog post, <code>/about</code>, <code>/products</code>, <code>/login</code>, <code>/contact</code>, <code>/consultation</code></td><td>200</td></tr>
    <tr><td><code>/sitemap.xml</code>, <code>/robots.txt</code>, <code>/llms.txt</code>, <code>/blog/feed.xml</code></td><td>200</td></tr>
    <tr><td><code>/blog</code> with an empty user agent</td><td>403 with <code>cf-mitigated: challenge</code></td></tr>
    <tr><td>Empty user agent on the feed, the sitemap and <code>/robots.txt</code></td><td>200</td></tr>
    <tr><td>Empty user agent on the API and a webhook POST</td><td>401, from my app, not from Cloudflare</td></tr>
    <tr><td>The CDN host and another subdomain in the same zone</td><td>Untouched</td></tr>
  </tbody>
</table>

<p>The dashboard should now match what the script printed, and the screenshot at the top of this post: four custom rules in order, each with the <code>abuse: </code> prefix, and "4/5 rules" in the header, so one slot stays free. Below them, my zone's single rate limiting rule belongs to an older burst cap that I left alone.</p>

<p>To see the rules working, open Security, then Analytics, then Events, and add the filter <strong>Rule description starts with <code>abuse:</code></strong>. That is the reason for the shared prefix: one filter shows only your rules. Each row is a request one of them stopped, with the action it took. The IP addresses in this screenshot are masked by me, and a few rows are my own test probes.</p>

<p><img src="/blog-assets/block-scanner-traffic-cloudflare-waf-rules/dashboard-security-events.png" alt="Cloudflare dashboard, Security Events filtered to rule descriptions starting with 'abuse:': Managed Challenge and Block actions from custom rules, IP addresses masked" /></p>

<p>Rollback is one command: set <code>enabled</code> to false on the four <code>abuse: </code> rules and <code>PUT</code> again, or switch them off in Security, then Security rules.</p>

<h2>What about AI bots? Slow them down, don't block them</h2>

<p>None of the four rules blocks an AI crawler, and that's on purpose. GPTBot, ClaudeBot, PerplexityBot and friends are how people find a post through an AI answer, so I want them reading. In the same 24-hour window, AI crawlers sent about 400 of roughly 8,000 requests. That's a normal load, not a flood.</p>

<ul>
  <li><strong>Verified bots skip the challenge rules.</strong> Every challenge rule includes <code>not cf.client.bot</code>, so a verified crawler never sees a challenge, even from a hosting network.</li>
  <li><strong><code>robots.txt</code> says yes.</strong> It carries <code>Content-Signal: search=yes, ai-input=yes, ai-train=yes</code> and points agents at <code>/llms.txt</code> instead of every HTML page.</li>
  <li><strong>The speed limit lives in the app, not at Cloudflare.</strong> The Free plan's rate limiting rules can't match on user agent (that starts on Business), and the one slot is usually taken anyway. So the app caps each IP per minute by class: 300 for known search and AI crawlers, 120 for browsers, 20 for scripts and SEO scrapers. Over the cap it answers <code>429</code> with <code>Retry-After</code>, which well-behaved crawlers respect.</li>
</ul>

<p>One thing to know about that cap: it only counts requests that reach your origin. Pages Cloudflare serves from its cache never get that far, which is the right outcome, since cached pages cost you nothing. If your crawlers ever start costing real money, the first lever is the per-class limit, not a block.</p>

<h2>I turned the process into a RayStack skill</h2>

<p>I did all of this by hand first, then fed what went wrong back into a new skill. <a href="https://harun.dev/raystack" target="_blank" rel="noopener noreferrer">RayStack</a> 1.4.0 adds <code>cloudflare-abuse-review</code>. It's a read-only review, like the others. It never touches your Cloudflare account. It:</p>

<ul>
  <li>reads your access logs, or a Cloudflare analytics export, and counts what scanners send you: missing paths, <code>.env</code> and <code>.git</code> probes, <code>.php</code> URLs on a site that doesn't serve any, empty user agents, floods on forms</li>
  <li>probes your live site with one GET per URL, if you say yes, to see whether the edge already stops them</li>
  <li>builds your real route list (what must never be blocked) from your code</li>
  <li>checks each proposed rule against that list and replays your logs through it, so a rule that would have hit a 200 gets rewritten</li>
  <li>sizes the pack to your plan, and tells you when the one Free rate limit slot is already taken</li>
  <li>writes a report with the rules, the match counts, and the exact API commands for you to run, with a rollback line</li>
</ul>

<p>Everything I got wrong or found out the hard way is in it: no bare substrings, no <code>/blog/</code> prefix without checking, no hyperscaler ASNs, exemptions for webhooks, read the rate limit slot before planning, and wait for propagation before judging a probe. Install RayStack for every coding agent on your machine with one line:</p>

<pre><code class="language-bash">curl -fsSL https://raw.githubusercontent.com/HarunRRayhan/RayStack/main/get.sh | bash</code></pre>

<p>Already installed? Run <code>~/.raystack/install.sh --update</code>. Then start a new session and ask for it in plain words, or run it as part of a scan:</p>

<pre><code class="language-bash">/audit security
/rs scan security
"protect my site from scanners with Cloudflare WAF rules"</code></pre>

<p>It joins the <code>security</code> and <code>infra</code> scans automatically when it finds Cloudflare in your repo, or when you tell it the site is behind Cloudflare.</p>

<h2>Keep it current: the weekly loop</h2>

<p>Scanners change what they ask for. A weekly review loop is the right habit, and it's the one part that's perfect for an agent. Once a week, give your agent your last seven days of logs and this prompt:</p>

<pre><code class="language-text">Read the last 7 days of access logs at LOG_PATH. List the paths and user agents
that got 404, 403 or 429 and that my Cloudflare rules (RULES_FILE) don't already
cover. For each new pattern, propose a rule with the smallest expression that
catches it. Then replay the logs through the new rule and show how many requests
it matches, split by status. Reject any rule that matches a 2xx or 3xx for a real
route, an API client, a webhook or a feed. Don't deploy. Show me the diff.</code></pre>

<p>Keep your rules in a file, with a test that runs them against your route list, and a free rule slot for the new pattern. The agent only proposes. You deploy.</p>

<h2>Copy this guide for your own agent</h2>

<p>This is a long guide with commands you'd rather not retype. Use the <strong>Copy for AI agents</strong> button next to Share at the top of this page. It copies the post as one block of Markdown, with a short note to the agent: adapt the paths and hostnames to your site, run the read-only steps first, and ask before changing anything in production. Paste it into Claude Code, Codex, Cursor or any agent, and it can work through the same steps for your site.</p>

<p>Hope you enjoyed this one. Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
