<?php

namespace Tests\Feature;

use App\Models\BioLink;
use App\Models\BlogCommentThread;
use App\Models\MediaItem;
use App\Models\RoadmapCommentThread;
use App\Models\User;
use App\Support\EdgeCache;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class EdgeCacheTest extends TestCase
{
    use RefreshDatabase;

    private function enable(): void
    {
        config(['services.cloudflare.zone_id' => 'zone-1', 'services.cloudflare.purge_token' => 'secret', 'app.url' => 'https://harun.dev']);
        Http::fake(['api.cloudflare.com/*' => Http::response(['success' => true])]);
    }

    /** @return list<string> every URL purged so far */
    private function purged(): array
    {
        EdgeCache::flush();

        return collect(Http::recorded())->flatMap(fn (array $pair) => $pair[0]['files'])->sort()->values()->all();
    }

    #[Test]
    public function nothing_is_sent_without_a_token(): void
    {
        Http::fake();

        BioLink::create(['label' => 'Site', 'url' => 'https://example.com', 'icon' => 'link']);
        EdgeCache::purgeForNewPost('some-post');
        EdgeCache::flush();

        Http::assertNothingSent();
        $this->assertFalse(EdgeCache::enabled());
    }

    #[Test]
    public function a_new_post_purges_the_pages_and_feeds_that_list_it_in_one_authorised_call(): void
    {
        $this->enable();

        EdgeCache::purgeForNewPost('some-post');
        EdgeCache::purge(['/blog']); // already queued: not sent twice

        $this->assertSame([
            'https://harun.dev/',
            'https://harun.dev/blog',
            'https://harun.dev/blog/feed.xml',
            'https://harun.dev/blog/some-post',
            'https://harun.dev/llms-full.txt',
            'https://harun.dev/llms.txt',
            'https://harun.dev/sitemap.xml',
        ], $this->purged());
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request) => $request->url() === 'https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache'
            && $request->hasHeader('Authorization', 'Bearer secret'));
    }

    #[Test]
    public function a_new_post_purges_every_service_page_that_lists_it_and_no_other(): void
    {
        $this->enable();

        EdgeCache::purgeForNewPost('terraform-state-more-sensitive-than-env');

        $this->assertSame([
            'https://harun.dev/services/infrastructure-as-code',
            'https://harun.dev/services/security-consulting',
        ], array_values(array_filter($this->purged(), fn (string $url) => str_contains($url, '/services/'))));
        Http::assertSentCount(1);
    }

    #[Test]
    public function editing_bio_links_and_media_purges_their_public_pages(): void
    {
        $this->enable();

        $link = BioLink::create(['label' => 'Site', 'url' => 'https://example.com', 'icon' => 'link']);
        $link->update(['is_active' => false]);
        $this->assertSame(['https://harun.dev/bio', 'https://harun.dev/hrr'], $this->purged());

        $item = MediaItem::create(['type' => 'video', 'title' => 'Talk', 'slug' => 'talk', 'url' => 'https://youtube.com/watch?v=aaaaaaaaaaa']);
        $item->delete();
        $this->assertContains('https://harun.dev/videos/talk', $this->purged());
        $this->assertContains('https://harun.dev/slides', $this->purged());
    }

    #[Test]
    public function a_comment_purges_the_page_it_was_left_on(): void
    {
        $this->enable();
        $user = User::factory()->create();

        BlogCommentThread::resolveForPost('some-post', 'Some post', 'https://harun.dev/blog/some-post', 'https://harun.dev/blog/some-post')
            ->comment('Nice one', $user);
        $this->assertSame(['https://harun.dev/blog/some-post'], $this->purged());

        RoadmapCommentThread::forKey('aws/s3/basics')->comment('Thanks', $user);
        $purged = $this->purged();
        foreach (['https://harun.dev/roadmaps', 'https://harun.dev/roadmaps/aws', 'https://harun.dev/roadmaps/aws/s3/basics'] as $url) {
            $this->assertContains($url, $purged);
        }
    }

    #[Test]
    public function a_failed_purge_never_breaks_the_save(): void
    {
        config(['services.cloudflare.zone_id' => 'zone-1', 'services.cloudflare.purge_token' => 'secret']);
        Http::fake(['api.cloudflare.com/*' => Http::response(['success' => false], 500)]);

        BioLink::create(['label' => 'Site', 'url' => 'https://example.com', 'icon' => 'link']);
        EdgeCache::flush();

        $this->assertDatabaseHas('bio_links', ['label' => 'Site']);
    }
}
