<?php

namespace Tests\Feature\Admin;

use App\Models\BioLink;
use App\Models\ConsultationBooking;
use App\Models\ConsultationTier;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_admins_can_search(): void
    {
        $this->getJson(route('admin.search', ['q' => 'laravel']))->assertUnauthorized();

        $customer = User::factory()->create(['email_verified_at' => now(), 'terms_accepted_at' => now()]);
        $this->actingAs($customer)->getJson(route('admin.search', ['q' => 'laravel']))->assertForbidden();
    }

    public function test_a_query_under_two_characters_returns_nothing(): void
    {
        $this->actingAs($this->admin())->getJson(route('admin.search', ['q' => ' a ']))->assertOk()->assertExactJson(['results' => []]);
    }

    public function test_it_finds_posts_links_media_and_bookings_by_name(): void
    {
        $short = ShortLink::create(['destination_url' => 'https://example.com/zebra-landing', 'title' => 'Zebra campaign']);
        $bio = BioLink::create(['label' => 'Zebra newsletter', 'url' => 'https://example.com/n', 'icon' => 'link']);
        $media = MediaItem::create(['type' => 'slide', 'title' => 'Zebra talk', 'slug' => 'zebra-talk', 'url' => 'https://example.com/t']);
        $booking = $this->booking(['client_name' => 'Zed Zebra', 'company_name' => 'Stripes Ltd']);
        $this->booking(['client_name' => 'Someone Else']);

        $results = $this->actingAs($this->admin())
            ->getJson(route('admin.search', ['q' => 'ZEBRA']))
            ->assertOk()
            ->json('results');

        // Bio links and media items own a short link too, so those can also show up under Short links.
        foreach ([
            ['group' => 'Short links', 'label' => 'Zebra campaign', 'hint' => '/s/'.$short->code, 'href' => route('admin.short.edit', $short), 'external' => false],
            ['group' => 'Bio links', 'label' => 'Zebra newsletter', 'hint' => 'https://example.com/n', 'href' => route('admin.bio.edit', $bio), 'external' => false],
            ['group' => 'Media', 'label' => 'Zebra talk', 'hint' => 'Slide', 'href' => route('admin.media.edit', $media), 'external' => false],
            ['group' => 'Bookings', 'label' => 'Zed Zebra', 'hint' => 'Stripes Ltd · Pending approval', 'href' => route('admin.consultations.bookings.show', $booking), 'external' => false],
        ] as $expected) {
            $this->assertContains($expected, $results);
        }
        $this->assertNotContains('Default client', array_column($results, 'label'));
        $this->assertNotContains('Someone Else', array_column($results, 'label'));
    }

    public function test_it_finds_posts_and_marks_their_state(): void
    {
        $results = collect($this->actingAs($this->admin())
            ->getJson(route('admin.search', ['q' => 'rust framework']))
            ->assertOk()
            ->json('results'));

        $post = $results->firstWhere('href', '/blog/laravel-released-its-rust-framework');
        $this->assertNotNull($post);
        $this->assertSame(['Posts', 'Published', true], [$post['group'], $post['hint'], $post['external']]);
    }

    public function test_like_wildcards_in_the_query_are_literal_and_each_group_is_capped(): void
    {
        foreach (range(1, 7) as $n) {
            ShortLink::create(['destination_url' => "https://example.com/{$n}", 'title' => "Promo {$n}"]);
        }
        $admin = $this->admin();

        $this->assertSame([], $this->actingAs($admin)->getJson(route('admin.search', ['q' => '%%']))->json('results'));
        $this->assertCount(5, $this->actingAs($admin)->getJson(route('admin.search', ['q' => 'promo']))->json('results'));
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'email_verified_at' => now(), 'terms_accepted_at' => now()]);
    }

    private function booking(array $attributes = []): ConsultationBooking
    {
        return ConsultationBooking::create($attributes + [
            'consultation_tier_id' => ConsultationTier::where('slug', 'pro')->firstOrFail()->id,
            'client_name' => 'Default client',
            'client_email' => 'default@example.test',
            'starts_at' => now()->addDays(7),
            'ends_at' => now()->addDays(7)->addMinutes(30),
            'status' => 'pending_approval',
            'list_price_cents' => 24900,
            'amount_due_cents' => 14900,
            'currency' => 'usd',
            'access_token_hash' => hash('sha256', random_bytes(32)),
        ]);
    }
}
