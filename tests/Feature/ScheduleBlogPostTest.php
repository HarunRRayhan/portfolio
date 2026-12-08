<?php

namespace Tests\Feature;

use App\Models\BlogPostSchedule;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CreatesDraftBlogPost;
use Tests\TestCase;

class ScheduleBlogPostTest extends TestCase
{
    use CreatesDraftBlogPost;
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_admin_can_schedule_a_draft_and_it_goes_live_without_rewriting_the_file(): void
    {
        $draft = $this->createDraftBlogPost();
        $path = resource_path('blog/posts/'.$draft['slug'].'.md');
        $admin = User::factory()->create([
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);

        $this->post(route('admin.posts.schedule', $draft['slug']), [
            'publish_at' => '2030-10-13T11:00',
        ])->assertRedirect('/login');

        $this->actingAs($admin)
            ->get(route('admin.posts.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Posts/Index')
                ->where('scheduleTimezone', 'Asia/Dhaka')
                ->where('today', fn ($today) => is_string($today) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $today) === 1)
                ->where('posts', fn ($posts) => collect($posts)->contains(
                    fn ($post) => $post['slug'] === $draft['slug']
                        && $post['canSchedule'] === true
                        && $post['isScheduled'] === false
                        && $post['calendarDate'] === null
                )));

        $this->actingAs($admin)
            ->post(route('admin.posts.schedule', $draft['slug']), [
                'publish_at' => '2020-01-01T11:00',
            ])
            ->assertSessionHasErrors('publish_at');

        $this->actingAs($admin)
            ->post(route('admin.posts.schedule', $draft['slug']), [
                'publish_at' => '2030-10-13T11:00',
            ])
            ->assertRedirect(route('admin.posts.index'));

        $this->actingAs($admin)
            ->get(route('admin.posts.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('posts', fn ($posts) => collect($posts)->contains(
                    fn ($post) => $post['slug'] === $draft['slug']
                        && $post['calendarDate'] === '2030-10-13'
                        && $post['calendarTime'] === '11:00 AM'
                        && $post['isScheduled'] === true
                )));

        $schedule = BlogPostSchedule::query()->where('slug', $draft['slug'])->first();
        $this->assertNotNull($schedule);
        $this->assertSame('2030-10-13 05:00:00', $schedule->publish_at->utc()->format('Y-m-d H:i:s'));
        $this->assertNull($schedule->notified_at);

        $this->get('/blog/'.$draft['slug'])->assertNotFound();
        $this->get('/blog/'.$draft['slug'].'/draft/'.$draft['token'])->assertOk();

        Carbon::setTestNow(Carbon::parse('2030-10-13 05:00:00', 'UTC'));

        $this->get('/blog/'.$draft['slug'])->assertOk();
        $this->get('/blog/'.$draft['slug'].'/draft/'.$draft['token'])->assertRedirect('/blog/'.$draft['slug']);
        $this->get('/sitemap.xml')->assertSee('/blog/'.$draft['slug'], false);
        $this->get('/blog/feed.xml')->assertSee('/blog/'.$draft['slug'], false);
        $this->get('/blog/feed.xml')->assertSee('rel="hub"', false);

        Http::fake([
            'https://api.indexnow.org/indexnow' => Http::response('', 200),
        ]);
        config([
            'app.url' => 'https://harun.dev',
            'ai.indexnow_key' => '0123456789abcdef',
        ]);

        $this->artisan('blog:publish-scheduled')
            ->expectsOutputToContain('Notified IndexNow about 1 new post URL(s).')
            ->expectsOutputToContain('Google retired /ping?sitemap=')
            ->assertSuccessful();

        $this->assertStringContainsString('draft: true', (string) file_get_contents($path));
        $this->assertNotNull($schedule->fresh()?->notified_at);

        Http::assertSent(function ($request) use ($draft): bool {
            $data = $request->data();

            return $request->url() === 'https://api.indexnow.org/indexnow'
                && ($data['urlList'] ?? null) === ['https://harun.dev/blog/'.$draft['slug']];
        });

        $this->artisan('blog:publish-scheduled')->assertSuccessful();
        Http::assertSentCount(1);
    }

    public function test_admin_boards_list_scheduled_drafts_as_scheduled_not_as_drafts(): void
    {
        $scheduled = $this->createDraftBlogPost();
        $unscheduled = $this->createDraftBlogPost();
        $admin = User::factory()->create([
            'role' => 'admin',
            'email_verified_at' => now(),
        ]);

        BlogPostSchedule::create([
            'slug' => $scheduled['slug'],
            'publish_at' => Carbon::parse('2030-10-13 05:00:00', 'UTC'),
        ]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('scheduleTimezone', 'Asia/Dhaka')
                ->where('stats.scheduledPosts', fn ($count) => $count >= 1)
                ->where('scheduledPostsList', fn ($posts) => collect($posts)->contains(
                    fn ($post) => $post['slug'] === $scheduled['slug']
                        && $post['scheduledForHuman'] === 'Sun, Oct 13, 2030 11:00 AM'
                ))
                ->where('draftPostsList', fn ($posts) => collect($posts)->contains(
                    fn ($post) => $post['slug'] === $unscheduled['slug']
                ) && ! collect($posts)->contains(
                    fn ($post) => $post['slug'] === $scheduled['slug']
                )));

        $this->actingAs($admin)
            ->get(route('admin.posts.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.scheduledPosts', fn ($count) => $count >= 1)
                ->where('stats.draftPosts', fn ($count) => $count >= 1));
    }

    public function test_scheduled_posts_are_listed_by_their_publish_date_not_the_file_placeholder(): void
    {
        $older = $this->createDraftBlogPost();
        $newer = $this->createDraftBlogPost();

        BlogPostSchedule::create(['slug' => $older['slug'], 'publish_at' => Carbon::parse('2030-10-10 06:00:00', 'UTC')]);
        BlogPostSchedule::create(['slug' => $newer['slug'], 'publish_at' => Carbon::parse('2030-10-19 06:00:00', 'UTC')]);
        Carbon::setTestNow(Carbon::parse('2030-10-20 00:00:00', 'UTC'));

        $feed = $this->get('/blog/feed.xml')->assertOk()->getContent();

        $this->assertLessThan(
            strpos($feed, '/blog/'.$older['slug']),
            strpos($feed, '/blog/'.$newer['slug']),
        );
    }

    public function test_the_load_balancer_schedule_migration_stays_out_of_the_test_database(): void
    {
        $this->assertNull(
            BlogPostSchedule::query()->where('slug', 'eight-load-balancer-algorithms')->first(),
        );
    }

    public function test_the_presigned_url_schedule_migration_stays_out_of_the_test_database(): void
    {
        $this->assertNull(
            BlogPostSchedule::query()->where('slug', 'why-s3-presigned-urls')->first(),
        );
    }

    public function test_the_terraform_or_pulumi_schedule_migration_stays_out_of_the_test_database(): void
    {
        $this->assertNull(
            BlogPostSchedule::query()->where('slug', 'terraform-or-pulumi')->first(),
        );
    }

    public function test_the_cloudflare_waf_post_schedule_migration_stays_out_of_the_test_database(): void
    {
        $this->assertNull(
            BlogPostSchedule::query()->where('slug', 'block-scanner-traffic-cloudflare-waf-rules')->first(),
        );
    }
}
