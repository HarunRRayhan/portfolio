<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class CacheablePublicPageTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    #[DataProvider('cacheablePaths')]
    public function anonymous_public_pages_are_cookieless_and_edge_cacheable(string $path, string $policy): void
    {
        $response = $this->get($path)->assertOk();

        $this->assertSame([], $response->headers->getCookies());
        foreach (explode(', ', $policy) as $directive) {
            $this->assertStringContainsString($directive, (string) $response->headers->get('Cache-Control'));
        }
    }

    public static function cacheablePaths(): array
    {
        // Only a deploy changes these, and the deploy purges them.
        $static = 'public, max-age=0, s-maxage=604800, stale-while-revalidate=604800';
        // A scheduled post, a comment or an admin edit can change these between deploys.
        $live = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';
        $file = 'public, max-age=900, s-maxage=3600, stale-while-revalidate=86400';

        return [
            'about' => ['/about', $static],
            'service' => ['/services/devops', $static],
            'case studies' => ['/case-studies', $static],
            'roadmap index' => ['/roadmaps', $static],
            'roadmap' => ['/roadmaps/aws', $static],
            'tracking params only' => ['/about?utm_source=newsletter&fbclid=x', $static],
            'home' => ['/', $live],
            'blog index' => ['/blog', $live],
            'blog post' => ['/blog/ecs-fargate-spot-capacity-providers', $live],
            'slides' => ['/slides', $live],
            'videos' => ['/videos', $live],
            'blog feed' => ['/blog/feed.xml', $file],
            'case study feed' => ['/case-studies/feed.xml', $file],
            'sitemap' => ['/sitemap.xml', $file],
            'robots' => ['/robots.txt', $file],
            'llms index' => ['/llms.txt', $file],
            'llms full' => ['/llms-full.txt', $file],
        ];
    }

    #[Test]
    public function a_session_cookie_keeps_the_page_private_and_cookied(): void
    {
        $response = $this->withUnencryptedCookie(config('session.cookie'), 'x')->get('/services/devops')->assertOk();

        $this->assertStringNotContainsString('s-maxage', (string) $response->headers->get('Cache-Control'));
        $this->assertNotEmpty($response->headers->getCookies());
    }

    #[Test]
    public function a_remember_me_cookie_keeps_the_page_private(): void
    {
        $response = $this->withUnencryptedCookie('remember_web_abc', 'x')->get('/about')->assertOk();

        $this->assertStringNotContainsString('s-maxage', (string) $response->headers->get('Cache-Control'));
        $this->assertNotEmpty($response->headers->getCookies());
    }

    #[Test]
    #[DataProvider('privatePaths')]
    public function other_requests_are_not_marked_public(string $path, array $headers = []): void
    {
        $response = $this->get($path, $headers);

        $this->assertStringNotContainsString('s-maxage', (string) $response->headers->get('Cache-Control'));
    }

    public static function privatePaths(): array
    {
        return [
            'contact form' => ['/contact'],
            'login' => ['/login'],
            'paginated blog' => ['/blog?page=2'],
            'unknown query param' => ['/about?ref=x'],
            'inertia visit' => ['/about', ['X-Inertia' => 'true']],
            'draft preview route' => ['/blog/some-post/draft/00000000000000000000000000000000'],
            'roadmap search json' => ['/roadmaps/search'],
            'bio page varies by country' => ['/bio'],
            'feed with a query string' => ['/blog/feed.xml?x=1'],
        ];
    }

    #[Test]
    public function a_missing_page_is_never_marked_public(): void
    {
        $response = $this->get('/blog/this-post-does-not-exist')->assertNotFound();

        $this->assertStringNotContainsString('s-maxage', (string) $response->headers->get('Cache-Control'));
    }
}
