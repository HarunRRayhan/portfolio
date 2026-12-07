import * as Dialog from '@radix-ui/react-dialog';
import { router } from '@inertiajs/react';
import { Calendar, CornerDownLeft, ExternalLink, FileText, Image, Link2, Search, User, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface CommandPaletteItem {
    label: string;
    group: string;
    href: string;
    icon: LucideIcon;
    /** Secondary text, such as a status or a short URL. */
    hint?: string;
    external?: boolean;
    /** Extra words to match, such as "new" or "add". */
    keywords?: string;
}

interface ContentResult {
    group: string;
    label: string;
    hint: string;
    href: string;
    external: boolean;
}

const contentIcons: Record<string, LucideIcon> = {
    Posts: FileText, 'Short links': Link2, 'Bio links': User, Media: Image, Bookings: Calendar,
};

/** Posts, links, media and bookings whose name matches, fetched as the admin types. */
function useContentResults(query: string, enabled: boolean): { items: CommandPaletteItem[]; loading: boolean } {
    const [state, setState] = useState<{ query: string; items: CommandPaletteItem[] }>({ query: '', items: [] });
    const term = query.trim();
    const active = enabled && term.length >= 2;

    useEffect(() => {
        if (!active) return;

        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetch(route('admin.search', { q: term }), { headers: { Accept: 'application/json' }, signal: controller.signal })
                .then((response) => (response.ok ? response.json() : { results: [] }))
                .then((data: { results: ContentResult[] }) => setState({
                    query: term,
                    items: data.results.map((result) => ({ ...result, icon: contentIcons[result.group] ?? FileText })),
                }))
                .catch(() => {
                    // Aborted or offline: the page list still works.
                });
        }, 200);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [term, active]);

    if (!active) return { items: [], loading: false };

    // Keep the previous matches on screen while the next request is in flight.
    return { items: state.items, loading: state.query !== term };
}

function matches(item: CommandPaletteItem, query: string): boolean {
    const haystack = `${item.group} ${item.label} ${item.keywords ?? ''}`.toLowerCase();

    return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}

export default function AdminCommandPalette({ items }: { items: CommandPaletteItem[] }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const [shortcut, setShortcut] = useState('Ctrl K');
    const listRef = useRef<HTMLDivElement | null>(null);
    const content = useContentResults(query, open);
    const results = useMemo(() => [...items.filter((item) => matches(item, query)), ...content.items], [items, query, content.items]);

    useEffect(() => {
        if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut('⌘K');

        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setOpen((current) => !current);
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        if (open) {
            setQuery('');
            setActive(0);
        }
    }, [open]);

    useEffect(() => {
        listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active, results]);

    const run = (item: CommandPaletteItem | undefined) => {
        if (!item) return;
        setOpen(false);
        if (item.external) window.open(item.href, '_blank', 'noopener,noreferrer');
        else router.visit(item.href);
    };

    const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (results.length === 0) return;
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((current) => (current + step + results.length) % results.length);
        } else if (event.key === 'Home' && results.length > 0) {
            event.preventDefault();
            setActive(0);
        } else if (event.key === 'End' && results.length > 0) {
            event.preventDefault();
            setActive(results.length - 1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            run(results[active]);
        }
    };

    if (items.length === 0) return null;

    return (
        <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger aria-label="Search admin pages" aria-keyshortcuts="Meta+K Control+K"
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border bg-background px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Go to…</span>
                <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-sans text-[0.7rem] font-medium sm:inline">{shortcut}</kbd>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
                <Dialog.Content aria-describedby={undefined}
                    className="no-dark fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-lg border bg-background text-foreground shadow-2xl focus:outline-none">
                    <Dialog.Title className="sr-only">Go to an admin page</Dialog.Title>
                    <div className="flex items-center gap-2 border-b px-3">
                        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <input type="text" role="combobox" aria-label="Search admin pages" aria-expanded="true" aria-controls="admin-command-list"
                            aria-activedescendant={results[active] ? `admin-command-${active}` : undefined} aria-autocomplete="list"
                            autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Search pages, posts, links, bookings…"
                            value={query}
                            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
                            onKeyDown={onInputKeyDown}
                            className="h-12 w-full border-0 bg-transparent p-0 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0" />
                    </div>
                    <div ref={listRef} id="admin-command-list" role="listbox" aria-label="Admin pages" className="max-h-[min(22rem,60vh)] overflow-y-auto p-2">
                        {results.length === 0 && (
                            <p role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">
                                {content.loading ? 'Searching…' : `Nothing matches “${query}”.`}
                            </p>
                        )}
                        {results.map((item, index) => {
                            const Icon = item.icon;
                            const selected = index === active;
                            const startsGroup = index === 0 || results[index - 1].group !== item.group;

                            return (
                                <div key={`${item.group}-${item.href}-${item.label}`}>
                                    {startsGroup && <p aria-hidden="true" className="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{item.group}</p>}
                                    <div id={`admin-command-${index}`} role="option" aria-selected={selected} aria-label={`${item.group}: ${item.label}`}
                                        onMouseMove={() => setActive(index)} onClick={() => run(item)}
                                        className={'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm ' + (selected ? 'bg-muted text-foreground' : 'text-muted-foreground')}>
                                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                                        {item.hint && <span className="max-w-[40%] shrink-0 truncate text-xs text-muted-foreground">{item.hint}</span>}
                                        {item.external && <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                        {selected && <CornerDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
