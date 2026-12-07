<?php

namespace Tests\Feature\Admin;

use App\Models\BioLink;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BulkActionsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['email_verified_at' => now(), 'role' => 'admin']);
    }

    public function test_short_links_can_be_turned_off_on_and_deleted_together(): void
    {
        $admin = $this->admin();
        [$a, $b, $c] = collect(['a', 'b', 'c'])->map(fn (string $path) => ShortLink::create(['destination_url' => "https://example.com/{$path}"]))->all();

        $this->actingAs($admin)->from('/admin/short')
            ->post('/admin/short/bulk', ['ids' => [$a->id, $b->id], 'action' => 'deactivate'])
            ->assertRedirect('/admin/short')
            ->assertSessionHas('flash.message', 'Turned off 2 short links.');
        $this->assertFalse($a->fresh()->is_active);
        $this->assertFalse($b->fresh()->is_active);
        $this->assertTrue($c->fresh()->is_active);

        $this->actingAs($admin)->post('/admin/short/bulk', ['ids' => [$a->id], 'action' => 'activate'])
            ->assertSessionHas('flash.message', 'Turned on 1 short link.');
        $this->assertTrue($a->fresh()->is_active);

        // An id that no longer exists is skipped, not an error.
        $this->actingAs($admin)->post('/admin/short/bulk', ['ids' => [$a->id, $b->id, 999999], 'action' => 'delete'])
            ->assertSessionHas('flash.message', 'Deleted 2 short links.');
        $this->assertSame([$c->id], ShortLink::query()->pluck('id')->all());
    }

    public function test_bio_links_can_be_hidden_and_deleted_together_and_lose_their_thumbnails(): void
    {
        Storage::fake('public');
        $admin = $this->admin();
        $path = 'bio-thumbnails/thumb.png';
        Storage::disk('public')->put($path, 'image');
        $first = BioLink::create(['label' => 'First', 'url' => 'https://example.com/first', 'icon' => 'link', 'thumbnail_path' => $path]);
        $second = BioLink::create(['label' => 'Second', 'url' => 'https://example.com/second', 'icon' => 'link']);
        $kept = BioLink::create(['label' => 'Kept', 'url' => 'https://example.com/kept', 'icon' => 'link']);

        $this->actingAs($admin)->post('/admin/bio/bulk', ['ids' => [$first->id, $second->id], 'action' => 'deactivate'])
            ->assertSessionHas('flash.message', 'Turned off 2 bio links.');
        $this->assertFalse($first->fresh()->is_active);
        $this->assertTrue($kept->fresh()->is_active);

        $this->actingAs($admin)->post('/admin/bio/bulk', ['ids' => [$first->id, $second->id], 'action' => 'delete'])
            ->assertSessionHas('flash.message', 'Deleted 2 bio links.');
        $this->assertSame([$kept->id], BioLink::query()->pluck('id')->all());
        Storage::disk('public')->assertMissing($path);
    }

    public function test_media_items_can_be_hidden_and_deleted_together(): void
    {
        $admin = $this->admin();
        $talk = MediaItem::create(['type' => 'video', 'title' => 'Talk', 'url' => 'https://youtube.com/watch?v=aaaaaaaaaaa']);
        $deck = MediaItem::create(['type' => 'slide', 'title' => 'Deck', 'url' => 'https://docs.google.com/presentation/d/abc']);

        $this->actingAs($admin)->post('/admin/media/bulk', ['ids' => [$talk->id, $deck->id], 'action' => 'deactivate'])
            ->assertSessionHas('flash.message', 'Turned off 2 media items.');
        $this->assertFalse($talk->fresh()->is_active);

        $this->actingAs($admin)->post('/admin/media/bulk', ['ids' => [$talk->id], 'action' => 'delete'])
            ->assertSessionHas('flash.message', 'Deleted 1 media item.');
        $this->assertSame([$deck->id], MediaItem::query()->pluck('id')->all());
    }

    public function test_bulk_delete_keeps_short_links_a_bio_link_or_media_item_still_uses(): void
    {
        $bio = BioLink::create(['label' => 'Newsletter', 'url' => 'https://example.com/newsletter', 'icon' => 'link']);
        $media = MediaItem::create(['type' => 'video', 'title' => 'Talk', 'url' => 'https://youtube.com/watch?v=aaaaaaaaaaa']);
        $free = ShortLink::create(['destination_url' => 'https://example.com/free']);
        $this->assertNotNull($bio->short_link_id);
        $this->assertNotNull($media->short_link_id);

        $this->actingAs($this->admin())
            ->post('/admin/short/bulk', ['ids' => [$bio->short_link_id, $media->short_link_id, $free->id], 'action' => 'delete'])
            ->assertSessionHas('flash.message', 'Deleted 1 short link. Kept 2 still in use.');

        $this->assertNull(ShortLink::find($free->id));
        $this->assertSame($bio->short_link_id, $bio->fresh()->short_link_id);
        $this->assertNotNull(ShortLink::find($media->short_link_id));

        // Turning them off in bulk is still allowed.
        $this->actingAs($this->admin())
            ->post('/admin/short/bulk', ['ids' => [$bio->short_link_id], 'action' => 'deactivate'])
            ->assertSessionHas('flash.message', 'Turned off 1 short link.');
    }

    public function test_bulk_actions_validate_input_and_are_admin_only(): void
    {
        $link = ShortLink::create(['destination_url' => 'https://example.com/a']);

        foreach (['/admin/short/bulk', '/admin/bio/bulk', '/admin/media/bulk'] as $url) {
            $this->post($url, ['ids' => [$link->id], 'action' => 'delete'])->assertRedirect('/login');
        }

        $member = User::factory()->create(['email_verified_at' => now(), 'terms_accepted_at' => now()]);
        $this->actingAs($member)->post('/admin/short/bulk', ['ids' => [$link->id], 'action' => 'delete'])->assertForbidden();

        $this->actingAs($this->admin())->post('/admin/short/bulk', ['ids' => [], 'action' => 'delete'])->assertSessionHasErrors('ids');
        $this->actingAs($this->admin())->post('/admin/short/bulk', ['ids' => [$link->id], 'action' => 'purge'])->assertSessionHasErrors('action');
        $this->assertTrue($link->fresh()->exists);
    }
}
