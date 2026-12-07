import { router } from '@inertiajs/react'
import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'

export interface BulkSelection {
  ids: number[]
  allIds: number[]
  toggle: (id: number) => void
  set: (ids: number[]) => void
}

/** Ticked rows of one admin list. A row that left the list is dropped from the selection. */
export function useBulkSelection(allIds: number[]): BulkSelection {
  const [picked, setPicked] = useState<number[]>([])
  const ids = picked.filter((id) => allIds.includes(id))

  return {
    ids,
    allIds,
    toggle: (id) => setPicked(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]),
    set: setPicked,
  }
}

export function RowCheckbox({ selection, id, label }: { selection: BulkSelection; id: number; label: string }) {
  return (
    <input
      type="checkbox"
      checked={selection.ids.includes(id)}
      onChange={() => selection.toggle(id)}
      aria-label={`Select ${label}`}
      className="h-4 w-4 shrink-0 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
    />
  )
}

/** Select-all row with "Turn on", "Turn off" and "Delete" for lists whose rows have an active switch. */
export default function BulkActiveBar({
  selection,
  url,
  singular,
  plural,
}: {
  selection: BulkSelection
  url: string
  singular: string
  plural: string
}) {
  const { ids, allIds, set } = selection
  const [busy, setBusy] = useState(false)
  const selectAll = useRef<HTMLInputElement | null>(null)
  const all = allIds.length > 0 && ids.length === allIds.length

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = ids.length > 0 && !all
  }, [ids.length, all])

  const run = (action: 'activate' | 'deactivate' | 'delete') =>
    router.post(
      url,
      { ids, action },
      {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
        onSuccess: () => set([]),
      },
    )
  const remove = () => {
    const what = ids.length === 1 ? `the selected ${singular}` : `the ${ids.length} selected ${plural}`
    if (confirm(`Delete ${what}? This cannot be undone.`)) run('delete')
  }
  const button = 'rounded-md px-2.5 py-1 text-sm font-medium ring-1 disabled:opacity-50 '

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 bg-gray-50 px-3 py-2.5 sm:px-4">
      <label className="flex items-center gap-2 text-sm text-gray-600">
        <input
          ref={selectAll}
          type="checkbox"
          checked={all}
          onChange={() => set(all ? [] : allIds)}
          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
        />
        {ids.length === 0 ? 'Select all' : `${ids.length} selected`}
      </label>
      {ids.length > 0 && (
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => run('activate')}
            disabled={busy}
            className={button + 'text-gray-700 ring-gray-200 hover:bg-white'}
          >
            Turn on
          </button>
          <button
            type="button"
            onClick={() => run('deactivate')}
            disabled={busy}
            className={button + 'text-gray-700 ring-gray-200 hover:bg-white'}
          >
            Turn off
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className={button + 'inline-flex items-center gap-1.5 text-red-600 ring-red-200 hover:bg-red-50'}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        </div>
      )}
    </div>
  )
}
