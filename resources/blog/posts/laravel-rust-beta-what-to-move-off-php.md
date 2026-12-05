---
title: "Laravel Rust Is in Beta. Here's What I'd Move Off PHP, and What I Wouldn't"
seoTitle: "Laravel Rust Beta: What I'd Move Off PHP, and Why"
slug: "laravel-rust-beta-what-to-move-off-php"
brief: "Laravel Rust and Laravel Go shipped as betas this week. Here's how I'd judge them as someone running Laravel PHP on Lambda, Fargate and EC2: every benchmark gap against PHP and Go, what it's worth at your traffic, what doesn't carry over, and a checklist for what to move."
publishedAt: "2099-06-01T18:00:00.000Z"
draft: true
draftToken: "31c204eac2a6c262b2c7b52b302bef44"
readTimeInMinutes: 15
coverImageUrl: "/blog-assets/laravel-rust-beta-what-to-move-off-php/cover.jpg"
reactionCount: 0
responseCount: 0
replyCount: 0
tags:
  - name: Laravel
    slug: laravel
  - name: Rust
    slug: rust
  - name: AWS
    slug: aws
  - name: Devops
    slug: devops
---

<p>I run Laravel PHP on AWS in three shapes. Some apps are on Lambda through <a href="/blog/serverless-laravel-on-aws-lambda-with-bref-and-terraform">Bref</a>, some are containers on <a href="/blog/serverless-laravel-containers-with-ecs-fargate-app-runner-and-terraform">ECS Fargate</a>, and a few still sit on a plain <a href="/blog/deploying-a-laravel-application-to-amazon-ec2-using-terraform">EC2 box built with Terraform</a>. So when Taylor Otwell shipped the first beta of Laravel Rust on December 1, and Laravel Go the next day, my first thought wasn't "cool". It was "which of my endpoints would this actually help, and what would it cost me?"</p>

<p>I haven't run either one in production yet. No Rust toolchain on this laptop, no load test of my own. This post is the evaluation I did before touching it: what shipped, what Laravel's own numbers really measure, what doesn't carry over from PHP, and where I'd draw the line.</p>

<p>Start with the numbers. Below is Laravel's own ramp test, replayed. Traffic climbs from 1 to 2,000 requests per second, and each framework keeps up until it hits the peak it reached in the benchmark. Speed it up to 8x and watch where Laravel PHP gives out.</p>

<div data-blog-activity="laravel-load-race"></div>

<p>And here's every number behind it, including the steady-load, build-time and wake-from-sleep tests. Switch tests and metrics, change what you compare against, and add the plain Rust, Go, Ruby and Python frameworks if you want them. I'll explain what these numbers do and don't measure right after.</p>

<div data-blog-activity="laravel-benchmark"></div>

<h2>What actually shipped</h2>

<p>Laravel Rust isn't a PHP runtime or a compiler for your existing app. It's a new framework that brings Laravel's conventions to Rust. In <a href="https://laravel.com/blog/introducing-laravel-for-rust" target="_blank" rel="noopener noreferrer">Taylor's announcement</a> he calls it "not a blind port of Laravel to Rust" but "Laravel reimagined in idiomatic Rust." It's built on Axum and Tokio, so handlers, database queries, Redis, queues, S3, SQS and WebSockets are all async. Your app compiles into one binary, migrations included.</p>

<p>The feature list is close to Laravel PHP: routing, middleware, validation, sessions, auth, an ORM with migrations, queues with chains and batches, a scheduler, mail (Resend and SES transports), broadcasting with a Reverb server written in Rust, full Inertia support, OpenTelemetry tracing, and testing helpers. It also adds something new to Laravel altogether: durable workflows that can sleep for days on your existing queue workers. The announcement says it's "near feature parity to Laravel PHP," with the remaining gaps closing "within the coming weeks."</p>

<p>Laravel Go followed on December 2 (<a href="https://laravel.com/blog/introducing-laravel-for-go" target="_blank" rel="noopener noreferrer">announcement</a>). Same feature set, but built directly on Go's standard <code>net/http</code> and goroutines with no third-party web framework underneath. Your app is an <code>http.Handler</code>, so existing Go middleware plugs in.</p>

<p>Here's what I confirmed on the docs and on GitHub as of today:</p>

<table>
  <thead>
    <tr><th></th><th>Laravel Rust</th><th>Laravel Go</th></tr>
  </thead>
  <tbody>
    <tr><td>App repo</td><td><a href="https://github.com/laravel/rust" target="_blank" rel="noopener noreferrer">laravel/rust</a></td><td><a href="https://github.com/laravel/go" target="_blank" rel="noopener noreferrer">laravel/go</a></td></tr>
    <tr><td>Framework repo</td><td><code>laravel/rust-framework</code></td><td><code>laravel/go-framework</code></td></tr>
    <tr><td>Latest release</td><td>v0.2.0 (Dec 4)</td><td>v0.2.0 (Dec 4)</td></tr>
    <tr><td>Toolchain</td><td>Rust 1.99 or later</td><td>Go 1.27 or later</td></tr>
    <tr><td>Built on</td><td>Axum + Tokio</td><td><code>net/http</code> + goroutines</td></tr>
    <tr><td>Default database</td><td>PostgreSQL (MySQL, MariaDB, SQLite supported)</td><td>PostgreSQL (MySQL, MariaDB, SQLite supported)</td></tr>
    <tr><td>License</td><td>MIT</td><td>MIT</td></tr>
  </tbody>
</table>

<p>Both installation pages carry the same warning: "Releases before 1.0 may include breaking changes to APIs and configuration." Laravel's <a href="https://laravel.com/blog/laravel-rust-and-laravel-cloud-for-every-framework" target="_blank" rel="noopener noreferrer">launch post</a> says they plan to call Laravel Rust stable "after about six to eight weeks of feedback." And it's already moving: Laravel Rust went from v0.1.0 to v0.2.0 in five days.</p>

<p>Getting started is one CLI for both languages. From the <a href="https://laravel.com/rust/docs/installation" target="_blank" rel="noopener noreferrer">installation guide</a>:</p>

<pre><code class="language-bash">curl -fsSL https://laravel.com/install.sh | sh
laravel new example-app
cd example-app
laravel dev</code></pre>

<p><code>laravel new</code> asks which language you want (or takes <code>--rust</code> / <code>--go</code>). One gotcha: Herd and the old Composer installer also ship a <code>laravel</code> command. Run <code>laravel --version</code> and make sure the output starts with <code>Laravel CLI</code> before you blame the framework for anything.</p>

<p>Laravel PHP isn't going anywhere, by the way. In his <a href="https://laravel.com/blog/a-letter-to-the-laravel-community" target="_blank" rel="noopener noreferrer">letter to the community</a> Taylor writes that Laravel PHP "is not going anywhere, and it is not entering maintenance mode," and that both frameworks will be developed in parallel. Nobody has to migrate. That makes this an opt-in decision, which is exactly why it deserves a checklist instead of a vibe.</p>

<h2>What the 18x number really measures</h2>

<p>The headline is "18x faster than Laravel PHP." It comes from Sam Rose's <a href="https://laravel.com/blog/laravel-rust-benchmark" target="_blank" rel="noopener noreferrer">benchmark post</a> (published December 1, edited December 3 to add Laravel Go), and it's honest about its method. Read the method before you quote the number.</p>

<p>The setup: the same tiny JSON API in seven frameworks. Two endpoints, <code>/api/v1/chirps</code> (a paginated list) and <code>/api/v1/chirps/:id</code>, with an 80/20 traffic split. Each app ran on one Laravel Cloud Pro instance, which the <a href="https://github.com/laravel/laravel-framework-benchmarking-2026" target="_blank" rel="noopener noreferrer">benchmark repo</a> lists as 1 vCPU / 4 GiB in Canada Central, with its own MySQL 8.4 cluster holding only 200 chirps and 10 authors. k6 ran from a separate 2 vCPU machine and ramped from 1 to 2,000 requests per second over 20 minutes. Each framework's score is its best 10-second window with zero failed requests.</p>

<p>The seven contenders, as the repo lists them:</p>

<table>
  <thead>
    <tr><th>Framework</th><th>Language</th><th>Stack in the benchmark</th></tr>
  </thead>
  <tbody>
    <tr><td>Laravel Rust</td><td>Rust</td><td>Laravel Rust 0.1.0, built-in MySQL support</td></tr>
    <tr><td>Laravel Go</td><td>Go</td><td>Go 1.27.4, Laravel Go 0.1.1, built-in MySQL support</td></tr>
    <tr><td>Laravel PHP</td><td>PHP</td><td>Laravel 13, Eloquent, Octane on FrankenPHP, PHP 8.5, 4 workers</td></tr>
    <tr><td>Rocket</td><td>Rust</td><td>Rocket 0.5 with SeaORM</td></tr>
    <tr><td>Beego</td><td>Go</td><td>Beego 2 with Beego ORM</td></tr>
    <tr><td>Rails</td><td>Ruby</td><td>Rails 8.1, Active Record, Puma</td></tr>
    <tr><td>Django</td><td>Python</td><td>Django 5.2, Django REST Framework, Gunicorn</td></tr>
  </tbody>
</table>

<p>Rocket and Beego matter more than they look. They're plain Rust and plain Go frameworks, so they show whether Laravel's conventions cost anything on top of the language.</p>

<p>Three caveats before any number:</p>

<ul>
  <li><strong>The PHP baseline was already tuned.</strong> The README says the PHP app ran on Octane with FrankenPHP, with config and route caching on. This isn't Rust against a cold PHP-FPM pool. If you're on FPM today, your gap is probably wider, and Octane is the cheaper experiment to run first.</li>
  <li><strong>The app is deliberately tiny.</strong> The post says it plainly: "results for more complex apps will be different to what you see in this post." Two read-only endpoints on 200 rows measure framework overhead. In your app, the database and third-party APIs probably eat most of the time.</li>
  <li><strong>It's Laravel's benchmark of Laravel's product,</strong> on Laravel's cloud. The method is public and repeatable, which I respect, but nobody independent has rerun it yet.</li>
</ul>

<p>With that in mind, go back to the explorer at the top and flip between the ramp and the steady test. The gap you see changes completely depending on which one you pick.</p>

<h2>The gaps, in numbers</h2>

<p>Here are the three Laravels against each other. "Better" means more requests, or less latency, CPU, memory or time. I worked out each ratio from the benchmark numbers in the explorer above.</p>

<table>
  <thead>
    <tr><th>Metric</th><th>Rust vs PHP</th><th>Go vs PHP</th><th>Rust vs Go</th></tr>
  </thead>
  <tbody>
    <tr><td>Peak RPS (ramp)</td><td>18.3x more</td><td>13.3x more</td><td>1.37x more</td></tr>
    <tr><td>p50 at peak (ramp)</td><td>30.7x lower</td><td>16.6x lower</td><td>1.8x lower</td></tr>
    <tr><td>p99 at peak (ramp)</td><td>19.8x lower</td><td>9.1x lower</td><td>2.2x lower</td></tr>
    <tr><td>RAM at peak (ramp)</td><td>2.7x less</td><td>1.3x less</td><td>2.1x less</td></tr>
    <tr><td>CPU at 50 RPS</td><td>12.5x less</td><td>7.3x less</td><td>1.7x less</td></tr>
    <tr><td>RAM at 50 RPS</td><td>8.4x less</td><td>1.3x <em>more</em></td><td>11.3x less</td></tr>
    <tr><td>p99 at 50 RPS</td><td>1.1x lower</td><td>1.3x lower</td><td>1.2x <em>higher</em></td></tr>
    <tr><td>Median cold build</td><td>6.7x <em>slower</em></td><td>2.4x <em>slower</em></td><td>2.8x <em>slower</em></td></tr>
    <tr><td>Median wake from sleep</td><td>4.6x faster</td><td>3.9x faster</td><td>1.2x faster</td></tr>
  </tbody>
</table>

<p>Six things in that table changed how I think about this.</p>

<h3>1. Throughput: PHP falls over early, Rust and Go keep going</h3>

<p>Laravel Rust peaked at 1,774 requests per second, Laravel Go at 1,294, Laravel PHP at 97. The repo also logs <em>when</em> each best window happened in the 20-minute ramp: PHP at 1m 10s, Go at 13m 0s, Rust at 17m 40s. Since the ramp climbs about 100 RPS a minute, PHP's best clean window came about a minute in, at roughly 100 RPS, and it never managed a higher one without failed requests. One vCPU running four Octane workers ran out of room at around 100 RPS. That's the cliff behind the 18x.</p>

<h3>2. Latency under load is a queueing story, not a speed story</h3>

<p>At peak, PHP's p50 was 1,995 ms against Rust's 65 ms. That's 30x, and it's the scariest number in the post. But it isn't PHP taking two seconds to render JSON. It's requests waiting in line behind a saturated CPU. Look at the steady 50 RPS test, where nothing is saturated: p50 is 78 ms for PHP, 62 ms for Rust, 58 ms for Go. At p99 it's 127, 117 and 100 ms. Sam says it directly: "Latency is comparable for all of the frameworks under manageable load, the key difference is CPU use."</p>

<p>Your users won't feel 10 to 27 ms. They will feel the cliff if your traffic spikes past what your PHP fleet can absorb.</p>

<h3>3. CPU is the real gap, and CPU is the bill</h3>

<p>Same 50 requests per second, five minutes: Laravel PHP used 52.4% of the vCPU, Laravel Go 7.2%, Laravel Rust 4.2%. That's 12.5x between PHP and Rust for identical work. On Fargate or EC2 you pay for that vCPU whether it's busy or not, so this ratio decides how many tasks you run, not how fast a page feels.</p>

<h3>4. Laravel Go is fast but not light</h3>

<p>This one surprised me. At 50 RPS, Laravel Go peaked at 180 MB of RAM, more than Laravel PHP's 134 MB and more than 11 times Laravel Rust's 16 MB. Plain Beego did the same work in 18 MB, so it isn't Go itself. It's something in Laravel Go 0.1.1. It's a beta and may well get fixed, but today, if you're packing many small services onto memory-priced tasks, Rust and Go are not interchangeable.</p>

<h3>5. Laravel's conventions don't cost throughput</h3>

<p>I expected the Laravel layer to cost something against the bare frameworks. In Rust, it didn't. Laravel Rust beat Rocket on peak RPS (1,774 against 1,623) and on tail latency at peak (p99 137 ms against 213 ms). In Go, Laravel Go trailed Beego on peak RPS by about 19% (1,294 against 1,596), but its p99 at peak was about three times better (299 ms against 940 ms). Beego handled more requests, but a slice of them waited almost a second. For an API, I'd take Laravel Go's shape.</p>

<h3>6. The costs that go the other way</h3>

<p>Compiled languages pay at build time. Median cold build on Laravel Cloud was 27 seconds for PHP, 1m 4s for Laravel Go and 3m 1s for Laravel Rust, and the slowest Rust build of 100 took 6m 4s. That last one is the number to plan a hotfix around. Locally it's fine: on an M4 Pro, an incremental build after adding one route took 1.1 s for Rust and 1.2 s for Go. So the dev loop is quick, and your CI minutes and deploy times are what grow.</p>

<p>Wake from sleep goes in compiled languages' favor: a median platform restore of 154 ms for Laravel Rust, 184 ms for Go and 712 ms for PHP. At p99 the gap narrows to 363 ms against 981 ms. Those are Laravel Cloud's scale-to-zero restore times, not a full request and not an AWS Lambda cold start, so don't copy them into a Lambda cost model.</p>

<h2>What the gap is worth at your traffic</h2>

<p>An 18x throughput gap sounds like an 18x smaller bill. It usually isn't, because you can't run a fraction of an instance. If your whole app sits on one box at 20% CPU, Rust saves you exactly nothing.</p>

<p>So I built the model I wanted. Set your peak traffic, how much heavier your endpoint is than the benchmark's two-row lookup, and how hot you let a box get before scaling out. It sizes a 1 vCPU / 4 GB fleet for each Laravel and prices it. The default price is one Fargate task with 1 vCPU and 4 GB (Linux/x86, us-east-1, on-demand) running all month. Change it to whatever you pay.</p>

<div data-blog-activity="laravel-capacity"></div>

<p>A few runs with the defaults (5x heavier than the benchmark, scale out at 60% CPU, $42.53 per instance):</p>

<table>
  <thead>
    <tr><th>Peak traffic</th><th>Laravel PHP</th><th>Laravel Go</th><th>Laravel Rust</th><th>Monthly gap</th></tr>
  </thead>
  <tbody>
    <tr><td>10 req/s</td><td>1 instance</td><td>1 instance</td><td>1 instance</td><td>$0</td></tr>
    <tr><td>50 req/s</td><td>5 instances</td><td>1 instance</td><td>1 instance</td><td>about $170</td></tr>
    <tr><td>300 req/s</td><td>26 instances</td><td>2 instances</td><td>2 instances</td><td>about $1,020</td></tr>
    <tr><td>1,000 req/s</td><td>86 instances</td><td>7 instances</td><td>5 instances</td><td>about $3,440</td></tr>
  </tbody>
</table>

<p>These numbers come from the model, not from my bills. It assumes throughput scales linearly and that your database keeps up. The database is usually what breaks that assumption first. Still, the shape is the useful part. Below a few dozen requests per second the gap is a rounding error. Between Go and Rust it stays small at every size. Only once PHP needs a real fleet does a rewrite start to pay for itself.</p>

<h2>What doesn't carry over</h2>

<p>This is the part the "18x" headline skips. Moving an endpoint to Laravel Rust is a rewrite in a different language that happens to share vocabulary.</p>

<p>Here's a route file and a model-bound handler from the <a href="https://laravel.com/rust/docs/routing" target="_blank" rel="noopener noreferrer">routing docs</a>:</p>

<pre><code class="language-rust">use crate::http::handlers::users;

pub fn routes(route: &amp;mut Router) {
    route.get(&quot;/users&quot;, users::index);
    route.get(&quot;/users/{user}&quot;, users::show);
    route.post(&quot;/users&quot;, users::store);
}</code></pre>

<pre><code class="language-rust">use crate::models::Post;

pub async fn show(post: Post) -&gt; String {
    post.title
}</code></pre>

<p>If you know Laravel, you can read that in five seconds. Route model binding, a <code>404</code> when the record doesn't exist, handler modules instead of controllers. But nothing from your PHP codebase compiles into it. Here's what stays behind:</p>

<ul>
  <li><strong>Every Composer package.</strong> Whatever you've pulled in for permissions, media, billing, admin panels or PDFs has no Rust equivalent until someone writes one. The framework covers the core, but the ecosystem around Laravel PHP took fifteen years to build.</li>
  <li><strong>Your Eloquent habits.</strong> Relationships are never lazy-loaded. You load them up front with <code>with</code>, or you don't get them. That's a good default, and it'll also break every port that assumed <code>$post-&gt;author</code> would just work.</li>
  <li><strong>Your tests.</strong> Pest and PHPUnit suites don't run against a Rust binary. You'd write <code>#[laravel::test]</code> tests or hit the new service over HTTP.</li>
  <li><strong>API stability.</strong> Pre-1.0, with five tagged releases in its first week. Expect to rewrite small bits on upgrades until it hits 1.0.</li>
</ul>

<p>The frontend is the hopeful part. Both frameworks ship full Inertia support with React, Vue and Svelte, and new apps come with Inertia, React, TypeScript and Tailwind. I'd expect most page components to move over, but I'd check props shapes and the shared-data setup before I promised anyone that.</p>

<p>There's also a less obvious point in Laravel's own pitch. The announcement says it's built for a world where "humans will increasingly neither write nor manually read application code at scale," and every new app ships with agent skills. That's fine if an agent writes the code. Someone on your team still has to review it, debug it at 2am, and read a borrow checker error. If nobody on the team can do that, the 18x doesn't matter.</p>

<h2>Running it on AWS instead of Laravel Cloud</h2>

<p>The docs push Laravel Cloud hard, but the <a href="https://laravel.com/rust/docs/deployment" target="_blank" rel="noopener noreferrer">deployment guide</a> covers your own servers too, and it's refreshingly boring. Build one binary, put <code>public/</code>, <code>resources/views/</code> and <code>storage/</code> next to it, and run it under a process manager:</p>

<pre><code class="language-bash">cargo build --release
npm run build

./example-app migrate --force
./example-app</code></pre>

<p>Queue workers and the scheduler work the way they do in PHP. A long-running worker, plus one cron line:</p>

<pre><code class="language-bash">./example-app queue:work

* * * * * cd /path/to/example-app &amp;&amp; ./example-app schedule:run &gt;&gt; /dev/null 2&gt;&amp;1</code></pre>

<p>Here's how that maps to the three setups I actually run.</p>

<p><strong>EC2 or Lightsail.</strong> The easiest fit. A binary under systemd, the cron entry above, and a health check on <code>/up</code>, which returns <code>200</code> once the app has started. Deploying means replacing the binary and restarting the process. No PHP version, no extensions, no OPcache settings to keep in sync.</p>

<p><strong>ECS Fargate.</strong> Also a good fit, with three settings to get right. Set <code>SERVER_HOST=0.0.0.0</code>, because the server listens on <code>127.0.0.1:8000</code> by default and your ALB won't reach it. Trust your load balancer so <code>request.ip()</code> and generated URLs come out right:</p>

<pre><code class="language-rust">// src/app.rs
.with_middleware(|middleware, _| {
    middleware.trust_proxies([&quot;10.0.0.0/8&quot;]);
})</code></pre>

<p>Then watch the shutdown timing. On <code>SIGTERM</code> Laravel stops taking connections and waits <code>SERVER_SHUTDOWN_TIMEOUT</code> (20 seconds by default) for in-flight requests, then answers the rest with a <code>503</code>. ECS waits 30 seconds by default (<code>stopTimeout</code>) before it sends <code>SIGKILL</code>, so the defaults line up. If you raise one, raise the other. The docs also say to restart workers on every deploy because "a worker runs the code it was compiled with." On Fargate, a new task definition revision handles that for you.</p>

<p><strong>Lambda.</strong> This is where I'd slow down. Bref is a PHP runtime, so it doesn't apply. I didn't find a Lambda guide in either framework's docs. The documented model is a long-running server and a long-running <code>queue:work</code> process, not a function per event. You could probably put the HTTP side behind the <a href="https://github.com/aws/aws-lambda-web-adapter" target="_blank" rel="noopener noreferrer">AWS Lambda Web Adapter</a>, since it's just an HTTP server on a port, but that's my guess, not something Laravel documents or I've tested. The queue side doesn't map to SQS-triggered Lambdas at all without extra glue. If cold starts and memory cost on Lambda are the reason you're interested, the honest answer today is: unproven, wait for someone to publish numbers.</p>

<h2>Running PHP and Rust side by side</h2>

<p>You don't have to move the whole app. The benchmark post says it directly: "You can keep most of your app in PHP and move the busiest parts to Rust." On Laravel Cloud that means two apps in the same region sharing a database. On AWS, the way I'd do it is ALB path routing: one listener, two target groups, and the hot path forwarded to the Rust service.</p>

<p>This is an untested sketch to show the shape. Names are mine, and the path is made up:</p>

<pre><code class="language-hcl">resource &quot;aws_lb_target_group&quot; &quot;hrr_rust_api&quot; {
  name        = &quot;hrr-rust-api&quot;
  port        = 8000
  protocol    = &quot;HTTP&quot;
  vpc_id      = var.hrr_vpc_id
  target_type = &quot;ip&quot;

  health_check {
    path    = &quot;/up&quot;
    matcher = &quot;200&quot;
  }
}

resource &quot;aws_lb_listener_rule&quot; &quot;hrr_feed_to_rust&quot; {
  listener_arn = aws_lb_listener.hrr_https.arn
  priority     = 10

  action {
    type             = &quot;forward&quot;
    target_group_arn = aws_lb_target_group.hrr_rust_api.arn
  }

  condition {
    path_pattern {
      values = [&quot;/api/v1/feed*&quot;]
    }
  }
}</code></pre>

<p>The infrastructure is the easy part. Before I'd route real traffic, I'd want answers to three questions the docs don't settle for a mixed setup:</p>

<ul>
  <li><strong>Who owns the schema?</strong> Both frameworks ship their own migrations. Pick one app to own every table, and treat the other as a reader. Two migration histories against one database is how you get a 3am outage.</li>
  <li><strong>Can it read the PHP session?</strong> Both apps use <code>APP_KEY</code> for cookie and session encryption. I haven't seen anything saying a Rust app can decrypt a PHP session cookie. Until I have, I'd keep the moved endpoints stateless or token-authenticated.</li>
  <li><strong>Where do queued jobs go?</strong> A job pushed by PHP carries a PHP-serialized payload. Give each framework its own queue and don't assume one can consume the other's.</li>
</ul>

<h2>What I'd move, and what I wouldn't</h2>

<table>
  <thead>
    <tr><th>Workload</th><th>Call</th><th>Why</th></tr>
  </thead>
  <tbody>
    <tr><td>Hot, read-heavy JSON endpoints</td><td>Move (after 1.0)</td><td>Closest to what the benchmark measured. CPU savings show up directly in task count.</td></tr>
    <tr><td>Webhook ingest that mostly validates and enqueues</td><td>Move</td><td>Small surface, few packages, spiky traffic. Typed input structs fit well.</td></tr>
    <tr><td>New greenfield services</td><td>Try it now</td><td>Nothing to port. Pre-1.0 churn hurts less when there's no legacy.</td></tr>
    <tr><td>I/O-heavy queue consumers</td><td>Maybe</td><td>Async workers can hold many slow calls at once, but only if the job doesn't depend on PHP packages.</td></tr>
    <tr><td>Admin panels and back-office CRUD</td><td>Keep in PHP</td><td>Low traffic, heavy package use. The rewrite cost buys you nothing.</td></tr>
    <tr><td>Billing, auth flows, anything regulated</td><td>Keep in PHP</td><td>Stable code that works. Don't put it on a pre-1.0 framework.</td></tr>
    <tr><td>Apps that never go past a few dozen RPS</td><td>Keep in PHP</td><td>At 50 RPS the latency gap is about 10 ms. Tune Octane first.</td></tr>
    <tr><td>Bref Lambda functions</td><td>Wait</td><td>No documented Lambda path yet.</td></tr>
  </tbody>
</table>

<h2>Rust or Go?</h2>

<p>If I were starting a service tomorrow, I'd lean toward Laravel Go for most teams, and Taylor's own framing backs that up. He says Laravel Go "trades a bit of the 'magic' syntax, macros, and raw top-end speed (barely!)" for "super fast compile times" and simpler syntax. The numbers agree: about 3 times faster cold builds on Cloud (1m 4s against 3m 1s), and about 73% of Rust's peak throughput (1,294 against 1,774 RPS), which is still more than 13 times Laravel PHP. Go also plugs into the standard <code>net/http</code> ecosystem, which matters when you need an AWS SDK middleware or a tracing handler that already exists.</p>

<p>Pick Rust when memory is the constraint. At 50 RPS it peaked at 16M RAM against Go's 180M, and it led on tail latency in the ramp test. On Fargate, where you pay per GB-hour, that could decide which task size you need.</p>

<h2>My checklist before moving anything</h2>

<ol>
  <li><strong>Find the actual bottleneck.</strong> Pull p99 and CPU per endpoint from CloudWatch or your APM. If the slow part is a database query or a third-party API, a faster framework won't fix it.</li>
  <li><strong>Try Octane first.</strong> If you're on PHP-FPM, Octane is the cheap step, and it's what Laravel benchmarked against.</li>
  <li><strong>Price it.</strong> Work out the task count or instance size you'd drop at your real RPS. If the saving is $40 a month, the rewrite isn't worth it.</li>
  <li><strong>List the packages that endpoint touches.</strong> Any package with no Rust or Go equivalent means writing that code yourself.</li>
  <li><strong>Check who can review it.</strong> Someone on the team has to read Rust or Go during an incident, not just the agent that wrote it.</li>
  <li><strong>Settle schema, sessions and queues</strong> before the first deploy, using the three questions above.</li>
  <li><strong>Budget the build.</strong> Add roughly two to three minutes per cold Rust build to CI, or cache <code>target/</code>.</li>
  <li><strong>Wait for 1.0 for anything customers depend on.</strong> Laravel says six to eight weeks. Use that window to build something small and throwaway.</li>
</ol>

<p>My plan is exactly that last step. Build one throwaway endpoint in each framework, put it on Fargate behind a path rule, and load-test it against the Octane version of the same route. If the numbers hold up outside a 200-row demo, I'll write that post next.</p>

<p>Hope you enjoyed this one. If you've already put Laravel Rust or Laravel Go behind an ALB, I'd like to hear what broke.</p>

<p>Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
