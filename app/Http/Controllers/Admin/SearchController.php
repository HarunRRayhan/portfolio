<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BioLink;
use App\Models\ConsultationBooking;
use App\Models\MediaItem;
use App\Models\ShortLink;
use App\Support\BlogRepository;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Content results for the admin command palette (Cmd/Ctrl+K).
 */
class SearchController extends Controller
{
    private const PER_GROUP = 5;

    public function __invoke(Request $request, BlogRepository $blog): JsonResponse
    {
        $query = mb_substr(trim($request->string('q')->toString()), 0, 100);

        if (mb_strlen($query) < 2) {
            return response()->json(['results' => []]);
        }

        return response()->json(['results' => [
            ...$this->posts($blog, $query),
            ...$this->shortLinks($query),
            ...$this->bioLinks($query),
            ...$this->media($query),
            ...$this->bookings($query),
        ]]);
    }

    /** @return list<array<string, mixed>> */
    private function posts(BlogRepository $blog, string $query): array
    {
        $needle = mb_strtolower($query);

        return collect($blog->posts())
            ->filter(fn (array $post): bool => str_contains(mb_strtolower($post['title'].' '.$post['slug']), $needle))
            ->sortByDesc(fn (array $post): int => $blog->effectivePublishedAt($post)->timestamp)
            ->take(self::PER_GROUP)
            ->map(function (array $post) use ($blog): array {
                $public = $blog->isPublic($post);

                return $this->result(
                    'Posts',
                    (string) $post['title'],
                    $public ? 'Published' : ($blog->isScheduled($post) ? 'Scheduled' : 'Draft'),
                    $public ? $blog->relativeUrl($post['slug']) : ($blog->previewUrl($post['slug']) ?? route('admin.posts.index')),
                    external: true,
                );
            })
            ->values()
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function shortLinks(string $query): array
    {
        return $this->matching(ShortLink::query(), ['code', 'title', 'destination_url'], $query)
            ->latest('id')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (ShortLink $link): array => $this->result(
                'Short links',
                $link->title ?: '/s/'.$link->code,
                $link->title ? '/s/'.$link->code : (string) $link->destination_url,
                route('admin.short.edit', $link),
            ))
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function bioLinks(string $query): array
    {
        return $this->matching(BioLink::query(), ['label', 'url'], $query)
            ->latest('id')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (BioLink $link): array => $this->result('Bio links', (string) $link->label, (string) $link->url, route('admin.bio.edit', $link)))
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function media(string $query): array
    {
        return $this->matching(MediaItem::query(), ['title', 'slug'], $query)
            ->latest('id')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (MediaItem $item): array => $this->result('Media', (string) $item->title, ucfirst((string) $item->type), route('admin.media.edit', $item)))
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function bookings(string $query): array
    {
        return $this->matching(ConsultationBooking::query(), ['client_name', 'client_email', 'company_name', 'public_id'], $query)
            ->latest('id')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (ConsultationBooking $booking): array => $this->result(
                'Bookings',
                (string) $booking->client_name,
                trim(($booking->company_name ? $booking->company_name.' · ' : '').ucfirst(str_replace('_', ' ', (string) $booking->status))),
                route('admin.consultations.bookings.show', $booking),
            ))
            ->all();
    }

    /**
     * Case-insensitive substring match on any column, with LIKE wildcards in the query escaped.
     *
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $builder
     * @param  list<string>  $columns
     * @return Builder<TModel>
     */
    private function matching(Builder $builder, array $columns, string $query): Builder
    {
        $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($query)).'%';

        return $builder->where(function (Builder $where) use ($columns, $pattern): void {
            foreach ($columns as $column) {
                $where->orWhereRaw("LOWER({$column}) LIKE ? ESCAPE '!'", [$pattern]);
            }
        });
    }

    /** @return array{group: string, label: string, hint: string, href: string, external: bool} */
    private function result(string $group, string $label, string $hint, string $href, bool $external = false): array
    {
        return compact('group', 'label', 'hint', 'href', 'external');
    }
}
