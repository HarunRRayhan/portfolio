<?php

use App\Models\BioLink;
use Illuminate\Database\Migrations\Migration;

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

    // Per-model update so each bio link's short-link destination follows.
    private function swap(string $from, string $to): void
    {
        BioLink::where('url', $from)->get()->each(fn (BioLink $link) => $link->update(['url' => $to]));
    }
};
