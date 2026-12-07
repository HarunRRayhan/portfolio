<?php

use App\Models\BioLink;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Models\ShortLinkClick;
use Illuminate\Database\Migrations\Migration;

/**
 * 2026_11_30_120000_point_youtube_bio_link_at_harundotdev moved the YouTube
 * BioLink's url, and BioLink::booted() resolved a brand new short link for the
 * new destination -- leaving the previously shared /s/{code} pointing at
 *
 * @SkillupWithHarun, a handle that now 404s.
 *
 * This moves the existing short link (the one that was already shared) onto
 * the new destination and folds the freshly created duplicate into it, so old
 * and new share URLs land on the same channel and click history stays on one
 * row.
 */
return new class extends Migration
{
    private const OLD = 'https://www.youtube.com/@SkillupWithHarun?sub_confirmation=1';

    private const NEW = 'https://www.youtube.com/@harundotdev?sub_confirmation=1';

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
