'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { getImageUrl } from '@/lib/imageUtils'

/**
 * Requests per second from Yuichi Okada's v0.2.0 to v0.3.0 comparison (Apple M4 Max, MySQL 8.4,
 * oha): dev.to/yichokd/laravel-rust-go-030-benchmarked-direct-db-drivers-67x-faster-go-validation-and-real-upgrade-lb3
 * Each pair is [v0.2.0, v0.3.0].
 */
type Row = {
  id: string
  label: string
  go: [number, number]
  rust: [number, number]
}

const ROWS: Row[] = [
  { id: 'validation', label: 'Nested JSON validation', go: [2673, 17965], rust: [126945, 129706] },
  { id: 'hydration', label: '1,000-row ORM hydration', go: [2019, 2939], rust: [3847, 4133] },
  { id: 'eager-500', label: 'Eager load, 500 posts', go: [2063, 2619], rust: [2926, 3181] },
  { id: 'eager-2000', label: 'Eager load, 2,000 posts', go: [571, 688], rust: [709, 780] },
  { id: 'cursor', label: 'Cursor pagination, 100k rows', go: [30395, 31947], rust: [69043, 72684] },
  { id: 'ping', label: 'Ping, no database', go: [109932, 115227], rust: [148114, 147822] },
]

/** Peak memory under heavy ORM load, in MB (lower is better). Each pair is [v0.2.0, v0.3.0]. */
const MEMORY = { go: [239.0, 149.5], rust: [359.8, 422.3] } as const

const VERSIONS = [
  { id: 0, label: 'v0.2.0', note: 'Dec 4' },
  { id: 1, label: 'v0.3.0', note: 'Dec 8' },
] as const

const GO_COLOR = '#00ADD8'
const RUST_COLOR = '#E8590C'
const ORM_ROWS = ['hydration', 'eager-500', 'eager-2000']

const logoStyle = (size: number) => ({
  width: size,
  height: size,
  margin: 0,
  border: 0,
  borderRadius: 0,
  boxShadow: 'none',
})

const number = (value: number) => value.toLocaleString('en-US')

const share = (go: number, rust: number) => Math.round((go / rust) * 100)

function change(before: number, after: number): string {
  const ratio = after / before

  return ratio >= 2 ? `${ratio.toFixed(1)}x` : `${ratio >= 1 ? '+' : ''}${((ratio - 1) * 100).toFixed(1)}%`
}

export default function LaravelGoVersionsActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const startedOnce = useRef(false)
  const [version, setVersion] = useState<0 | 1>(0)
  const [spin, setSpin] = useState(0)

  useEffect(() => {
    const node = rootRef.current

    if (!node || reducedMotion !== false) {
      return
    }

    let timer = 0
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !startedOnce.current) {
          startedOnce.current = true
          timer = window.setTimeout(() => setVersion(1), 900)
        }
      },
      { threshold: 0.4 },
    )
    observer.observe(node)

    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [reducedMotion])

  useEffect(() => {
    if (spin === 0) {
      return
    }

    setVersion(0)
    const timer = window.setTimeout(() => setVersion(1), 650)

    return () => window.clearTimeout(timer)
  }, [spin])

  const transition = reducedMotion ? 'none' : 'width 800ms cubic-bezier(0.22, 1, 0.36, 1)'
  const validation = ROWS[0]
  const gap = validation.rust[version] / validation.go[version]
  const ormShares = ROWS.filter((row) => ORM_ROWS.includes(row.id)).map((row) =>
    share(row.go[version], row.rust[version]),
  )
  const memoryMax = Math.max(MEMORY.go[0], MEMORY.go[1], MEMORY.rust[0], MEMORY.rust[1])

  return (
    <div
      ref={rootRef}
      data-versions-figure=""
      className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5"
    >
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Laravel Go, before and after 0.3.0</p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          Same machine, same tests. Flip between the two versions and watch the bars move. Go is{' '}
          <span className="font-semibold" style={{ color: GO_COLOR }}>
            cyan
          </span>
          , Rust is{' '}
          <span className="font-semibold" style={{ color: RUST_COLOR }}>
            orange
          </span>
          , and longer is faster.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Laravel Go version"
          className="inline-flex rounded-full border border-slate-200 p-1 dark:border-slate-700"
        >
          {VERSIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-version-button={item.label}
              aria-pressed={version === item.id}
              onClick={() => setVersion(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                version === item.id
                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {item.label} <span className="font-normal opacity-70">{item.note}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          data-version-replay=""
          onClick={() => setSpin((current) => current + 1)}
          className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
        >
          Replay the upgrade
        </button>
        <div className="ml-auto flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span className="flex items-center gap-1.5">
            <img src={getImageUrl('/images/tech/go.svg')} alt="" style={logoStyle(16)} decoding="async" />
            Go
          </span>
          <span className="flex items-center gap-1.5">
            <img src={getImageUrl('/images/tech/rust.svg')} alt="" style={logoStyle(16)} decoding="async" />
            Rust
          </span>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {ROWS.map((row) => {
          const max = Math.max(...row.go, ...row.rust)
          const goNow = row.go[version]
          const rustNow = row.rust[version]
          const jump = change(row.go[0], row.go[1])
          const big = row.id === 'validation'

          return (
            <div key={row.id} data-version-row={row.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">{row.label}</p>
                <p className="!my-0 text-xs text-slate-600 dark:text-slate-300">
                  {version === 1 ? (
                    <span
                      className={`mr-2 inline-block rounded-full px-2 py-0.5 font-semibold ${
                        big
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200'
                          : 'bg-cyan-50 text-cyan-900 dark:bg-cyan-400/10 dark:text-cyan-200'
                      }`}
                    >
                      Go {jump}
                      {big ? ' (biggest jump)' : ''}
                    </span>
                  ) : null}
                  Go is{' '}
                  <span
                    className="font-semibold tabular-nums text-slate-950 dark:text-white"
                    data-version-share={row.id}
                  >
                    {share(goNow, rustNow)}%
                  </span>{' '}
                  of Rust
                </p>
              </div>
              {(
                [
                  ['Go', goNow, GO_COLOR],
                  ['Rust', rustNow, RUST_COLOR],
                ] as const
              ).map(([name, value, color]) => (
                <div key={name} className="mt-1.5 flex items-center gap-2">
                  <div className="h-5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max((value / max) * 100, 1.5)}%`, backgroundColor: color, transition }}
                    />
                  </div>
                  <p className="!my-0 w-24 text-right text-xs font-semibold tabular-nums text-slate-950 dark:text-white">
                    {number(value)} <span className="font-normal text-slate-500 dark:text-slate-400">req/s</span>
                  </p>
                </div>
              ))}
            </div>
          )
        })}

        <div data-version-row="memory">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Peak memory, heavy ORM load</p>
            <p className="!my-0 text-xs text-slate-600 dark:text-slate-300">shorter is better</p>
          </div>
          {(
            [
              ['Go', MEMORY.go[version], GO_COLOR],
              ['Rust', MEMORY.rust[version], RUST_COLOR],
            ] as const
          ).map(([name, value, color]) => (
            <div key={name} className="mt-1.5 flex items-center gap-2">
              <div className="h-5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(value / memoryMax) * 100}%`, backgroundColor: color, transition }}
                />
              </div>
              <p className="!my-0 w-24 text-right text-xs font-semibold tabular-nums text-slate-950 dark:text-white">
                {value.toFixed(1)} <span className="font-normal text-slate-500 dark:text-slate-400">MB</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      <div
        className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 dark:bg-slate-950 dark:text-slate-100"
        data-version-summary=""
        aria-live="polite"
      >
        {version === 0 ? 'At v0.2.0' : 'At v0.3.0'}, Rust is{' '}
        <span className="font-semibold tabular-nums">{gap.toFixed(1)}x</span> ahead on validation, and Go is{' '}
        <span className="font-semibold tabular-nums">
          {Math.min(...ormShares)}% to {Math.max(...ormShares)}%
        </span>{' '}
        of Rust on the three ORM rows.
      </div>

      <p className="!my-0 mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
        Source:{' '}
        <a
          href="https://dev.to/yichokd/laravel-rust-go-030-benchmarked-direct-db-drivers-67x-faster-go-validation-and-real-upgrade-lb3"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          Yuichi Okada's v0.2.0 to v0.3.0 benchmark
        </a>{' '}
        (Apple M4 Max, MySQL 8.4, <code>oha</code>). One article, one machine. Rust moved too: v0.3.0 swapped{' '}
        <code>sqlx</code> for direct database drivers.
      </p>
    </div>
  )
}
