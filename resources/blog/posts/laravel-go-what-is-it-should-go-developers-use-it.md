---
title: "Laravel Go: What Is It, and Should a Go Developer Use It?"
seoTitle: "Laravel Go: What Is It and Should Go Developers Use It?"
slug: "laravel-go-what-is-it-should-go-developers-use-it"
brief: "Laravel Go went from v0.1.0 to v0.3.0 in six days. Here's what it is, how a Go developer starts, every benchmark I could find, and where v0.3.0 puts Go next to Rust."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "fdcc0e82efbfe09526549385a7221c7b"
readTimeInMinutes: 14
coverImageUrl: "/blog-assets/laravel-go-what-is-it-should-go-developers-use-it/cover.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Laravel
    slug: laravel
  - name: Go
    slug: go
  - name: Rust
    slug: rust
  - name: Devops
    slug: devops
---

<p>Go is what I write most days. So when Taylor Otwell shipped Laravel Go on December 2, it got my attention at once. A Laravel framework that's plain Go underneath, from the people who made Laravel, is a release I'm glad exists.</p>

<p>I already covered the three-way fight in <a href="/blog/laravel-released-its-rust-framework">my Laravel Rust post</a>, which is about what to move off PHP. This one is only about Go: what it is, how quick a Go developer gets started, and what the benchmarks say now that v0.3.0 is out. One thing up front. I've started planning the move and done the first bit of work, so I have no production numbers of my own. Everything below is the docs plus other people's measurements, and I've said which is which.</p>

<h2>The short answer</h2>

<p>Yes, for the right kind of service. If you already write Go and the endpoint is mostly one database query and a JSON response, Laravel Go is a good place to start. On database-bound routes it ran at 89% to 102% of Laravel Rust's throughput, and it was the easiest of the three to get going.</p>

<p>Not yet, for CPU-heavy work or anything you can't afford to rebuild. On routes that compute (validation, pagination, a summary over 1,000 rows) Go reached only 14% to 48% of Rust, and it handled overload worse. It's also a beta, and the installation pages warn that releases before 1.0 may include breaking changes. So try it on one endpoint first. The rest of this post is the evidence.</p>

<h2>What Laravel Go is</h2>

<p>It's a separate framework, not a way to run your PHP app. The <a href="https://laravel.com/blog/introducing-laravel-for-go" target="_blank" rel="noopener noreferrer">launch post</a> calls it "Laravel reimagined in idiomatic Go," with routing, middleware, sessions, authentication, database models, queues, mail, workflows and testing helpers built in. It's built directly on <code>net/http</code> and goroutines, "with no third-party web framework underneath." Per the <a href="https://laravel.com/go/docs/installation" target="_blank" rel="noopener noreferrer">installation docs</a> it needs Go 1.27 or later, and new apps default to PostgreSQL. The launch post lists MySQL, MariaDB and SQLite as supported too, and both GitHub repos (<code>laravel/go</code> and <code>laravel/go-framework</code>) are MIT licensed.</p>

<p>The release history so far, from the <a href="https://github.com/laravel/go/releases" target="_blank" rel="noopener noreferrer">laravel/go releases page</a>:</p>

<table>
  <thead>
    <tr><th>Version</th><th>Date</th><th>What the notes say</th></tr>
  </thead>
  <tbody>
    <tr><td>v0.1.0</td><td>Dec 2</td><td>Initial release</td></tr>
    <tr><td>v0.1.1</td><td>Dec 3</td><td>Air replaces nodemon to rebuild Go processes in <code>npm run dev</code>, plus a starter fix for model queries and a testing-skill tweak</td></tr>
    <tr><td>v0.2.0</td><td>Dec 4</td><td>Read replicas read your own writes by default, a new upgrade agent skill, updated agent skills for typed channel callbacks</td></tr>
    <tr><td>v0.3.0</td><td>Dec 8</td><td>Requires <code>go.laravel.com</code> v0.3.0, <code>User</code> implements <code>auth.Authenticatable</code>, new welcome page, reusable middleware moved to match the structure guide</td></tr>
  </tbody>
</table>

<p>The app repo's notes say nothing about speed because most of the work lives in the framework module, <code>go.laravel.com</code>. Yuichi Okada, whose comparison is further down, says the 0.3.0 framework release shipped 253 commits covering validation, ORM eager loading, auth interfaces and CSRF handling. I couldn't find a Laravel changelog for it, so that count is his, not Laravel's.</p>

<p>Taylor's launch post on X set the tone:</p>

<blockquote>
  <p>Introducing Laravel for Go. When I decided that I would bring Laravel to another language, Rust and Go were the two obvious choices. Both are extremely fast, type-safe, compiled languages. In the AI age, why not write in very fast, type-safe, compiled languages? So, I built b&hellip;</p>
  <p>Taylor Otwell, <a href="https://x.com/taylorotwell/status/2128190652580352275" target="_blank" rel="noopener noreferrer">@taylorotwell</a></p>
</blockquote>

<p>After that, <a href="https://daily.dev/posts/laravel-go-enters-beta-a-full-stack-go-framework-alongside-laravel-rust-ikcv54lmt" target="_blank" rel="noopener noreferrer">daily.dev reports</a> that both frameworks are at 0.3 and expected to ship roughly weekly, and that Taylor is targeting January 4 for the stable release of both. I couldn't confirm either from Laravel's own pages, so take them as reported.</p>

<p>The launch post puts the trade-off this way: compared to Laravel Rust, Laravel Go "trades a bit of the 'magic' syntax, macros, and raw top-end speed (barely!) for very similar real-world speed and throughput." That's a claim, not a measurement. The rest of this post is the measurements.</p>

<h2>Getting started is the easy part</h2>

<p>If you write Go, there's nothing exotic here. From the <a href="https://laravel.com/go/docs/installation" target="_blank" rel="noopener noreferrer">installation docs</a>:</p>

<pre><code class="language-bash">curl -fsSL https://laravel.com/install.sh | sh
laravel new example-app --go
cd example-app
laravel migrate
laravel dev</code></pre>

<p>You need Go 1.27, Node.js LTS and Git. <code>laravel dev</code> serves on <code>http://127.0.0.1:8000</code>. The default database line in <code>.env</code> is <code>DATABASE_URL=postgres://postgres@127.0.0.1/laravel</code>. Two more commands you'll use at once: <code>laravel route:list</code> and <code>laravel list</code>.</p>

<p>The layout is what you'd guess. <code>routes/web.go</code>, <code>routes/api.go</code>, <code>handlers/</code>, <code>models</code>, <code>database/migrations/</code>, <code>services/services.go</code> and <code>bootstrap/app.go</code>. The Go module is always named <code>app</code>, so imports read <code>app/handlers/users</code>.</p>

<p>Routing, from the <a href="https://laravel.com/go/docs/routing" target="_blank" rel="noopener noreferrer">routing docs</a>:</p>

<pre><code class="language-go">func Web(route *routing.Router, cfg *config.Config) {
    route.Get(&quot;/users&quot;, users.Index)
    route.Get(&quot;/users/{user}&quot;, users.Show)
    route.Post(&quot;/users&quot;, users.Store)
}</code></pre>

<p>And a handler that binds a model from the route:</p>

<pre><code class="language-go">func Show(r *web.Request) *web.Response {
    post, err := model.FromRoute[models.Post](r, &quot;post&quot;)
    if err != nil {
        return web.Fail(err)
    }

    return web.JSON(post)
}</code></pre>

<p>That's the part I like as a Go developer. Handlers return a response value instead of writing to a <code>ResponseWriter</code>. Model binding uses generics. Errors go through <code>web.Fail</code>, so you keep the usual <code>if err != nil</code> shape. It reads like Go with a Laravel accent, not PHP in a Go costume.</p>

<p>Production is three commands, which is the real reason Go people will like this:</p>

<pre><code class="language-bash">npm run build
go build -o app .
./app</code></pre>

<p>One binary. Set <code>APP_ENV=production</code> and <code>APP_DEBUG=false</code>, and the docs put the health check at <code>/up</code>. There's no PHP-FPM pool, no Octane worker count and no <code>vendor/</code> folder to ship.</p>

<h2>Every benchmark I could find</h2>

<p>I'm putting these roughly in order from most official to least. Versions matter more than usual here. Laravel Go moved from 0.1.1 to 0.3.0 in a week, and most published numbers are older than that.</p>

<h3>Laravel's own run (Go 0.1.1, Rust 0.1.0)</h3>

<p>This is <a href="https://laravel.com/blog/laravel-rust-benchmark" target="_blank" rel="noopener noreferrer">Sam Rose's benchmark</a>, edited on December 3 to add Laravel Go. One fixed Laravel Cloud Pro replica per framework (1 vCPU and 4 GiB, per the <a href="https://github.com/laravel/laravel-framework-benchmarking-2026" target="_blank" rel="noopener noreferrer">benchmark repo</a>), each with its own MySQL 8.4 cluster, and PHP on Octane with FrankenPHP and 4 workers. k6 ramped from 1 to 2,000 requests per second over 20 minutes. The score is the best 10-second window with no failed requests.</p>

<table>
  <thead>
    <tr><th>Ramp test</th><th>Req/s</th><th>p50</th><th>p99</th><th>RAM</th></tr>
  </thead>
  <tbody>
    <tr><td>Laravel Rust</td><td>1,774</td><td>65 ms</td><td>137 ms</td><td>179 MB</td></tr>
    <tr><td>Beego (plain Go)</td><td>1,596</td><td>275 ms</td><td>940 ms</td><td>159 MB</td></tr>
    <tr><td>Laravel Go</td><td>1,294</td><td>120 ms</td><td>299 ms</td><td>380 MB</td></tr>
    <tr><td>Laravel PHP (Octane + FrankenPHP)</td><td>97</td><td>1,995 ms</td><td>2,707 ms</td><td>481 MB</td></tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th>Steady 50 req/s, 5 min</th><th>p50</th><th>p99</th><th>CPU</th><th>RAM</th></tr>
  </thead>
  <tbody>
    <tr><td>Laravel Go</td><td>58 ms</td><td>100 ms</td><td>7.2%</td><td>180 MB</td></tr>
    <tr><td>Laravel Rust</td><td>62 ms</td><td>117 ms</td><td>4.2%</td><td>16 MB</td></tr>
    <tr><td>Laravel PHP</td><td>78 ms</td><td>127 ms</td><td>52.4%</td><td>134 MB</td></tr>
  </tbody>
</table>

<p>Go served 73% of Rust's peak. At low load it had the best p50 and p99 of the three Laravels, but it used 180 MB of RAM against Rust's 16 MB. Hold on to that number, because the later runs I found measured far less.</p>

<table>
  <thead>
    <tr><th>Build and wake (Laravel Cloud, M4 Pro locally)</th><th>Go</th><th>Rust</th><th>PHP</th></tr>
  </thead>
  <tbody>
    <tr><td>Median cold build on Laravel Cloud</td><td>1m 4s</td><td>3m 1s</td><td>27s</td></tr>
    <tr><td>Median wake from sleep</td><td>184 ms</td><td>154 ms</td><td>712 ms</td></tr>
    <tr><td>Cold local build</td><td>8.7 s</td><td>19.4 s</td><td>none</td></tr>
    <tr><td>Incremental local build (one new route)</td><td>1.2 s</td><td>1.1 s</td><td>none</td></tr>
  </tbody>
</table>

<h3>The 0.3.0 runs: where "neck and neck" comes from</h3>

<p>The first of two v0.3.0 runs I found is a <a href="https://github.com/clyr-inc/laravel-rust-go-benchmark" target="_blank" rel="noopener noreferrer">community repo from clyr-inc</a>, published in December 2026: Laravel Rust 0.3.0 (Rust 1.100.1, mimalloc), Laravel Go 0.3.0 (Go 1.27.5, pgx), PostgreSQL 16 with a 1,000-row <code>users</code> table, Docker Compose on Apple Silicon, and a custom Go load client. The PHP side is Laravel 12 on PHP 8.3-FPM, not Octane. Every run reports zero errors.</p>

<table>
  <thead>
    <tr><th>Route</th><th>Go req/s</th><th>Rust req/s</th><th>Go as share of Rust</th></tr>
  </thead>
  <tbody>
    <tr><td><code>GET /api/ping</code> (no database, 50 connections)</td><td>91,096</td><td>111,478</td><td>82%</td></tr>
    <tr><td><code>GET /api/users</code> (10 rows through the ORM)</td><td>48,548</td><td>50,091</td><td>97%</td></tr>
    <tr><td><code>GET /api/users/1</code> (one row through the ORM)</td><td>57,218</td><td>52,357</td><td>109%</td></tr>
    <tr><td><code>GET /api/users-summary</code> (1,000 rows plus app-side math, 25 connections)</td><td>4,443</td><td>9,309</td><td>48%</td></tr>
  </tbody>
</table>

<p>Laravel PHP 12 on FPM managed about 1,000 requests per second on the first three routes and 829 on the summary. That's the same order-of-magnitude gap the other runs show.</p>

<p>Look at the ORM rows. On the two plain lookups, Go is within 3% of Rust, and on the single-row route it's ahead. That's the neck-and-neck result, and it's real. But the ping route says Rust is 22% faster when there's no database to wait on, and the summary route, which does actual work on 1,000 rows, has Rust at 2.1x. So "neck and neck" holds when your handler is a thin wrapper around one query. It doesn't hold when your handler computes.</p>

<p>The same repo has the memory and build figures I wanted:</p>

<table>
  <thead>
    <tr><th></th><th>Go</th><th>Rust</th><th>PHP 12 (FPM + Nginx)</th></tr>
  </thead>
  <tbody>
    <tr><td>Cold full build, deps included</td><td>16.3 s</td><td>88.4 s</td><td>none</td></tr>
    <tr><td>Binary size</td><td>47 MB</td><td>54 MB</td><td>n/a</td></tr>
    <tr><td>Container memory at start</td><td>4.0 MiB</td><td>16.7 MiB</td><td>30.1 MiB</td></tr>
    <tr><td>Container memory after the run</td><td>32.2 MiB</td><td>103.6 MiB</td><td>149.3 MiB</td></tr>
  </tbody>
</table>

<p>Go used less memory than Rust here, the opposite of Laravel's own run. The README names no author, gives no p99 or CPU percentages and states no container limits, so I'd treat it as a good sign, not a verdict.</p>

<h3>What 0.3.0 changed for Go itself</h3>

<p>Most of the "Go caught up" story rests on one article: <a href="https://dev.to/yichokd/laravel-rust-go-030-benchmarked-direct-db-drivers-67x-faster-go-validation-and-real-upgrade-lb3" target="_blank" rel="noopener noreferrer">Yuichi Okada's v0.2.0 to v0.3.0 comparison</a> on an Apple M4 Max with MySQL 8.4 (100 users, 100,000 posts), load from <code>oha</code>, all responses HTTP 200. The article gives little method beyond that, so read it as one data point.</p>

<table>
  <thead>
    <tr><th>Workload</th><th>Go 0.2.0</th><th>Go 0.3.0</th><th>Rust 0.3.0</th><th>Go as share of Rust</th></tr>
  </thead>
  <tbody>
    <tr><td>Nested JSON validation (50 connections)</td><td>2,673</td><td>17,965</td><td>129,706</td><td>14%</td></tr>
    <tr><td>1,000-row ORM hydration (20)</td><td>2,019</td><td>2,939</td><td>4,133</td><td>71%</td></tr>
    <tr><td>Eager load 500 posts (20)</td><td>2,063</td><td>2,619</td><td>3,181</td><td>82%</td></tr>
    <tr><td>Eager load 2,000 posts (10)</td><td>571</td><td>688</td><td>780</td><td>88%</td></tr>
    <tr><td>Cursor pagination, 100k rows (50)</td><td>30,395</td><td>31,947</td><td>72,684</td><td>44%</td></tr>
    <tr><td>Ping (50)</td><td>109,932</td><td>115,227</td><td>147,822</td><td>78%</td></tr>
  </tbody>
</table>

<p>The table is easier to read in motion. The first tab is four bouncing balls, one each for Go and Rust on v0.2.0 (top) and on v0.3.0 (bottom). The faster the framework, the faster its ball. Every other tab races one route, with the four runners serving the same 10,000 requests to one finish line. Speed it up or slow it down to see where the upgrade mattered.</p>

<div data-blog-activity="laravel-go-race"></div>

<p>Go gained most where it was weakest: validation went 6.72x, ORM hydration about 46%. Rust moved between 0% and 10%, because its 0.3.0 mostly swapped <code>sqlx</code> for direct database drivers. Go's peak memory under heavy ORM load fell from 239 MB to 149.5 MB. Rust's rose from 360 MB to 422 MB.</p>

<p>Read the last column before you repeat "neck and neck". Validation is still a 7.2x gap, down from 47.5x. Big improvement, still a gap. The GIF below mixes the clyr-inc routes from above with Okada's validation run. They ran on different machines, so compare each pair, not the frames to each other:</p>

<p><img src="/blog-assets/laravel-go-what-is-it-should-go-developers-use-it/photo-finish.gif" alt="Animated bars comparing Laravel Go and Laravel Rust at v0.3.0 on five routes. Ping: Go is 82 percent of Rust. Users list through the ORM: 97 percent. Single user through the ORM: 109 percent, Go ahead. Users summary over 1,000 rows: 48 percent. Nested JSON validation: 14 percent." /></p>

<h3>On something that looks like an app</h3>

<p>Micro-routes exaggerate framework differences. <a href="https://github.com/emmpaul/laravel-php-vs-rust-vs-go" target="_blank" rel="noopener noreferrer">This repo</a> runs a mini Twitter and a mini shop on PostgreSQL 19 with k6, on an M3 Pro. Its versions are older (Go 0.1.0, Rust 0.1.4), but the workloads look more like real apps:</p>

<table>
  <thead>
    <tr><th>Scenario</th><th>PHP (Octane)</th><th>Go</th><th>Rust</th><th>Go as share of Rust</th></tr>
  </thead>
  <tbody>
    <tr><td>Twitter read</td><td>2,965</td><td>13,893</td><td>15,541</td><td>89%</td></tr>
    <tr><td>Twitter mixed</td><td>2,992</td><td>11,352</td><td>12,090</td><td>94%</td></tr>
    <tr><td>Shop browse</td><td>3,419</td><td>15,464</td><td>15,091</td><td>102%</td></tr>
    <tr><td>Shop checkout</td><td>1,121</td><td>3,037</td><td>3,271</td><td>93%</td></tr>
    <tr><td>Shop hot path</td><td>676</td><td>1,337</td><td>1,413</td><td>95%</td></tr>
  </tbody>
</table>

<p>Throughput is close, 89% to 102%. Tail latency is less so. At the checkout, p99 was 684 ms for PHP, 313 ms for Go and 208 ms for Rust. On the Twitter read it was 217, 85 and 46 ms. So on those two scenarios Go is within 11% of Rust on requests per second, but its p99 was about 1.5x and 1.9x longer.</p>

<p>The number I'd act on is CPU per request. <a href="https://www.web-developpeur.com/en/blog/laravel-go-benchmark-rust-php" target="_blank" rel="noopener noreferrer">Odilon Hugonnot's v0.2.0 benchmark</a> (PostgreSQL, a laptop under WSL2, <code>oha</code>) measured CPU per list request at 200 req/s. The application side used 0.38 ms for plain Go with <code>pgx</code>, 0.40 ms for Laravel Rust and 1.05 ms for Laravel Go, so 2.6x Rust. His profile put about a third of Laravel Go's CPU in ORM row reads, with <code>reflect.Type.Implements</code> at 12.9% and a regex check for <code>FOR UPDATE</code> at 4.4%. At the time the fix was a pull request on the dev branch, not in a release.</p>

<p>Plain Go doing the same query was as cheap as Rust, so the cost is the framework, not the language. Whether 0.3.0 fixed it, I can't tell you. The 45% ORM hydration gain points that way, but I haven't seen anyone re-profile.</p>

<h3>Community runs on older versions</h3>

<p>Three more, each with different hardware and database. I'm listing versions because they don't line up.</p>

<table>
  <thead>
    <tr><th>Run</th><th>Setup</th><th>Go</th><th>Rust</th><th>Go as share of Rust</th></tr>
  </thead>
  <tbody>
    <tr><td><a href="https://dev.to/hafiz619/laravel-go-vs-laravel-rust-i-repeated-the-benchmark-on-hetzner-vps-1b3h" target="_blank" rel="noopener noreferrer">Hetzner repeat</a> (Go 0.1.1, Rust 0.1.5)</td><td>1 dedicated vCPU, MySQL 8.4</td><td>2,014 req/s</td><td>2,830 req/s (k6 was the limit)</td><td>71% at most</td></tr>
    <tr><td>Same post</td><td>EUR 7 VPS, 2 shared vCPU</td><td>1,100 req/s</td><td>1,477 req/s</td><td>74%</td></tr>
    <tr><td>Same post</td><td>Same VPS booted with 1 vCPU, 961 MiB</td><td>510 req/s</td><td>773 req/s</td><td>66%</td></tr>
    <tr><td><a href="https://dev.to/fajarhide/laravel-php-vs-laravel-go-vs-laravel-rust-i-ran-laravels-own-benchmark-on-one-core-each-3mf" target="_blank" rel="noopener noreferrer">One core each</a> (Go 0.1.1, Rust 0.1.0)</td><td>App, MySQL and k6 pinned to separate cores</td><td>1,500 req/s</td><td>1,825 req/s</td><td>82%</td></tr>
  </tbody>
</table>

<p>The one-core run is the friendliest to Go, and it has the best low-load numbers I saw: at a steady 50 req/s, Go's p50, p95 and p99 were 1.9, 3.6 and 4.9 ms against Rust's 1.6, 2.3 and 3.0 ms. Both are tiny. Laravel PHP was 16.4, 45.5 and 51.0 ms. At around 1,350 req/s, Go's p95 was 14.3 ms and Rust's was 5.5 ms.</p>

<p>The Hetzner author found the part that worries me more than throughput. On the 1 vCPU box, Go's p95 hit k6's 5-second timeout and stayed there, with about 12% of requests timing out. Rust levelled off near 770 req/s with zero failures. Go lost on speed there, and it degraded harder once it was overloaded. The one-core run saw only 15 Go timeouts in total, so this depends on the box.</p>

<p>The <a href="https://mrpunyapal.dev/blog/laravel-php-go-rust-benchmark" target="_blank" rel="noopener noreferrer">third run</a> (Go 0.1.0, Rust 0.1.2, SQLite on WSL2) carries a warning that applies to everyone: on a matched 442-byte JSON route, Octane with FrankenPHP beat both Go and Rust on every metric. The author also found that SQLite database-session writes on read-only GETs caused most of the p99 tail latency, not the language. Switching Go to cookie sessions took one 10,000-post route from 633 to 2,175 req/s at 10 connections. If you benchmark your own app, check your session driver before you blame the framework.</p>

<h2>What I take from all of it</h2>

<p>Put the runs next to each other and a pattern shows up.</p>

<ul>
  <li><strong>Throughput:</strong> across every run Go lands between 14% and 109% of Rust, and the spread tells you more than the average. On database-bound app mixes it's 89% to 102% (the mini Twitter and shop, the clyr ORM routes, the post list in the v0.2.0 run). On CPU-bound work it's 14% to 48% (validation, cursor pagination, the 1,000-row summary).</li>
  <li><strong>Against PHP:</strong> Laravel's run has Go at 13x and Rust at 18x a tuned Octane app, and the Hetzner author measured both at 9.8x to 22.2x Octane on the same box. The one exception is the SQLite run on a matched JSON route, where Octane with FrankenPHP beat both. Your PHP baseline decides the number.</li>
  <li><strong>CPU:</strong> at 50 req/s Go used about 1.3x to 1.8x Rust's CPU. Laravel's run: 7.2% against 4.2%. Hetzner: 3.9% against 2.3%, and 13.9% against 7.7%. One core each: 4.9% against 3.8%. Per request inside the app it was 2.6x at v0.2.0, which is a lot for a metered bill.</li>
  <li><strong>Memory:</strong> the runs disagree, and the answer moved with the version. Laravel's run had Go at 180 MB and Rust at 16 MB at steady load. The one-core run had 34 MB and 29 MB. In the two v0.3.0 runs Go used less than Rust: 32 MiB against 104 MiB in clyr's, and 150 MB against 422 MB under heavy ORM load in Okada's.</li>
  <li><strong>Build time:</strong> Go wins every cold build, from nearly 3x to over 5x (16 s against 88 s, 40 s against 205 s, 1m 4s against 3m 1s). Incremental builds are close on Laravel's M4 Pro numbers, but the one-core run measured 2.2 s for Go and 1m 12.6 s for Rust after touching app code. If your CI builds from scratch, Go is the cheaper pipeline.</li>
  <li><strong>Overload:</strong> this is Go's weak spot. On the 1 vCPU Hetzner box about 12% of Go's requests timed out where Rust had none, and at peak in Laravel's run Go's p99 was 299 ms against Rust's 137 ms.</li>
</ul>

<p>So is it neck and neck? On a database-bound app, close enough that I wouldn't pick on throughput. On CPU-bound work, no, and that's the number I'd re-measure first on 0.3.0. Two caveats on the whole set. The only v0.3.0 benchmarks I found are community runs, and one of them gives limited method notes. Laravel's own run only covers Go 0.1.1. I found no Laravel-published run on 0.3.0, and the official v0.3.0 release notes list no performance work.</p>

<h2>Where I'm putting Go and where I'm putting Rust</h2>

<p>I've started planning the move and done the first bit of work. Most of what I'm moving is going to Rust. Go is a really good place for some of it. I'm sorting my Laravel PHP apps by what each endpoint does, and here's the split.</p>

<ul>
  <li><strong>Rust for most of it.</strong> The numbers that decide a bill are CPU per request, tail latency and how a service behaves when it's overloaded. Rust is ahead on all three in the runs above: 2.6x less app CPU per request at v0.2.0, a p99 that's 1.5x to 1.9x better, and no timeouts on the 1 vCPU box where Go timed out.</li>
  <li><strong>Go for CRUD-shaped services:</strong> auth, billing callbacks, admin APIs, anything that's mostly one query and a JSON response. Throughput is 89% to 102% of Rust there, cold builds take 16 to 64 seconds, and I write Go every day, so I can debug it at 2 a.m. Getting started is also the easiest of the three.</li>
  <li><strong>PHP stays</strong> where the app leans on the Laravel ecosystem and its traffic is low. At around 10 requests per second the instance count is the same in every language, so a rewrite saves nothing.</li>
</ul>

<p>Before moving anything I'd do two cheap things first. Turn on Octane for the PHP app, because the Octane run on matched JSON beat Go and Rust. Then replay my own traffic against a Laravel Go copy of one endpoint, with my real database and my real session driver, because every number above came from a tiny app with 200 to 100,000 rows.</p>

<h2>Check these before you commit</h2>

<ul>
  <li><strong>It's a beta.</strong> The installation pages say releases before 1.0 may include breaking changes, and v0.3.0's notes point to an upgrade guide while v0.2.0 added an upgrade agent skill. Budget time for upgrades.</li>
  <li><strong>The Go MySQL driver had a TLS bug in v0.1.1.</strong> The Hetzner author reports that against a remote server with <code>tls=true</code>, v0.1.1 checked the certificate against 127.0.0.1 instead of the real host, and says the fix was merged after v0.2.0. Confirm on your version if you connect to a managed database.</li>
  <li><strong>0.3.0 has upgrade gotchas.</strong> Okada lists four. Eager loading now selects explicit columns instead of <code>table.*</code>, so struct fields with no database column need <code>db:&quot;-&quot;</code> or MySQL returns error 1054. CSRF mismatches now return 403 with an <code>X-CSRF-Error: token-mismatch</code> header instead of 419, which silently breaks a <code>fetch()</code> check for 419. <code>auth.Authenticatable</code> and <code>auth.MustVerifyEmail</code> are now compile-time constraints. And <code>laraveltest.WithSession</code> rejects <code>SESSION_DRIVER=cookie</code>, so use <code>memory</code> in unit tests.</li>
  <li><strong>The framework is young, and largely agent-written.</strong> Hugonnot's post of December 7 counts 1,731 commits in the repo, the first on November 10, and says 1,475 of them (85%) are signed by <code>ampagent</code>, the account of the coding agent Amp, with Taylor as co-author. GitHub shows 1,792 commits on <code>laravel/go-framework</code> now, and <code>ampagent</code> appears next to <code>taylorotwell</code> on the recent ones, but I didn't recount. That isn't a problem on its own, but it means your tests and review matter more than usual.</li>
  <li><strong>The framework repo has no GitHub releases.</strong> <code>laravel/go-framework</code> lists none, and the app repo's notes say which <code>go.laravel.com</code> version to require. Pin it.</li>
  <li><strong>None of it ran on Lambda or Fargate.</strong> Every benchmark above ran on Laravel Cloud, Hetzner, WSL2 or a laptop. If you run AWS containers or functions, your numbers will differ.</li>
</ul>

<p>Hope you enjoyed this one. If you've already put an endpoint on Laravel Go, I'd like to hear how it held up under your own traffic.</p>

<p>Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
