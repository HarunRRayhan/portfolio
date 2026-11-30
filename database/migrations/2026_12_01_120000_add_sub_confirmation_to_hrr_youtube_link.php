<?php

use App\Models\BioLink;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Models\ShortLinkClick;
use Illuminate\Database\Migrations\Migration;

/**
 * Adds `sub_confirmation=1` to the /hrr (Bangla) YouTube bio link so visitors
 * land on the subscribe prompt, like the English link. The bio link is saved
 * per model so it resolves a short link for the new URL; that fresh code is
 * then folded into the already-shared one so old and new share URLs agree and
 * click history stays on one row.
 */
return new class extends Migration
{
    private const OLD = 'https://www.youtube.com/@HarunRRayhan';

    private const NEW = 'https://www.youtube.com/@HarunRRayhan?sub_confirmation=1';

    public function up(): void
    {
        $this->swap(self::OLD, self::NEW);
    }

    public function down(): void
    {
        $this->swap(self::NEW, self::OLD);
    }

    private function swap(string $from, string $to): void
    {
        $previous = ShortLink::where('destination_url', $from)->first();

        BioLink::where('locale', 'bn')->where('icon', 'youtube')->where('url', $from)->get()
            ->each(fn (BioLink $link) => $link->update(['url' => $to]));

        if (! $previous) {
            return;
        }

        while ($duplicate = ShortLink::where('destination_url', $to)
            ->whereKeyNot($previous->getKey())
            ->first()) {
            BioLink::where('short_link_id', $duplicate->getKey())
                ->update(['short_link_id' => $previous->getKey()]);
            MediaItem::where('short_link_id', $duplicate->getKey())
                ->update(['short_link_id' => $previous->getKey()]);
            ShortLinkClick::where('short_link_id', $duplicate->getKey())
                ->update(['short_link_id' => $previous->getKey()]);

            $duplicate->delete();
        }

        // Model save (not a mass update) so url_hash follows the destination.
        $previous->update(['destination_url' => $to]);
    }
};
