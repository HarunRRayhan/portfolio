---
title: "Everything New in Laravel 13: The Complete Guide"
seoTitle: "Laravel 13: Release Date, New Features and Upgrading"
slug: "everything-new-in-laravel-13"
brief: "Laravel 13 shipped March 17, 2026. Release and support dates, PHP 8.3 requirement, AI SDK, vector search, attributes and the real upgrade changes."
publishedAt: "2026-03-23T09:00:00.000Z"
updatedAt: "2027-01-01T12:00:00.000Z"
readTimeInMinutes: 11
reactionCount: 0
responseCount: 0
replyCount: 0
sourceUrl: "https://web.archive.org/web/*/https://blog.harun.dev/everything-new-in-laravel-13"
coverImageUrl: "https://raw.githubusercontent.com/HarunRRayhan/blog-assets/main/covers/everything-new-in-laravel-13/cover.jpg"
tags:
  - name: "Laravel"
    slug: "laravel"
  - name: "PHP"
    slug: "php"
  - name: "webdev"
    slug: "webdev"
  - name: "AI"
    slug: "ai"
  - name: "Beginner Developers"
    slug: "beginners"
---
<p>Laravel 13 dropped on March 17, 2026, and I've spent the last two days digging through every commit, PR, and doc page. There's a lot to unpack here. This isn't one of those "minor version bump" releases. The framework took some real swings this time around.</p>
<p>I'm going to walk you through every major feature, the stuff that matters, and the stuff you'll actually use in your day-to-day work. We're talking PHP attributes across the entire framework, a first-party AI SDK, native vector search, passkey auth, and a bunch of smaller quality-of-life improvements that add up fast.</p>
<p>If you want the official changelog, check out the <a href="https://laravel.com/docs/13.x/releases">Laravel 13 release notes</a>. But if you want the practical breakdown with real code examples and honest opinions, keep reading.</p>
<p><strong>Short answer:</strong> Laravel 13 was released on March 17, 2026 and needs PHP 8.3 or newer. It adds a first-party AI SDK, vector search, JSON:API resources, queue routing, <code>Cache::touch()</code>, more PHP attributes, and origin-based request forgery protection. For most apps the upgrade from 12 is small.</p>
<p><em>Updated January 2027: I checked every example against the Laravel 13 docs and replaced the ones that were wrong, including the AI SDK, vector search, Boost and breaking changes sections.</em></p>
<h2>Release Date, PHP Versions and Support</h2>
<table>
<thead><tr><th>Version</th><th>PHP</th><th>Released</th><th>Bug fixes until</th><th>Security fixes until</th></tr></thead>
<tbody>
<tr><td>Laravel 12</td><td>8.2 to 8.5</td><td>February 24, 2025</td><td>August 13, 2026</td><td>February 24, 2027</td></tr>
<tr><td>Laravel 13</td><td>8.3 to 8.6</td><td>March 17, 2026</td><td>Q3 2027</td><td>March 17, 2028</td></tr>
</tbody>
</table>
<p>Those dates come from the <a href="https://laravel.com/docs/13.x/releases">official release notes</a>. If you're still on 12, its bug fixes have ended and security fixes stop in February 2027.</p>
<p><img src="https://images.pexels.com/photos/574069/pexels-photo-574069.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Developer working on laptop with code" />
<sub>Photo by <a href="https://www.pexels.com/@goumbik">Lukas Blazek</a> on <a href="https://www.pexels.com/photo/laptop-computer-showing-c-application-574069/">Pexels</a></sub></p>
<h2>PHP Attributes Everywhere</h2>
<p>This is the developer experience change I'm most excited about. Laravel 13 adds first-party PHP attributes across more of the framework. They're optional, so your existing code keeps working.</p>
<p><strong>Eloquent models</strong> can declare observers and scopes:</p>
<pre><code class="language-php">use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;

#[ObservedBy([UserObserver::class])]
#[ScopedBy([ActiveScope::class])]
class HrrUser extends Model
{
    // No registration code in booted()
}
</code></pre>
<p><strong>Queue jobs</strong> can set <a href="https://laravel.com/docs/13.x/queues#max-job-attempts-and-timeout">attempts and timeouts</a> on the class:</p>
<pre><code class="language-php">use Illuminate\Queue\Attributes\Timeout;
use Illuminate\Queue\Attributes\Tries;

#[Tries(5)]
#[Timeout(120)]
class HrrProcessPayment implements ShouldQueue
{
    use Queueable;
}
</code></pre>
<p><strong>Controllers</strong> can put <a href="https://laravel.com/docs/13.x/controllers#controller-middleware">middleware</a> and authorization on a class or a method:</p>
<pre><code class="language-php">use Illuminate\Routing\Attributes\Controllers\Authorize;
use Illuminate\Routing\Attributes\Controllers\Middleware;

#[Middleware('auth')]
class HrrCommentController
{
    #[Middleware('subscribed')]
    #[Authorize('create', [Comment::class, 'post'])]
    public function store(Post $post)
    {
        // create comment
    }
}
</code></pre>
<p>So what's going away? Nothing. The old properties and methods still work. Attributes just keep the configuration next to the code it affects.</p>
<p><img src="https://images.pexels.com/photos/14553707/pexels-photo-14553707.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Clean organized code structure" />
<sub>Photo by <a href="https://www.pexels.com/@bibekghosh">Bibek ghosh</a> on <a href="https://www.pexels.com/photo/programming-data-on-a-computer-14553707/">Pexels</a></sub></p>
<h2>Laravel AI SDK</h2>
<p>Laravel now has a first-party <a href="https://laravel.com/docs/13.x/ai-sdk">AI SDK</a> that works with OpenAI, Anthropic, Gemini, Bedrock and other providers. It covers text, agents with tools, images, audio, embeddings and reranking. Install it like this:</p>
<pre><code class="language-bash">composer require laravel/ai
php artisan vendor:publish --provider="Laravel\Ai\AiServiceProvider"
php artisan migrate
</code></pre>
<p>The main building block is an agent class. It holds the instructions and the tools, and you generate both with Artisan:</p>
<pre><code class="language-bash">php artisan make:agent HrrSupportAgent
php artisan make:tool HrrOrderLookup
</code></pre>
<pre><code class="language-php">use App\Ai\Agents\HrrSupportAgent;
use Laravel\Ai\Enums\Lab;

$response = (new HrrSupportAgent)-&gt;prompt('Where is order 1042?');

// Override the provider for one call
$response = (new HrrSupportAgent)-&gt;prompt(
    'Summarize this ticket: '.$ticket-&gt;body,
    provider: Lab::Anthropic,
);

return (string) $response;
</code></pre>
<p>The agents feature is the one that caught my eye. You return tool classes from the agent's <code>tools()</code> method and the model decides when to call them. It's the kind of thing you'd normally reach for LangChain or a custom orchestrator to do.</p>
<p><img src="https://images.pexels.com/photos/29393022/pexels-photo-29393022.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Robot and AI technology" />
<sub>Photo by <a href="https://www.pexels.com/@vladimirsrajber">Vladimir Srajber</a> on <a href="https://www.pexels.com/photo/robotic-dog-in-indoor-setting-with-red-chairs-29393022/">Pexels</a></sub></p>
<h2>Semantic Search with pgvector</h2>
<p>Laravel 13 has <a href="https://laravel.com/docs/13.x/search#semantic-vector-search">native vector queries</a> on PostgreSQL with <code>pgvector</code> (and MariaDB 11.7 or newer). Start with a migration:</p>
<pre><code class="language-php">Schema::ensureVectorExtensionExists();

Schema::create('hrr_articles', function (Blueprint $table) {
    $table-&gt;id();
    $table-&gt;string('title');
    $table-&gt;text('content');
    $table-&gt;vector('embedding', dimensions: 1536)-&gt;index();
    $table-&gt;timestamps();
});
</code></pre>
<p>Cast the column to an array on the model, and create embeddings with the AI SDK:</p>
<pre><code class="language-php">use Illuminate\Support\Str;

class HrrArticle extends Model
{
    protected function casts(): array
    {
        return ['embedding' =&gt; 'array'];
    }
}

$article-&gt;embedding = Str::of($article-&gt;content)-&gt;toEmbeddings();
</code></pre>
<p>Querying by similarity is one clause. Pass a plain string and Laravel generates the embedding for you, then orders the results by relevance:</p>
<pre><code class="language-php">$articles = HrrArticle::query()
    -&gt;whereVectorSimilarTo('embedding', $request-&gt;query('q'), minSimilarity: 0.4)
    -&gt;limit(10)
    -&gt;get();
</code></pre>
<p>No external vector database. On a managed Postgres like AWS RDS or Neon, <code>pgvector</code> is usually an extension you can enable. For local development, the official pgvector Docker image works great.</p>
<h2>JSON:API Resources and Passkey Authentication</h2>
<p>Two distinct features here, but both are things people have been asking for. Let's cover them together.</p>
<h3>JSON:API Resources</h3>
<p>Laravel 13 adds a <a href="https://laravel.com/docs/13.x/eloquent-resources#jsonapi-resources"><code>JsonApiResource</code> class</a> for responses that follow the JSON:API spec. If you've built that envelope by hand, you know how tedious it is. Generate one with <code>php artisan make:resource PostResource --json-api</code>:</p>
<pre><code class="language-php">use Illuminate\Http\Resources\JsonApi\JsonApiResource;

class PostResource extends JsonApiResource
{
    public $attributes = [
        'title',
        'body',
        'created_at',
    ];

    public $relationships = [
        'author',
        'comments',
    ];
}
</code></pre>
<p>It builds the <code>type</code>, <code>id</code>, <code>attributes</code> and <code>relationships</code> structure, handles sparse fieldsets and includes, and sends the <code>application/vnd.api+json</code> content type.</p>
<h3>Passkey Authentication (WebAuthn)</h3>
<p>The Laravel starter kits include <a href="https://laravel.com/docs/13.x/starter-kits#passkeys">passkey sign-in</a>: Face ID, Touch ID, Windows Hello or a hardware key. It runs on Fortify, and you control it in <code>config/fortify.php</code>:</p>
<pre><code class="language-php">use Laravel\Fortify\Features;

'features' =&gt; [
    // ...
    Features::passkeys([
        'confirmPassword' =&gt; true,
    ]),
],
</code></pre>
<p>I've been waiting for native passkey support in Laravel for a while. WebAuthn is fiddly to wire up yourself, and now a new app gets it without that work.</p>
<p><img src="https://images.pexels.com/photos/8369513/pexels-photo-8369513.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Biometric security authentication" />
<sub>Photo by <a href="https://www.pexels.com/@cottonbro">cottonbro studio</a> on <a href="https://www.pexels.com/photo/close-up-photo-of-fingerpints-on-paper-8369513/">Pexels</a></sub></p>
<h2>Laravel Boost MCP Server</h2>
<p><a href="https://github.com/laravel/boost">Laravel Boost</a> is a first-party MCP (Model Context Protocol) server that gives AI agents context about your app: its routes, database, logs and the docs for your installed versions. It's a separate dev package:</p>
<pre><code class="language-bash">composer require laravel/boost --dev
php artisan boost:install
</code></pre>
<p><code>boost:install</code> asks which coding agents you use and writes their guideline and MCP files. If Claude Code doesn't pick the server up, add it yourself:</p>
<pre><code class="language-bash">claude mcp add -s local -t stdio laravel-boost php artisan boost:mcp
</code></pre>
<p>The part I'd try first: with Boost 2.0 or newer in a Laravel 12 app, the <code>/upgrade-laravel-v13</code> command walks your agent through the upgrade. The <a href="https://laravel.com/docs/13.x/boost">Boost docs</a> list everything else it does.</p>
<h2>Everything Else Worth Knowing</h2>
<p>A few smaller changes that are still worth knowing about.</p>
<h3>PreventRequestForgery Middleware</h3>
<p><code>VerifyCsrfToken</code> is now <code>PreventRequestForgery</code>. It first checks the browser's <code>Sec-Fetch-Site</code> header and falls back to the CSRF token. If you exclude routes or disable it in tests, update the class name:</p>
<pre><code class="language-php">use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;

Route::post('/webhooks/github', HrrWebhookController::class)
    -&gt;withoutMiddleware([PreventRequestForgery::class]);
</code></pre>
<h3>Queue::route() for Queue Routing</h3>
<p>Set the default queue and connection for a job class in one place, usually a service provider:</p>
<pre><code class="language-php">use Illuminate\Support\Facades\Queue;

Queue::route(HrrProcessLargeFile::class, connection: 'redis', queue: 'heavy');
</code></pre>
<h3>Cache::touch()</h3>
<p>Extend a cache item's TTL without reading and writing the value again. Handy for sliding expiration:</p>
<pre><code class="language-php">Cache::touch('hrr_user_session_'.$userId, now()-&gt;addHour());

// Or a number of seconds
Cache::touch('hrr_report', 3600);
</code></pre>
<h3>Teams in Starter Kits</h3>
<p>The React, Svelte, Vue and Livewire starter kits can be generated with <a href="https://laravel.com/docs/13.x/starter-kits#teams">team support</a>, including personal teams, invitations and team-scoped URLs. Choose it when you run <code>laravel new</code>.</p>
<p><img src="https://images.pexels.com/photos/5846253/pexels-photo-5846253.jpeg?auto=compress&amp;cs=tinysrgb&amp;h=650&amp;w=940" alt="Collection of tools and equipment" />
<sub>Photo by <a href="https://www.pexels.com/@tima-miroshnichenko">Tima Miroshnichenko</a> on <a href="https://www.pexels.com/photo/a-variety-of-tools-at-a-workshop-5846253/">Pexels</a></sub></p>
<h2>Breaking Changes and Upgrade Guide</h2>
<p>Now for the part nobody loves but everybody needs. The <a href="https://laravel.com/docs/13.x/upgrade">upgrade guide</a> puts it at about 10 minutes for a typical app. These are the changes most likely to touch you:</p>
<table>
<thead><tr><th>Change</th><th>Impact</th><th>What to do</th></tr></thead>
<tbody>
<tr><td>PHP 8.3 is the minimum, and Symfony packages move to 7.4 or 8.0</td><td>High</td><td>Upgrade PHP before Laravel</td></tr>
<tr><td><code>VerifyCsrfToken</code> renamed to <code>PreventRequestForgery</code></td><td>High</td><td>Update direct references</td></tr>
<tr><td>New <code>cache.serializable_classes</code> option, <code>false</code> in the new skeleton</td><td>Medium</td><td>List any classes you cache as objects</td></tr>
<tr><td><code>upsert</code> throws on an empty <code>uniqueBy</code>, MySQL and MariaDB included</td><td>Medium</td><td>Pass the unique columns</td></tr>
<tr><td>Default cache prefix and session cookie names use hyphens</td><td>Low</td><td>Set <code>CACHE_PREFIX</code>, <code>REDIS_PREFIX</code> and <code>SESSION_COOKIE</code> if you relied on the old defaults</td></tr>
</tbody></table>
<p>Update these in <code>composer.json</code>: <code>laravel/framework</code> to <code>^13.0</code>, <code>laravel/tinker</code> to <code>^3.0</code>, <code>phpunit/phpunit</code> to <code>^12.0</code> or <code>pestphp/pest</code> to <code>^4.0</code>, and <code>laravel/boost</code> to <code>^2.0</code> if you use it. Then run:</p>
<pre><code class="language-bash">composer update
php artisan test
</code></pre>
<p>If you're already on PHP 8.3 and your tests pass after that, you're most of the way there.</p>
<p>Laravel 13 is a clear signal that the framework is moving toward AI-native PHP. The AI SDK, vector search, and MCP server aren't experiments. They're first-party. Taylor and the team are betting that AI features belong in the framework, not just in third-party packages.</p>
<p>Hope you enjoyed this rundown of Laravel 13. There's a lot here, and I'll be writing deeper dives on the AI SDK and pgvector integration in future posts.</p>
<p>Follow me on <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">Twitter/X</a> for more Laravel and PHP content. Drop a comment if you've already upgraded or if you have questions. Grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>
