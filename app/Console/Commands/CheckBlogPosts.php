<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Symfony\Component\Yaml\Exception\ParseException;
use Symfony\Component\Yaml\Yaml;

/**
 * Pre-flight for a post before its pull request: the rules that otherwise
 * only show up as a failed release, a missing cover or a broken cross-post.
 */
class CheckBlogPosts extends Command
{
    private const COVER_SIZE = [1600, 840];

    private const CLOSING_LINKS = ['https://x.com/harundotdev', 'https://harun.dev/bio'];

    protected $signature = 'blog:check
        {slug?* : Post slugs to check. Default: every unpublished draft}
        {--all : Check every post in the catalog}
        {--ci : For drafts, report a missing cover or figure GIF as a warning, since those arrive before publishing}';

    protected $description = 'Check blog posts against the publishing rules (frontmatter, cover, closing links, figure fallbacks)';

    public function handle(): int
    {
        $files = $this->targets();

        if ($files === null) {
            return self::FAILURE;
        }

        if ($files === []) {
            $this->info('No unpublished drafts to check. Pass a slug or --all.');

            return self::SUCCESS;
        }

        $failed = 0;
        $warned = 0;

        foreach ($files as $file) {
            [$errors, $warnings] = $this->check($file);
            $failed += $errors === [] ? 0 : 1;
            $warned += count($warnings);

            $this->line(sprintf('%s %s', $errors === [] ? '<info>PASS</info>' : '<error>FAIL</error>', basename($file, '.md')));
            foreach ($errors as $error) {
                $this->line("  <fg=red>error</>   {$error}");
            }
            foreach ($warnings as $warning) {
                $this->line("  <fg=yellow>warning</> {$warning}");
            }
        }

        $this->newLine();
        $summary = sprintf('%d post(s) checked, %d failed, %d warning(s).', count($files), $failed, $warned);
        $failed === 0 ? $this->info($summary) : $this->error($summary);

        return $failed === 0 ? self::SUCCESS : self::FAILURE;
    }

    /** @return list<string>|null null when a requested slug has no file */
    private function targets(): ?array
    {
        $dir = resource_path('blog/posts');
        $slugs = (array) $this->argument('slug');

        if ($slugs !== []) {
            $files = [];
            foreach ($slugs as $slug) {
                $file = $dir.'/'.basename((string) $slug, '.md').'.md';
                if (! is_file($file)) {
                    $this->error("No post file at resources/blog/posts/{$slug}.md");

                    return null;
                }
                $files[] = $file;
            }

            return $files;
        }

        $all = glob($dir.'/*.md') ?: [];

        if ($this->option('all')) {
            return $all;
        }

        return array_values(array_filter($all, function (string $file): bool {
            $head = (string) file_get_contents($file, false, null, 0, 4096);

            return preg_match('/^draft:\s*true\b/m', $head) === 1;
        }));
    }

    /** @return array{0: list<string>, 1: list<string>} errors, warnings */
    private function check(string $file): array
    {
        $errors = [];
        $warnings = [];
        $contents = (string) file_get_contents($file);

        if (! preg_match('/^---\R(.*?)\R---\R(.*)\z/s', $contents, $matches)) {
            return [['Frontmatter block (--- ... ---) is missing or malformed.'], []];
        }

        try {
            $meta = Yaml::parse($matches[1]);
        } catch (ParseException $e) {
            return [['Frontmatter is not valid YAML: '.$e->getMessage()], []];
        }

        if (! is_array($meta)) {
            return [['Frontmatter is empty.'], []];
        }

        $body = $matches[2];
        $slug = basename($file, '.md');

        foreach (['title', 'slug', 'brief', 'publishedAt', 'readTimeInMinutes'] as $field) {
            if (! isset($meta[$field]) || trim((string) $meta[$field]) === '') {
                $errors[] = "Frontmatter is missing `{$field}`.";
            }
        }

        if (isset($meta['slug']) && (string) $meta['slug'] !== $slug) {
            $errors[] = "Frontmatter slug \"{$meta['slug']}\" does not match the file name \"{$slug}.md\".";
        }

        if (trim($body) === '') {
            $errors[] = 'The post body is empty.';
        }

        $isDraft = filter_var($meta['draft'] ?? false, FILTER_VALIDATE_BOOLEAN);
        array_push($errors, ...$this->dateErrors($meta, $isDraft));

        if ($isDraft && trim((string) ($meta['draftToken'] ?? '')) === '') {
            $warnings[] = 'Draft has no `draftToken`, so it has no preview URL.';
        }

        if (isset($meta['readTimeInMinutes']) && (int) $meta['readTimeInMinutes'] < 1) {
            $errors[] = '`readTimeInMinutes` must be at least 1.';
        }

        array_push($errors, ...$this->tagErrors($meta['tags'] ?? null));
        [$coverErrors, $coverWarnings] = $this->coverProblems($meta['coverImageUrl'] ?? null, $slug);
        array_push($errors, ...$coverErrors, ...$this->closingErrors($body), ...$this->assetErrors($body), ...$this->activityErrors($body, $slug));
        array_push($warnings, ...$coverWarnings);

        if ($isDraft && $this->option('ci')) {
            $pending = '/^(Cover file is missing|`coverImageUrl` is missing|Figure "[^"]+" has no GIF fallback)/';
            array_push($warnings, ...preg_grep($pending, $errors));
            $errors = array_values(preg_grep($pending, $errors, PREG_GREP_INVERT));
        }

        $prose = preg_replace('#<(pre|code)\b.*?</\1>#s', '', $body) ?? $body;
        if (($offset = strpos($prose, '—')) !== false || ($offset = stripos($prose, '&mdash;')) !== false) {
            $errors[] = 'Em dash in the text near "'.$this->excerpt($prose, $offset).'". Rewrite the sentence without it.';
        }

        return [$errors, $warnings];
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return list<string>
     */
    private function dateErrors(array $meta, bool $isDraft): array
    {
        if (! isset($meta['publishedAt'])) {
            return [];
        }

        try {
            $publishedAt = Carbon::parse((string) $meta['publishedAt']);
        } catch (\Throwable) {
            return ["`publishedAt` is not a date: \"{$meta['publishedAt']}\"."];
        }

        // blog:publish-scheduled publishes every due draft, and CI runs it on the real catalog.
        if ($isDraft && $publishedAt->lessThanOrEqualTo(Carbon::now())) {
            return ['Draft `publishedAt` is in the past ('.$publishedAt->toIso8601String().'). Keep it in the future until you publish, or the next blog:publish-scheduled run publishes it.'];
        }

        return [];
    }

    /** @return list<string> */
    private function tagErrors(mixed $tags): array
    {
        if (! is_array($tags) || $tags === []) {
            return ['Add at least one tag (`name` and `slug`).'];
        }

        foreach ($tags as $tag) {
            if (! is_array($tag) || ! isset($tag['name'], $tag['slug'])) {
                return ['Every tag needs a `name` and a `slug`.'];
            }

            if (preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', (string) $tag['slug']) !== 1) {
                return ["Tag slug \"{$tag['slug']}\" should be lowercase words joined by hyphens."];
            }
        }

        return [];
    }

    /** @return array{0: list<string>, 1: list<string>} errors, warnings */
    private function coverProblems(mixed $cover, string $slug): array
    {
        if (! is_string($cover) || trim($cover) === '') {
            return [['`coverImageUrl` is missing. Expected /blog-assets/'.$slug.'/cover.jpg.'], []];
        }

        if (! str_starts_with($cover, '/')) {
            return [[], ["Cover is a remote URL ({$cover}), so its file and size were not checked."]];
        }

        $path = public_path(ltrim($cover, '/'));

        if (! is_file($path)) {
            return [["Cover file is missing: public{$cover}."], []];
        }

        $warnings = [];
        if (! str_starts_with($cover, "/blog-assets/{$slug}/")) {
            $warnings[] = "Cover lives outside /blog-assets/{$slug}/ ({$cover}).";
        }

        // getimagesize() cannot read vector covers, and they have no pixel size to compare.
        if (strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'svg') {
            return [[], $warnings];
        }

        $size = @getimagesize($path);
        if ($size === false) {
            return [["Cover is not a readable image: public{$cover}."], $warnings];
        }

        if ([$size[0], $size[1]] !== self::COVER_SIZE) {
            $warnings[] = sprintf('Cover is %dx%d; the template size is %dx%d.', $size[0], $size[1], ...self::COVER_SIZE);
        }

        return [[], $warnings];
    }

    /** @return list<string> */
    private function closingErrors(string $body): array
    {
        $errors = [];

        foreach (self::CLOSING_LINKS as $url) {
            if (preg_match_all('#<a\b[^>]*\bhref="'.preg_quote($url, '#').'/?"[^>]*>#i', $body, $anchors) === 0) {
                $errors[] = "Closing is missing a link to {$url}.";

                continue;
            }

            $tag = end($anchors[0]);
            if (! str_contains($tag, 'target="_blank"') || preg_match('/rel="[^"]*noopener[^"]*"/', $tag) !== 1 || preg_match('/rel="[^"]*noreferrer[^"]*"/', $tag) !== 1) {
                $errors[] = "The link to {$url} needs target=\"_blank\" rel=\"noopener noreferrer\".";
            }
        }

        return $errors;
    }

    /**
     * Local images and media must be committed, or the R2 sync has nothing to upload.
     *
     * @return list<string>
     */
    private function assetErrors(string $body): array
    {
        preg_match_all('#\b(?:src|poster)="(/[^"?\#]+)#', $body, $matches);
        $missing = [];

        foreach (array_unique($matches[1]) as $url) {
            if (! str_starts_with($url, '//') && ! is_file(public_path(ltrim($url, '/')))) {
                $missing[] = "Referenced file is missing: public{$url}.";
            }
        }

        return $missing;
    }

    /** @return list<string> */
    private function activityErrors(string $body, string $slug): array
    {
        if (preg_match_all('#<div data-blog-activity="([^"]*)"([^>]*)>#', $body, $matches, PREG_SET_ORDER) === 0) {
            return [];
        }

        $registry = (string) @file_get_contents(resource_path('js/Components/BlogActivities/mountBlogActivities.tsx'));
        $errors = [];

        foreach ($matches as $match) {
            $id = $match[1];

            // BlogRepository::withActivityFallbacks() only rewrites this exact shape.
            if (preg_match('#^<div data-blog-activity="[\w-]+"(?: data-algorithm="([\w-]+)")?>$#', $match[0], $shape) !== 1) {
                $errors[] = "Figure \"{$id}\" must be written exactly as <div data-blog-activity=\"id\"></div> (optionally with data-algorithm), or it gets no cross-post fallback.";

                continue;
            }

            if ($registry !== '' && preg_match('/^\s*[\'"]?'.preg_quote($id, '/').'[\'"]?\s*:/m', $registry) !== 1) {
                $errors[] = "Figure \"{$id}\" is not registered in mountBlogActivities.tsx.";
            }

            $key = $id.(isset($shape[1]) ? '-'.$shape[1] : '');
            $gif = "/blog-assets/{$slug}/activity-{$key}.gif";
            if (! is_file(public_path(ltrim($gif, '/')))) {
                $errors[] = "Figure \"{$key}\" has no GIF fallback at public{$gif}. Run: node scripts/capture-activity-gifs.mjs {$slug}";
            }
        }

        return array_values(array_unique($errors));
    }

    private function excerpt(string $text, int $offset): string
    {
        $start = max(0, $offset - 30);

        return trim(preg_replace('/\s+/', ' ', strip_tags(mb_strcut($text, $start, 70))) ?? '');
    }
}
