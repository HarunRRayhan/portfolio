<?php

namespace Tests\Unit;

use App\Support\BlogRepository;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BlogRepositoryIndexTest extends TestCase
{
    use RefreshDatabase;

    private const SLUG = 'production-ai-code-review-for-terraform-and-lambda-prs';

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
    }

    public function test_cached_payload_omits_html_bodies(): void
    {
        $blog = new BlogRepository;
        $posts = $blog->posts();

        $this->assertNotEmpty($posts);
        $this->assertArrayNotHasKey('content', $posts[0]);
        $this->assertArrayHasKey('contentPath', $posts[0]);

        $serialized = serialize(Cache::get(BlogRepository::cacheKey()));
        $this->assertLessThan(200_000, strlen($serialized), 'metadata cache should stay well under the old ~1.6MB HTML blob');
    }

    public function test_with_content_hydrates_html_from_disk(): void
    {
        $blog = new BlogRepository;
        $post = $blog->find(self::SLUG);

        $this->assertNotNull($post);
        $this->assertArrayNotHasKey('content', $post);

        $hydrated = $blog->withContent($post);

        $this->assertNotEmpty($hydrated['content']['html']);
        $this->assertStringContainsString('<', $hydrated['content']['html']);
    }

    public function test_index_posts_use_absolute_share_urls_without_short_links(): void
    {
        $blog = new BlogRepository;
        $cards = $blog->indexPosts();

        $this->assertNotEmpty($cards);

        foreach ($cards as $card) {
            $this->assertSame($card['canonicalUrl'], $card['shareUrl']);
            $this->assertStringNotContainsString('/s/', $card['shareUrl']);
        }

        $this->assertSame(0, DB::table('short_links')->count());
    }

    public function test_post_page_payload_still_uses_short_share_url(): void
    {
        $blog = new BlogRepository;
        $post = $blog->find(self::SLUG);
        $payload = $blog->toPostPagePayload($post);

        $this->assertNotEmpty($payload['contentHtml']);
        $this->assertMatchesRegularExpression('#^https?://[^/]+/s/[A-Za-z0-9]+$#', $payload['shareUrl']);
    }

    public function test_post_page_payload_gives_headings_ids_and_lists_them(): void
    {
        $blog = new BlogRepository;
        $payload = $blog->toPostPagePayload($blog->find('laravel-released-its-rust-framework'));

        $this->assertStringContainsString('<h2 id="what-actually-shipped">What actually shipped<a class="heading-anchor" href="#what-actually-shipped" aria-label="Copy link to this section"></a></h2>', $payload['contentHtml']);
        $this->assertContains(['id' => 'what-actually-shipped', 'text' => 'What actually shipped', 'level' => 2], $payload['headings']);

        $ids = array_column($payload['headings'], 'id');
        $this->assertSame($ids, array_unique($ids));
        $this->assertSame(
            preg_match_all('#<h[23][\\s>]#', $payload['contentHtml']),
            preg_match_all('#<h[23] id="[a-z0-9-]+"#', $payload['contentHtml']),
        );
    }

    public function test_medium_import_gets_no_section_menu(): void
    {
        request()->headers->set('User-Agent', 'Mozilla/5.0 (compatible; Embedly/0.2)');
        $blog = new BlogRepository;
        $payload = $blog->toPostPagePayload($blog->find('laravel-released-its-rust-framework'));

        $this->assertSame([], $payload['headings']);
        $this->assertStringNotContainsString('<h2 id=', $payload['contentHtml']);
    }

    public function test_adjacent_posts_follow_publish_order_and_stop_at_the_ends(): void
    {
        $blog = new BlogRepository;
        $slugs = array_column($blog->indexPosts(), 'slug'); // newest first
        $this->assertGreaterThan(2, count($slugs));

        $middle = $blog->adjacent($slugs[1]);
        $this->assertSame('/blog/'.$slugs[2], $middle['previous']['url']);
        $this->assertSame('/blog/'.$slugs[0], $middle['next']['url']);
        $this->assertNotSame('', $middle['next']['title']);

        $this->assertNull($blog->adjacent($slugs[0])['next']);
        $this->assertNull($blog->adjacent(end($slugs))['previous']);
        $this->assertSame(['previous' => null, 'next' => null], $blog->adjacent('no-such-post'));
    }

    public function test_view_counts_use_a_single_map_cache_key(): void
    {
        DB::table('blog_post_views')->insert([
            'slug' => self::SLUG,
            'count' => 42,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $blog = new BlogRepository;
        $cards = $blog->indexPosts();
        $match = collect($cards)->firstWhere('slug', self::SLUG);

        $this->assertSame(42, $match['viewCount']);
        $this->assertTrue(Cache::has(BlogRepository::viewsMapCacheKey()));
        $this->assertFalse(Cache::has('post.views.'.self::SLUG));
    }
}
