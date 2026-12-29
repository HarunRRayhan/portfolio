<?php

namespace App\Support;

use App\Http\Middleware\CacheablePublicPage;
use App\Models\BlogPostSchedule;
use App\Models\ShortLink;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Yaml\Yaml;

class BlogRepository
{
    public const SCHEDULE_TIMEZONE = 'Asia/Dhaka';

    private const CONTENT_DIR = 'blog/posts';

    private const PUBLICATION_PATH = 'blog/publication.yml';

    /** Metadata-only payload (no post HTML); versioned when the post catalog changes. */
    private const CACHE_KEY = 'blog.repository.payload.meta4';

    private const CACHE_TTL_MINUTES = 15;

    private const VIEWS_MAP_TTL_SECONDS = 300;

    /**
     * The cache store (`database`, a shared Postgres DB per §2.1 of the
     * tailscale-dev design doc) is shared by every worktree checkout running
     * as the same OS user. Scoping the key by base_path() keeps each
     * checkout's dev server reading/writing its own cached post list instead
     * of clobbering another worktree's, which otherwise produces phantom
     * 404s for posts that only exist in one worktree's resources/blog/posts/.
     */
    public static function cacheKey(): string
    {
        return self::CACHE_KEY.'.'.md5(base_path()).'.'.self::catalogFingerprint();
    }

    /**
     * Changes whenever a post file is added, removed or edited (a deploy ships new
     * mtimes), so a fresh deploy reads a new cache row instead of the old catalog
     * for up to CACHE_TTL_MINUTES. Stats only; no file contents are read.
     */
    private static function catalogFingerprint(): string
    {
        $files = glob(resource_path(self::CONTENT_DIR.'/*.md')) ?: [];
        $files[] = resource_path(self::PUBLICATION_PATH);
        $parts = [];

        foreach ($files as $file) {
            $parts[] = basename($file).':'.(@filemtime($file) ?: 0).':'.(@filesize($file) ?: 0);
        }

        return substr(md5(implode('|', $parts)), 0, 12);
    }

    public static function viewsMapCacheKey(): string
    {
        return 'blog.views.map.'.md5(base_path());
    }

    /**
     * @var array<string, mixed>|null
     */
    private ?array $data = null;

    private ?BlogCoverImages $coverImages = null;

    /**
     * @var array<string, BlogPostSchedule>|null
     */
    private ?array $schedules = null;

    /**
     * @return array<string, mixed>
     */
    public function publication(): array
    {
        return $this->load()['publication'];
    }

    /**
     * Metadata for every post (no HTML body). Use withContent() when the body is needed.
     *
     * @return array<int, array<string, mixed>>
     */
    public function posts(): array
    {
        return $this->load()['posts'];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function indexPosts(): array
    {
        $posts = collect($this->posts())
            ->filter(fn (array $post) => $this->isPublic($post))
            // Scheduled posts keep a placeholder date in the file, so order by the real one.
            ->sortByDesc(fn (array $post) => $this->effectivePublishedAt($post)->timestamp)
            ->values();

        $viewCounts = $this->viewCountsBySlug(
            $posts->pluck('slug')->filter()->values()->all()
        );

        return $posts
            ->map(fn (array $post) => $this->summarizePost(
                $post,
                $viewCounts[$post['slug']] ?? 0,
                useShortShareUrl: false,
            ))
            ->all();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function find(string $slug): ?array
    {
        return collect($this->posts())
            ->first(fn (array $post) => $post['slug'] === $slug);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function related(string $slug, int $limit = 3): array
    {
        $current = $this->find($slug);
        $currentTags = $this->tagSlugs($current ?? []);

        return collect($this->posts())
            ->reject(fn (array $post) => $post['slug'] === $slug)
            ->filter(fn (array $post) => $this->isPublic($post))
            ->sort(function (array $left, array $right) use ($currentTags): int {
                $overlap = $this->sharedTagCount($right, $currentTags) <=> $this->sharedTagCount($left, $currentTags);

                if ($overlap !== 0) {
                    return $overlap;
                }

                return $this->effectivePublishedAt($right) <=> $this->effectivePublishedAt($left);
            })
            ->take($limit)
            ->map(fn (array $post) => $this->summarizePost($post, useShortShareUrl: false))
            ->values()
            ->all();
    }

    /**
     * The public posts published just before and just after this one.
     *
     * @return array{previous: ?array{title: string, url: string}, next: ?array{title: string, url: string}}
     */
    public function adjacent(string $slug): array
    {
        $posts = collect($this->posts())
            ->filter(fn (array $post) => $this->isPublic($post))
            ->sortBy(fn (array $post) => $this->effectivePublishedAt($post)->timestamp)
            ->values();
        $index = $posts->search(fn (array $post) => $post['slug'] === $slug);
        $link = fn (?array $post): ?array => $post === null ? null : [
            'title' => (string) $post['title'],
            'url' => $this->relativeUrl((string) $post['slug']),
        ];

        if ($index === false) {
            return ['previous' => null, 'next' => null];
        }

        return ['previous' => $link($posts->get($index - 1)), 'next' => $link($posts->get($index + 1))];
    }

    /**
     * @param  array<string, mixed>  $post
     * @return list<string>
     */
    private function tagSlugs(array $post): array
    {
        return collect($post['tags'] ?? [])
            ->map(fn (mixed $tag) => is_array($tag) ? (string) ($tag['slug'] ?? '') : '')
            ->filter(fn (string $slug) => $slug !== '')
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $post
     * @param  list<string>  $tags
     */
    private function sharedTagCount(array $post, array $tags): int
    {
        if ($tags === []) {
            return 0;
        }

        return count(array_intersect($this->tagSlugs($post), $tags));
    }

    public function previewUrl(string $slug): ?string
    {
        $post = $this->find($slug);

        if (! $post || ! (bool) ($post['draft'] ?? false)) {
            return null;
        }

        $token = $post['draftToken'] ?? null;

        if (! is_string($token) || $token === '') {
            return null;
        }

        return $this->absoluteUrl($slug).'/draft/'.$token;
    }

    /**
     * A file draft stays off the public site until its schedule (or the file
     * date, when nobody has scheduled it) has arrived. The live app and the
     * scheduler do not share a disk, so going live cannot depend on rewriting
     * the markdown.
     *
     * @param  array<string, mixed>  $post
     */
    public function isPublic(array $post): bool
    {
        if (! (bool) ($post['draft'] ?? false)) {
            return true;
        }

        return $this->effectivePublishedAt($post)->lessThanOrEqualTo(Carbon::now());
    }

    /**
     * @param  array<string, mixed>  $post
     */
    public function isScheduled(array $post): bool
    {
        if (! (bool) ($post['draft'] ?? false) || $this->isPublic($post)) {
            return false;
        }

        return $this->scheduleFor((string) ($post['slug'] ?? '')) !== null;
    }

    /**
     * @param  array<string, mixed>  $post
     */
    public function effectivePublishedAt(array $post): Carbon
    {
        $schedule = $this->scheduleFor((string) ($post['slug'] ?? ''));

        if ($schedule !== null) {
            return $schedule->publish_at->copy();
        }

        return Carbon::parse((string) $post['publishedAt']);
    }

    private function scheduleFor(string $slug): ?BlogPostSchedule
    {
        if ($slug === '') {
            return null;
        }

        if ($this->schedules === null) {
            $this->schedules = BlogPostSchedule::query()->get()->keyBy('slug')->all();
        }

        return $this->schedules[$slug] ?? null;
    }

    /**
     * Attach HTML (and plain-text) body from the on-disk markdown file.
     * Index/list paths never call this, so the shared DB cache stays small.
     *
     * @param  array<string, mixed>  $post
     * @return array<string, mixed>
     */
    public function withContent(array $post): array
    {
        if (isset($post['content']['html']) && is_string($post['content']['html'])) {
            return $post;
        }

        $relative = $post['contentPath'] ?? null;

        if (! is_string($relative) || $relative === '') {
            throw new RuntimeException('Blog post is missing contentPath; cannot hydrate body.');
        }

        $path = resource_path($relative);

        if (! is_file($path)) {
            throw new RuntimeException("Blog post content file missing: {$path}");
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            throw new RuntimeException("Unable to read blog post file: {$path}");
        }

        if (! preg_match('/^---\R(.*?)\R---\R(.*)\z/s', $contents, $matches)) {
            throw new RuntimeException("Blog post file has invalid frontmatter: {$path}");
        }

        $body = trim($matches[2]);

        if ($body === '') {
            throw new RuntimeException("Blog post file has empty content body: {$path}");
        }

        $post['content'] = [
            'html' => Cdn::rewriteHtml($body),
            'text' => $this->contentText($body),
        ];

        return $post;
    }

    /**
     * @return array<string, mixed>
     */
    public function summarizePost(array $post, ?int $viewCount = null, bool $useShortShareUrl = true): array
    {
        $absoluteUrl = $this->absoluteUrl($post['slug']);
        $publishedAt = $this->effectivePublishedAt($post);
        $fileDraft = (bool) ($post['draft'] ?? false);
        $public = $this->isPublic($post);
        $fromSchedule = $this->scheduleFor((string) $post['slug']) !== null;

        return [
            'title' => $post['title'],
            'slug' => $post['slug'],
            'brief' => $post['brief'],
            'publishedAt' => $publishedAt->toIso8601String(),
            'publishedAtHuman' => ($fromSchedule ? $publishedAt->copy()->timezone(self::SCHEDULE_TIMEZONE) : Carbon::parse((string) $post['publishedAt']))->format('M j, Y'),
            'publishedAtIso' => $publishedAt->toAtomString(),
            'lastModifiedAtIso' => ContentDates::lastModified($publishedAt->toIso8601String(), $post['updatedAt'] ?? null),
            'readTimeInMinutes' => $post['readTimeInMinutes'],
            'readTimeLabel' => $post['readTimeInMinutes'].' min read',
            'reactionCount' => $post['reactionCount'],
            'responseCount' => $post['responseCount'],
            'replyCount' => $post['replyCount'],
            'coverImageUrl' => $this->resolveCoverImageUrl($post['coverImageUrl'] ?? null),
            'coverImageSources' => ($this->coverImages ??= new BlogCoverImages)->sources($post['coverImageUrl'] ?? null),
            'coverImageFallbackUrl' => $this->coverImages->fallbackUrl($post['coverImageUrl'] ?? null),
            'coverImageAlt' => $post['coverImageAlt'] ?? $post['title'],
            'viewCount' => $viewCount ?? Cache::remember("post.views.{$post['slug']}", 3600, function () use ($post) {
                try {
                    $row = DB::table('blog_post_views')
                        ->where('slug', $post['slug'])
                        ->first(['count']);

                    return $row ? (int) $row->count : 0;
                } catch (\Throwable) {
                    return 0;
                }
            }),
            'isDraft' => $fileDraft && ! $public,
            'isScheduled' => $this->isScheduled($post),
            'canSchedule' => $fileDraft && ! $public,
            'scheduledForHuman' => $this->isScheduled($post)
                ? $publishedAt->copy()->timezone(self::SCHEDULE_TIMEZONE)->format('D, M j, Y g:i A')
                : null,
            'draftPreviewUrl' => ($fileDraft && ! $public) ? $this->previewUrl($post['slug']) : null,
            'tags' => collect($post['tags'] ?? [])
                ->map(fn (array $tag) => [
                    'name' => $tag['name'],
                    'slug' => $tag['slug'],
                ])
                ->values()
                ->all(),
            'url' => $this->relativeUrl($post['slug']),
            'canonicalUrl' => $absoluteUrl,
            'shareUrl' => $useShortShareUrl ? $this->shareUrl($post) : $absoluteUrl,
            'sourceUrl' => $post['sourceUrl'] ?? $this->sourceUrl($post['slug']),
        ];
    }

    /**
     * Dates for the admin calendar, in the schedule timezone. An unscheduled
     * draft has no real publish day, so it stays off the grid.
     *
     * @param  array<string, mixed>  $summary
     * @return array<string, mixed>
     */
    public function withCalendar(array $summary): array
    {
        $onCalendar = ! (($summary['isDraft'] ?? false) && ! ($summary['isScheduled'] ?? false));

        if (! $onCalendar) {
            return $summary + [
                'calendarDate' => null,
                'calendarTime' => null,
            ];
        }

        $at = Carbon::parse((string) $summary['publishedAt'])->timezone(self::SCHEDULE_TIMEZONE);

        return $summary + [
            'calendarDate' => $at->format('Y-m-d'),
            'calendarTime' => $at->format('g:i A'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toPostPagePayload(array $post): array
    {
        $post = $this->withContent($post);
        $summary = $this->summarizePost($post);

        $html = $this->withActivityFallbacks($post['content']['html'] ?? '', $post['slug']);

        // Medium imports through Embedly. Readers never get this variant, so it must never reach the
        // edge cache either: the cache key has no user agent, and a stored copy would be served to readers.
        if (str_contains((string) request()->userAgent(), 'Embedly')) {
            request()->attributes->set(CacheablePublicPage::VARIES, true);

            return array_merge($summary, ['contentHtml' => $this->forMediumImport($html), 'headings' => []]);
        }

        [$html, $headings] = $this->withHeadingIds($html);

        return array_merge($summary, ['contentHtml' => $html, 'headings' => $headings]);
    }

    /**
     * Give every h2 and h3 a stable id so readers can link to a section, and
     * list them for the "In this article" menu. An id the author wrote is kept.
     *
     * @return array{0: string, 1: list<array{id: string, text: string, level: int}>}
     */
    private function withHeadingIds(string $html): array
    {
        $headings = [];
        $used = [];

        preg_match_all('/\\sid="([^"]+)"/', $html, $existing);
        foreach ($existing[1] as $id) {
            $used[$id] = true;
        }

        $html = preg_replace_callback('#<h([23])(\\s[^>]*)?>(.*?)</h\\1>#s', function (array $m) use (&$headings, &$used): string {
            $text = trim(html_entity_decode(strip_tags($m[3]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
            $attributes = $m[2] ?? '';

            if (preg_match('/\\sid="([^"]+)"/', $attributes, $own) === 1) {
                $headings[] = ['id' => $own[1], 'text' => $text, 'level' => (int) $m[1]];

                return '<h'.$m[1].$attributes.'>'.$m[3].$this->headingAnchor($own[1]).'</h'.$m[1].'>';
            }

            $base = Str::slug($text) ?: 'section';
            $id = $base;
            for ($n = 2; isset($used[$id]); $n++) {
                $id = $base.'-'.$n;
            }
            $used[$id] = true;
            $headings[] = ['id' => $id, 'text' => $text, 'level' => (int) $m[1]];

            return '<h'.$m[1].' id="'.$id.'"'.$attributes.'>'.$m[3].$this->headingAnchor($id).'</h'.$m[1].'>';
        }, $html) ?? $html;

        return [$html, $headings];
    }

    /** Empty on purpose: the "#" comes from CSS, so the heading text stays clean for crawlers and readers. */
    private function headingAnchor(string $id): string
    {
        return '<a class="heading-anchor" href="#'.e($id).'" aria-label="Copy link to this section"></a>';
    }

    /**
     * Medium has no tables (it splits every cell into its own line) and drops <figcaption>.
     * Rows become "<strong>first cell</strong>: rest" paragraphs (a <ul> version got dropped),
     * and captions become an italic line under the figure. Verified by importing test pages.
     * Code blocks are rewritten the way Medium's own editor writes them, see mediumCodeBlocks().
     */
    private function forMediumImport(string $html): string
    {
        $cells = fn (string $row, string $tag): array => array_map(
            fn (string $cell): string => trim($cell),
            preg_match_all("#<{$tag}[^>]*>(.*?)</{$tag}>#s", $row, $m) ? $m[1] : [],
        );

        $html = preg_replace_callback('#<table[^>]*>.*?</table>#s', function (array $t) use ($cells): string {
            preg_match_all('#<tr[^>]*>(.*?)</tr>#s', $t[0], $rows);
            $head = $cells($rows[1][0] ?? '', 'th');
            $out = '';
            foreach ($rows[1] as $row) {
                $c = $cells($row, 'td');
                if ($c === []) {
                    continue;
                }
                $rest = array_slice($c, 1);
                // Two columns read as "key: value"; wider rows label each value with its header.
                if (count($rest) > 1) {
                    $rest = array_map(fn (string $v, int $i): string => ($head[$i + 1] ?? '') !== '' ? $head[$i + 1].': '.$v : $v, $rest, array_keys($rest));
                }
                $out .= '<p><strong>'.$c[0].'</strong>: '.implode('; ', $rest).'</p>';
            }

            return $out;
        }, $html) ?? $html;

        $html = preg_replace('#<figcaption[^>]*>(.*?)</figcaption>\s*</figure>#s', '</figure><p><em>$1</em></p>', $html) ?? $html;

        return $this->mediumCodeBlocks($html);
    }

    /**
     * Medium's importer flattens a <pre><code> block to one line, collapses runs of spaces and drops
     * highlighter markup. It keeps a bare <pre> whose lines are separated by <br>, which is how Medium's
     * own editor stores code. Indentation survives only as figure spaces (U+2007, a tab is U+2060 plus
     * four of them), and an empty line needs a lone &nbsp; or the block splits in two. A trailing <br> or
     * whitespace after </pre> makes Medium drop the block or add an empty box. This is third-party
     * evidence from another site's import tests (PhilippTheServer/PhilippTheServer.github.io#65), not
     * something checked against this account, so re-check it on the next real import.
     */
    private function mediumCodeBlocks(string $html): string
    {
        return preg_replace_callback('#<pre\b[^>]*>(.*?)</pre>\s*#s', function (array $m): string {
            $code = preg_replace('#^\s*<code\b[^>]*>(.*?)</code>\s*$#s', '$1', $m[1]) ?? $m[1];
            $lines = preg_split('/\r\n|\r|\n/', trim(strip_tags($code), "\r\n")) ?: [''];

            return '<pre>'.implode('<br>', array_map(fn (string $line): string => $this->mediumCodeLine(rtrim($line)), $lines)).'</pre>';
        }, $html) ?? $html;
    }

    private function mediumCodeLine(string $line): string
    {
        if ($line === '') {
            return '&nbsp;';
        }

        // A run at the start of the line, a run of two or more anywhere, or any tab: the importer would collapse it.
        return preg_replace_callback('/^[ \t]+|[ \t]{2,}|\t/', function (array $run): string {
            $out = '';
            foreach (str_split($run[0]) as $char) {
                $out .= $char === "\t" ? "\u{2060}".str_repeat("\u{2007}", 4) : "\u{2007}";
            }

            return $out;
        }, $line) ?? $line;
    }

    /**
     * Importers (Medium) don't run JS and drop a GIF wrapped in a div (Readability-style cleanup),
     * so the fallback is a plain <figure> + link <p> before the mount div. mountBlogActivities removes them.
     * The link sits in a sentence, not alone: Medium's importer drops link-only blocks and,
     * with enough of them, the figures beside them too (verified by importing test pages).
     */
    private function withActivityFallbacks(string $html, string $slug): string
    {
        $url = $this->absoluteUrl($slug);

        return preg_replace_callback(
            '#<div data-blog-activity="([\w-]+)"(?: data-algorithm="([\w-]+)")?></div>#',
            function (array $m) use ($slug, $url): string {
                $key = $m[1].(isset($m[2]) ? '-'.$m[2] : '');
                $link = $url.'#activity-'.$key;
                $gif = "/blog-assets/{$slug}/activity-{$key}.gif";
                // Medium imports harun.dev through Embedly, which skips images without explicit dimensions.
                $size = is_file(public_path($gif)) ? getimagesize(public_path($gif)) : false;
                $img = $size ? '<figure data-activity-fallback><img src="'.Cdn::url($gif).'" alt="Animated demo of the interactive figure" width="'.$size[0].'" height="'.$size[1].'" loading="lazy" decoding="async"></figure>' : '';

                // The id lets the demo link land on this exact figure.
                return $img.'<p data-activity-fallback>This figure is interactive on the original post, where you can play with it live. <a href="'.$link.'">Open the interactive demo on harun.dev</a>.</p>'
                    .'<div id="activity-'.$key.'"'.substr($m[0], 4);
            },
            $html,
        ) ?? $html;
    }

    public function relativeUrl(string $slug): string
    {
        return '/blog/'.$slug;
    }

    public function absoluteUrl(string $slug): string
    {
        return rtrim(config('app.url', url('/')), '/').$this->relativeUrl($slug);
    }

    /**
     * @param  array<string, mixed>  $post
     */
    public function shareUrl(array $post): string
    {
        $absoluteUrl = $this->absoluteUrl($post['slug']);

        return Cache::remember(
            "post.shareurl.{$post['slug']}",
            3600,
            fn () => ShortLink::getOrCreateForUrl($absoluteUrl, $post['title'])?->short_url ?? $absoluteUrl,
        );
    }

    public function sourceUrl(string $slug): string
    {
        $sourceUrl = rtrim($this->publication()['url'], '/').'/'.$slug;

        return 'https://web.archive.org/web/*/'.$sourceUrl;
    }

    /**
     * @return array<string, mixed>
     */
    private function load(): array
    {
        if ($this->data !== null) {
            return $this->data;
        }

        $this->data = Cache::remember(self::cacheKey(), now()->addMinutes(self::CACHE_TTL_MINUTES), function (): array {
            $publication = $this->loadPublication();
            $posts = collect(glob(resource_path(self::CONTENT_DIR.'/*.md')) ?: [])
                ->map(fn (string $path) => $this->parsePostFile($path, $publication))
                ->sortByDesc(fn (array $post) => Carbon::parse($post['publishedAt'])->timestamp)
                ->values()
                ->all();

            return [
                'publication' => $publication,
                'posts' => $posts,
            ];
        });

        return $this->data;
    }

    /**
     * @return array<string, mixed>
     */
    private function loadPublication(): array
    {
        $path = resource_path(self::PUBLICATION_PATH);

        if (! file_exists($path)) {
            throw new RuntimeException("Blog publication metadata missing: {$path}");
        }

        $publication = Yaml::parseFile($path);

        if (! is_array($publication) || ! isset($publication['title'], $publication['url'], $publication['host'])) {
            throw new RuntimeException('Blog publication metadata has unexpected shape.');
        }

        return $publication;
    }

    /**
     * Parse frontmatter only. HTML stays on disk until withContent().
     *
     * @return array<string, mixed>
     */
    private function parsePostFile(string $path, array $publication): array
    {
        $contents = file_get_contents($path);

        if ($contents === false) {
            throw new RuntimeException("Unable to read blog post file: {$path}");
        }

        if (! preg_match('/^---\R(.*?)\R---\R(.*)\z/s', $contents, $matches)) {
            throw new RuntimeException("Blog post file has invalid frontmatter: {$path}");
        }

        $meta = Yaml::parse($matches[1]);

        if (! is_array($meta) || ! isset($meta['title'], $meta['slug'], $meta['brief'], $meta['publishedAt'], $meta['readTimeInMinutes'])) {
            throw new RuntimeException("Blog post file has unexpected metadata: {$path}");
        }

        if (trim($matches[2]) === '') {
            throw new RuntimeException("Blog post file has empty content body: {$path}");
        }

        $slug = (string) $meta['slug'];
        $basename = basename($path);

        return array_merge($meta, [
            'publishedAt' => (string) $meta['publishedAt'],
            'readTimeInMinutes' => (int) $meta['readTimeInMinutes'],
            'reactionCount' => (int) ($meta['reactionCount'] ?? 0),
            'responseCount' => (int) ($meta['responseCount'] ?? 0),
            'replyCount' => (int) ($meta['replyCount'] ?? 0),
            'draft' => filter_var($meta['draft'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'draftToken' => isset($meta['draftToken']) ? (string) $meta['draftToken'] : '',
            'coverImageUrl' => $meta['coverImageUrl'] ?? null,
            'tags' => collect($meta['tags'] ?? [])
                ->map(function ($tag): array {
                    if (! is_array($tag) || ! isset($tag['name'], $tag['slug'])) {
                        throw new RuntimeException('Blog post tag metadata has unexpected shape.');
                    }

                    return [
                        'name' => (string) $tag['name'],
                        'slug' => (string) $tag['slug'],
                    ];
                })
                ->values()
                ->all(),
            'sourceUrl' => (string) ($meta['sourceUrl'] ?? $this->sourceUrlFromPublication($publication, $slug)),
            'contentPath' => self::CONTENT_DIR.'/'.$basename,
        ]);
    }

    private function sourceUrlFromPublication(array $publication, string $slug): string
    {
        $sourceUrl = rtrim((string) $publication['url'], '/').'/'.$slug;

        return 'https://web.archive.org/web/*/'.$sourceUrl;
    }

    /**
     * Locally-hosted covers are stored in frontmatter as root-relative paths
     * (e.g. /blog-assets/{slug}/cover.jpg). Prefer the media CDN in production
     * so LCP images are not served from the Railway origin. Absolute GitHub-raw
     * URLs pass through untouched. Falls back to asset() when no CDN is configured
     * (local/dev), which also keeps path-prefixed Tailscale worktree mounts working.
     */
    private function resolveCoverImageUrl(mixed $url): ?string
    {
        if (! is_string($url)) {
            return null;
        }

        $url = trim($url);

        if ($url === '') {
            return null;
        }

        // Absolute, protocol-relative, and inline data URLs need no rewriting.
        if (preg_match('#^(?:[a-z][a-z0-9+.-]*:)?//#i', $url) === 1 || str_starts_with($url, 'data:')) {
            return $url;
        }

        return Cdn::url($url);
    }

    /**
     * Load view counts for many posts in one query (blog index). Cached as a
     * single map so the database cache store is not hit once per slug.
     *
     * @param  list<string>  $slugs
     * @return array<string, int>
     */
    private function viewCountsBySlug(array $slugs): array
    {
        $slugs = array_values(array_unique(array_filter($slugs, fn ($slug) => is_string($slug) && $slug !== '')));

        if ($slugs === []) {
            return [];
        }

        /** @var array<string, int> $cached */
        $cached = Cache::remember(
            self::viewsMapCacheKey(),
            self::VIEWS_MAP_TTL_SECONDS,
            function (): array {
                try {
                    return DB::table('blog_post_views')
                        ->pluck('count', 'slug')
                        ->map(fn ($count) => (int) $count)
                        ->all();
                } catch (\Throwable) {
                    return [];
                }
            },
        );

        $result = array_fill_keys($slugs, 0);

        foreach ($slugs as $slug) {
            $result[$slug] = (int) ($cached[$slug] ?? 0);
        }

        return $result;
    }

    private function contentText(string $html): string
    {
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace('/\s+/u', ' ', $text) ?? $text;

        return trim($text);
    }
}
