<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

class CheckBlogPostsTest extends TestCase
{
    private const CLOSING = '<p>Find me on X at <a href="https://x.com/harundotdev" target="_blank" rel="noopener noreferrer">https://x.com/harundotdev</a>, and grab every other link from my bio at <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">https://harun.dev/bio</a>.</p>';

    public function test_a_complete_draft_passes(): void
    {
        $slug = $this->writePost();

        $this->artisan('blog:check', ['slug' => [$slug]])
            ->expectsOutputToContain("PASS {$slug}")
            ->assertSuccessful();
    }

    public function test_a_draft_dated_in_the_past_fails(): void
    {
        $slug = $this->writePost(publishedAt: '2020-01-01T00:00:00.000Z');

        $this->artisan('blog:check', ['slug' => [$slug]])
            ->expectsOutputToContain('Draft `publishedAt` is in the past')
            ->assertFailed();
    }

    public function test_a_published_post_may_be_dated_in_the_past(): void
    {
        $slug = $this->writePost(publishedAt: '2020-01-01T00:00:00.000Z', draft: false);

        $this->artisan('blog:check', ['slug' => [$slug]])->assertSuccessful();
    }

    public function test_closing_links_must_exist_and_open_in_a_new_tab(): void
    {
        $missing = $this->writePost(body: '<p>No closing here.</p>');
        $sameTab = $this->writePost(body: '<p><a href="https://x.com/harundotdev">X</a> <a href="https://harun.dev/bio" target="_blank" rel="noopener noreferrer">bio</a></p>');

        $this->artisan('blog:check', ['slug' => [$missing]])
            ->expectsOutputToContain('Closing is missing a link to https://harun.dev/bio.')
            ->assertFailed();
        $this->artisan('blog:check', ['slug' => [$sameTab]])
            ->expectsOutputToContain('The link to https://x.com/harundotdev needs target="_blank" rel="noopener noreferrer".')
            ->assertFailed();
    }

    public function test_a_missing_cover_and_a_slug_mismatch_fail(): void
    {
        $noCover = $this->writePost(withCover: false);
        $renamed = $this->writePost(frontmatterSlug: 'some-other-slug');

        $this->artisan('blog:check', ['slug' => [$noCover]])
            ->expectsOutputToContain("Cover file is missing: public/blog-assets/{$noCover}/cover.jpg.")
            ->assertFailed();
        $this->artisan('blog:check', ['slug' => [$renamed]])
            ->expectsOutputToContain('does not match the file name')
            ->assertFailed();
    }

    public function test_interactive_figures_need_a_registered_id_and_a_gif_fallback(): void
    {
        $noGif = $this->writePost(body: '<div data-blog-activity="language-race"></div>'.self::CLOSING);
        $unknown = $this->writePost(body: '<div data-blog-activity="not-a-real-figure"></div>'.self::CLOSING);
        $withGif = $this->writePost(body: '<div data-blog-activity="load-balancer" data-algorithm="round-robin"></div>'.self::CLOSING);
        File::copy($this->sampleCover(), public_path("blog-assets/{$withGif}/activity-load-balancer-round-robin.gif"));

        $this->artisan('blog:check', ['slug' => [$noGif]])
            ->expectsOutputToContain("has no GIF fallback at public/blog-assets/{$noGif}/activity-language-race.gif")
            ->assertFailed();
        $this->artisan('blog:check', ['slug' => [$unknown]])
            ->expectsOutputToContain('Figure "not-a-real-figure" is not registered in mountBlogActivities.tsx.')
            ->assertFailed();
        $this->artisan('blog:check', ['slug' => [$withGif]])->assertSuccessful();
    }

    public function test_em_dashes_and_missing_images_fail_but_code_is_left_alone(): void
    {
        $dash = $this->writePost(body: '<p>One thing — then another.</p>'.self::CLOSING);
        $inCode = $this->writePost(body: '<pre><code>echo "a — b"</code></pre>'.self::CLOSING);
        $image = $this->writePost(body: '<img src="/blog-assets/nope/missing.png" alt="x">'.self::CLOSING);

        $this->artisan('blog:check', ['slug' => [$dash]])->expectsOutputToContain('Em dash in the text')->assertFailed();
        $this->artisan('blog:check', ['slug' => [$inCode]])->assertSuccessful();
        $this->artisan('blog:check', ['slug' => [$image]])
            ->expectsOutputToContain('Referenced file is missing: public/blog-assets/nope/missing.png.')
            ->assertFailed();
    }

    public function test_every_post_in_the_catalog_passes(): void
    {
        $exit = Artisan::call('blog:check', ['--all' => true, '--ci' => true]);

        $this->assertSame(0, $exit, "php artisan blog:check --all --ci failed:\n".Artisan::output());
    }

    public function test_ci_mode_lets_a_draft_wait_for_its_cover_and_gifs_but_not_a_published_post(): void
    {
        $body = '<div data-blog-activity="language-race"></div>'.self::CLOSING;
        $draft = $this->writePost(body: $body, withCover: false);
        $published = $this->writePost(body: $body, withCover: false, draft: false);

        $this->artisan('blog:check', ['slug' => [$draft], '--ci' => true])
            ->expectsOutputToContain('Cover file is missing')
            ->assertSuccessful();
        $this->artisan('blog:check', ['slug' => [$draft]])->assertFailed();
        $this->artisan('blog:check', ['slug' => [$published], '--ci' => true])->assertFailed();
    }

    public function test_an_svg_cover_is_accepted(): void
    {
        $slug = $this->writePost(withCover: false);
        $path = resource_path("blog/posts/{$slug}.md");
        file_put_contents($path, str_replace('/cover.jpg', '/cover.svg', (string) file_get_contents($path)));
        file_put_contents(public_path("blog-assets/{$slug}/cover.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 840"/>');

        $this->artisan('blog:check', ['slug' => [$slug]])->assertSuccessful();
    }

    public function test_an_unknown_slug_fails(): void
    {
        $this->artisan('blog:check', ['slug' => ['no-such-post-anywhere']])
            ->expectsOutputToContain('No post file at resources/blog/posts/no-such-post-anywhere.md')
            ->assertFailed();
    }

    public function test_the_default_run_covers_drafts_only(): void
    {
        $draft = $this->writePost(body: '<p>No closing here.</p>');
        $published = $this->writePost(body: '<p>No closing here.</p>', draft: false);

        $this->artisan('blog:check')
            ->expectsOutputToContain("FAIL {$draft}")
            ->doesntExpectOutputToContain($published)
            ->assertFailed();
    }

    private function writePost(
        ?string $body = null,
        string $publishedAt = '2099-01-01T00:00:00.000Z',
        bool $draft = true,
        bool $withCover = true,
        ?string $frontmatterSlug = null,
    ): string {
        $slug = 'test-check-'.Str::lower(Str::random(12));
        $path = resource_path("blog/posts/{$slug}.md");
        $assets = public_path("blog-assets/{$slug}");
        $draftLines = $draft ? "draft: true\ndraftToken: \"".bin2hex(random_bytes(16))."\"\n" : '';

        file_put_contents($path, "---\ntitle: \"Temporary Check Post\"\nslug: \"".($frontmatterSlug ?? $slug)."\"\n{$draftLines}brief: \"Temporary post used by the test suite.\"\npublishedAt: \"{$publishedAt}\"\nreadTimeInMinutes: 1\ncoverImageUrl: \"/blog-assets/{$slug}/cover.jpg\"\ntags:\n  - name: Testing\n    slug: testing\n---\n".($body ?? '<p>Body.</p>'.self::CLOSING)."\n");

        File::ensureDirectoryExists($assets);
        if ($withCover) {
            File::copy($this->sampleCover(), "{$assets}/cover.jpg");
        }

        $this->beforeApplicationDestroyed(function () use ($path, $assets): void {
            @unlink($path);
            File::deleteDirectory($assets);
        });

        return $slug;
    }

    private function sampleCover(): string
    {
        return public_path('blog-assets/laravel-released-its-rust-framework/cover.jpg');
    }
}
