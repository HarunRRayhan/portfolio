<?php

namespace Tests\Feature;

use App\Support\BlogRepository;
use App\Support\SeoCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class InteractiveBlogDraftsTest extends TestCase
{
    use RefreshDatabase;

    public function test_interactive_posts_have_the_right_status_and_mount_their_figures(): void
    {
        $repository = app(BlogRepository::class);
        $expected = [
            'eight-load-balancer-algorithms' => 'load-balancer',
            'why-s3-presigned-urls' => 's3-presigned-url',
            'terraform-or-pulumi' => 'terraform-vs-pulumi',
            'why-rust-is-faster-than-python-javascript-php-and-go' => 'language-race',
            'agents-md-is-code' => 'agent-context',
            'catch-lambda-jobs-that-succeed-but-write-nothing' => 'zero-write-batch',
            'build-instant-server-service-firecracker-microvms' => 'firecracker-boot',
        ];
        $published = [
            'terraform-or-pulumi',
            'why-rust-is-faster-than-python-javascript-php-and-go',
            'agents-md-is-code',
            'catch-lambda-jobs-that-succeed-but-write-nothing',
            'build-instant-server-service-firecracker-microvms',
        ];

        foreach ($expected as $slug => $activity) {
            $post = $repository->find($slug);
            $this->assertIsArray($post, $slug);
            $isDraft = ! in_array($slug, $published, true);
            $this->assertSame($isDraft, $post['draft'], $slug);
            $this->assertSame($isDraft, Carbon::parse($post['publishedAt'])->isFuture(), $slug);
            $hydrated = $repository->withContent($post);
            $this->assertStringContainsString(
                'data-blog-activity="'.$activity.'"',
                $hydrated['content']['html'],
                $slug,
            );

            if ($slug === 'why-s3-presigned-urls') {
                $this->assertSame('Why You Should Use S3 Presigned URLs to Upload Big Static Files', $post['title']);
                $this->assertStringContainsString('Choose Browser or API and it stays on that side', $hydrated['content']['html']);
                $this->assertStringContainsString('diagram-multipart-architecture.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('cover-v5.jpg', (string) ($post['coverImageUrl'] ?? ''));
                $this->assertStringContainsString('creates the multipart upload and signs the part URLs', $hydrated['content']['html']);
                $this->assertStringContainsString('Why the API should not carry the file', $hydrated['content']['html']);
                $this->assertStringContainsString('The requests that make a multipart cycle', $hydrated['content']['html']);
                $this->assertStringContainsString('hrr_createMultipartUpload', $hydrated['content']['html']);
                $this->assertStringContainsString('hrr_uploadVideoParts', $hydrated['content']['html']);
                $this->assertStringContainsString('2 GB', $hydrated['content']['html']);
                $this->assertStringContainsString('Is this secure?', $hydrated['content']['html']);
                $this->assertStringContainsString('<h2>How?</h2>', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://x.com/harundotdev"', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://harun.dev/bio"', $hydrated['content']['html']);
                $this->assertStringContainsString('target="_blank"', $hydrated['content']['html']);
                $this->assertStringContainsString('rel="noopener noreferrer"', $hydrated['content']['html']);
                $this->assertStringNotContainsString('Who can fetch the object', $hydrated['content']['html']);
                $this->assertStringNotContainsString('Make the object public', $hydrated['content']['html']);
                $this->assertStringNotContainsString('—', $hydrated['content']['html']);
            }

            if ($slug === 'catch-lambda-jobs-that-succeed-but-write-nothing') {
                $this->assertStringContainsString('data-blog-activity="zero-write-alarm"', $hydrated['content']['html']);
                $this->assertStringContainsString('diagram-empty-success.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('diagram-contract-routes.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('cover-v3.jpg', (string) ($post['coverImageUrl'] ?? ''));
            }

            if ($slug === 'eight-load-balancer-algorithms') {
                $this->assertStringContainsString('diagram-eight-algorithms.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('cover-v2.jpg', (string) ($post['coverImageUrl'] ?? ''));
                $this->assertSame('Top 8 Load Balancer Algorithms You Should Know About', $post['title']);
                $this->assertStringContainsString('It starts sending when the figure is on screen', $hydrated['content']['html']);
                $this->assertStringContainsString('How one lap lands', $hydrated['content']['html']);
                $this->assertStringContainsString('What round robin decides', $hydrated['content']['html']);
                $this->assertStringNotContainsString('Send one more', $hydrated['content']['html']);
                foreach ([
                    'round-robin',
                    'weighted-round-robin',
                    'least-connections',
                    'weighted-least-connections',
                    'least-response-time',
                    'ip-hash',
                    'consistent-hash',
                    'power-of-two',
                ] as $algorithm) {
                    $this->assertStringContainsString('data-algorithm="'.$algorithm.'"', $hydrated['content']['html']);
                }
            }

            if ($slug === 'why-rust-is-faster-than-python-javascript-php-and-go') {
                $this->assertSame('Why Rust Finishes That Loop Before Python, PHP, JavaScript, and Go', $post['title']);
                $this->assertStringContainsString('CPU-bound checksum in memory', $hydrated['content']['html']);
                $this->assertStringContainsString('At 1× the balls stay readable', $hydrated['content']['html']);
                $this->assertStringContainsString('Slide toward 100× when you want Rust to look unfair', $hydrated['content']['html']);
                $this->assertStringContainsString('diagram-reach-the-cpu.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('cover-v3.jpg', (string) ($post['coverImageUrl'] ?? ''));
                $this->assertStringNotContainsString('diagram-speed-race.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('<figcaption>', $hydrated['content']['html']);
                $this->assertStringContainsString('hrr_checksum', $hydrated['content']['html']);
                $this->assertStringContainsString('Relative speed', $hydrated['content']['html']);
                $this->assertStringContainsString('>115×</td>', $hydrated['content']['html']);
                $this->assertStringContainsString('>53×</td>', $hydrated['content']['html']);
                $this->assertStringContainsString('>13×</td>', $hydrated['content']['html']);
                $this->assertStringContainsString('>3×</td>', $hydrated['content']['html']);
                $this->assertStringContainsString('Three kinds of language', $hydrated['content']['html']);
                $this->assertStringContainsString('Interpreted high-level', $hydrated['content']['html']);
                $this->assertStringContainsString('Compiled high-level', $hydrated['content']['html']);
                $this->assertStringContainsString('Compiled low-level', $hydrated['content']['html']);
                $this->assertStringContainsString('The program under test', $hydrated['content']['html']);
                $this->assertStringContainsString('What the model is measuring', $hydrated['content']['html']);
                $this->assertStringContainsString('When the chart lies', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://x.com/harundotdev"', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://harun.dev/bio"', $hydrated['content']['html']);
                $this->assertStringContainsString('target="_blank"', $hydrated['content']['html']);
                $this->assertStringContainsString('rel="noopener noreferrer"', $hydrated['content']['html']);
                $this->assertStringNotContainsString('Relative speed vs Python', $hydrated['content']['html']);
                $this->assertStringNotContainsString('~40×', $hydrated['content']['html']);
                $this->assertStringNotContainsString('<th>Finish</th>', $hydrated['content']['html']);
                $this->assertStringNotContainsString('data-activity-play', $hydrated['content']['html']);
                $this->assertStringNotContainsString('—', $hydrated['content']['html']);
            }

            if ($slug === 'terraform-or-pulumi') {
                $this->assertStringContainsString('diagram-same-loop-v2.jpg', $hydrated['content']['html']);
                $this->assertStringContainsString('cover-v3.jpg', (string) ($post['coverImageUrl'] ?? ''));
                $this->assertSame('Terraform or Pulumi, Pick From the Team You Have', $post['title']);
                $this->assertStringContainsString('The two terminals below run that deploy side by side', $hydrated['content']['html']);
                $this->assertStringContainsString('The loop is the product', $hydrated['content']['html']);
                $this->assertStringContainsString('The Terraform state caveat', $hydrated['content']['html']);
                $this->assertStringContainsString('The Pulumi equivalent', $hydrated['content']['html']);
                $this->assertStringContainsString('stack state', $hydrated['content']['html']);
                $this->assertStringContainsString('Which one should you pick?', $hydrated['content']['html']);
                $this->assertStringContainsString('/images/logos/tech/terraformio-icon.svg', $hydrated['content']['html']);
                $this->assertStringContainsString('/images/logos/tech/pulumi-mark.svg', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://x.com/harundotdev"', $hydrated['content']['html']);
                $this->assertStringContainsString('href="https://harun.dev/bio"', $hydrated['content']['html']);
                $this->assertStringContainsString('target="_blank"', $hydrated['content']['html']);
                $this->assertStringContainsString('rel="noopener noreferrer"', $hydrated['content']['html']);
                $this->assertStringNotContainsString('Choose Terraform or Pulumi and it stays on that side', $hydrated['content']['html']);
                $this->assertStringNotContainsString('—', $hydrated['content']['html']);
            }
        }
    }

    public function test_cloudflare_caching_post_is_published_with_its_figures(): void
    {
        $repository = app(BlogRepository::class);
        $post = $repository->find('what-to-cache-at-the-cloudflare-edge');

        $this->assertIsArray($post);
        $this->assertFalse($post['draft'] ?? false);
        $html = $repository->withContent($post)['content']['html'];

        $this->assertStringContainsString('data-blog-activity="edge-cache"', $html);
        $this->assertStringContainsString('data-blog-activity="cache-or-not"', $html);

        foreach (['diagram-july-30', 'diagram-will-it-cache', 'diagram-public-html'] as $diagram) {
            $this->assertStringContainsString($diagram.'.jpg', $html);
        }

        $this->assertStringContainsString('cover-v2.jpg', (string) ($post['coverImageUrl'] ?? ''));
        $this->assertStringContainsString('href="https://x.com/harundotdev"', $html);
        $this->assertStringContainsString('href="https://harun.dev/bio"', $html);
        $this->assertStringNotContainsString('—', $html);
    }

    public function test_laravel_rust_post_is_published_with_its_figures(): void
    {
        $repository = app(BlogRepository::class);
        $post = $repository->find('laravel-released-its-rust-framework');

        $this->assertIsArray($post);
        $this->assertFalse($post['draft'] ?? false);
        $html = $repository->withContent($post)['content']['html'];

        foreach (['laravel-load-race', 'laravel-benchmark', 'laravel-capacity'] as $activity) {
            $this->assertStringContainsString('data-blog-activity="'.$activity.'"', $html);
        }

        $this->assertStringContainsString('href="https://harun.dev/bio"', $html);
        $this->assertStringNotContainsString('—', $html);

        $this->get('/blog/laravel-rust-beta-what-to-move-off-php')
            ->assertStatus(301)
            ->assertRedirect('/blog/laravel-released-its-rust-framework');
    }

    public function test_laravel_go_post_has_its_race_figure_and_gif_fallback(): void
    {
        $repository = app(BlogRepository::class);
        $post = $repository->find('laravel-go-what-is-it-should-go-developers-use-it');

        $this->assertIsArray($post);
        $html = $repository->withContent($post)['content']['html'];

        $this->assertStringContainsString('data-blog-activity="laravel-go-race"', $html);
        $this->assertFileExists(public_path('blog-assets/laravel-go-what-is-it-should-go-developers-use-it/activity-laravel-go-race.gif'));
        $this->assertStringContainsString('href="https://harun.dev/bio"', $html);
        $this->assertStringNotContainsString('—', $html);
    }

    public function test_page_payload_puts_figure_fallback_before_the_mount_div(): void
    {
        $repository = app(BlogRepository::class);
        $post = $repository->find('terraform-or-pulumi');
        $html = $repository->toPostPagePayload($post)['contentHtml'];

        $this->assertMatchesRegularExpression(
            '#<figure data-activity-fallback><img src="[^"]+activity-terraform-vs-pulumi\.gif"[^>]*></figure><p data-activity-fallback>This figure is interactive on the original post, where you can play with it live\. <a href="[^"]+\#activity-terraform-vs-pulumi">Open the interactive demo on harun\.dev</a>\.</p><div id="activity-terraform-vs-pulumi" data-blog-activity="terraform-vs-pulumi"></div>#',
            $html,
        );
    }

    public function test_medium_importer_gets_tables_as_paragraphs_and_a_bare_og_title(): void
    {
        $repository = app(BlogRepository::class);
        $post = $repository->find('eight-load-balancer-algorithms');

        $this->assertStringContainsString('<table>', $repository->toPostPagePayload($post)['contentHtml']);

        request()->headers->set('User-Agent', 'Mozilla/5.0 (compatible; Embedly/0.2; +http://support.embed.ly/)');
        $html = $repository->toPostPagePayload($post)['contentHtml'];

        $this->assertStringNotContainsString('<table', $html);
        $this->assertStringContainsString('<p><strong>What it counts</strong>: The next name in a fixed list</p>', $html);
        $this->assertStringContainsString('<p><strong>1</strong>: Server: A; Why that server: First name in the list</p>', $html);
        $this->assertStringNotContainsString('<figcaption', $html);
        $this->assertStringContainsString('</figure><p><em>All eight at a glance.', $html);

        $seo = SeoCatalog::forBlogPost('Short title', 'Description', 'https://harun.dev/blog/x', null)->toArray();
        $this->assertSame('Short title | Harun\'s Blog', $seo['title']);
        $this->assertSame('Short title', $seo['ogTitle']);
    }
}
