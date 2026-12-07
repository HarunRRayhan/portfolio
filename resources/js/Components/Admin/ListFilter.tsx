import { Search, X } from 'lucide-react'

/** True when every word of the query appears in one of the fields. An empty query matches everything. */
export function matchesFilter(query: string, ...fields: (string | null | undefined)[]): boolean {
  const haystack = fields.filter(Boolean).join(' ').toLowerCase()

  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

/** Filter-as-you-type box for an admin list that already has every row on the page. */
export default function ListFilter({
  value,
  onChange,
  label,
  shown,
  total,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  shown: number
  total: number
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && onChange('')}
          aria-label={label}
          placeholder={label}
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-lg border-gray-200 py-2 pl-9 pr-9 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500 [&::-webkit-search-cancel-button]:hidden"
        />
        {value !== '' && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear filter"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {value.trim() !== '' && (
        <p role="status" className="shrink-0 text-sm tabular-nums text-gray-500">
          {shown} of {total}
        </p>
      )}
    </div>
  )
}
