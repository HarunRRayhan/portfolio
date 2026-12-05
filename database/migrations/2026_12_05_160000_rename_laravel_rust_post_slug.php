<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The Laravel Rust post went live as laravel-rust-beta-what-to-move-off-php and
 * was renamed to match its title. Views, comment thread, schedule and the
 * blog:ping / crosspost ledger are keyed by slug: moving them keeps the view
 * count. Ledger rows are copied, not moved: the old scheduler keeps running
 * the old slug until its release swaps, and it must still see them as sent.
 */
return new class extends Migration
{
    private const OLD = 'laravel-rust-beta-what-to-move-off-php';

    private const NEW = 'laravel-released-its-rust-framework';

    private const TABLES = ['blog_post_views', 'blog_comment_threads', 'blog_post_schedules'];

    public function up(): void
    {
        $this->move(self::OLD, self::NEW);

        if (Schema::hasTable('blog_crossposts')) {
            DB::table('blog_crossposts')->where('slug', self::OLD)->get()->each(function (object $row): void {
                $copy = (array) $row;
                unset($copy['id']);
                $copy['slug'] = self::NEW;
                DB::table('blog_crossposts')->updateOrInsert(['slug' => self::NEW, 'platform' => $row->platform], $copy);
            });
        }
    }

    public function down(): void
    {
        $this->move(self::NEW, self::OLD);

        if (Schema::hasTable('blog_crossposts')) {
            DB::table('blog_crossposts')->where('slug', self::NEW)->delete();
        }
    }

    private function move(string $from, string $to): void
    {
        foreach (self::TABLES as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->where('slug', $from)->update(['slug' => $to]);
            }
        }
    }
};
