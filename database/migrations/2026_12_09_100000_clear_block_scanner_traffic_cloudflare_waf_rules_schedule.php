<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The post was published by hand before its 15:00 UTC schedule. A leftover row would keep
     * overriding the post's date with the schedule time, so remove it and let the file's
     * publishedAt decide.
     */
    public function up(): void
    {
        if (! app()->environment('production')) {
            return;
        }

        DB::table('blog_post_schedules')->where('slug', 'block-scanner-traffic-cloudflare-waf-rules')->delete();
    }

    public function down(): void
    {
        // The schedule was only a placeholder for a publish that already happened.
    }
};
