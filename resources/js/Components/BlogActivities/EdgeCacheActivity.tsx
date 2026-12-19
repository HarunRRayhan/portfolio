'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Fragment, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'

type ScenarioId = 'public' | 'cookie' | 'private' | 'override'
type Status = 'HIT' | 'MISS' | 'EXPIRED' | 'DYNAMIC' | 'BYPASS'

type Scenario = {
  id: ScenarioId
  label: string
  origin: string[]
  rule: string
  blurb: string
}

type Row = { n: number; status: Status; fromEdge: boolean; seconds: number; note: string; warn: boolean }

type State = {
  scenario: ScenarioId
  signedIn: boolean
  clock: number
  storedAt: number | null
  rows: Row[]
  seq: number
}

type Action =
  | { type: 'send' }
  | { type: 'wait'; minutes: number }
  | { type: 'purge' }
  | { type: 'scenario'; id: ScenarioId }
  | { type: 'signed'; on: boolean }
  | { type: 'reset' }

// Minutes a stored copy stays fresh (s-maxage=3600).
const TTL = 60
// What I measured on my own site: first byte from the edge vs from the origin.
const EDGE_SECONDS = 0.04
const ORIGIN_SECONDS = 0.8

const CACHE_HEADER = 'Cache-Control: public, max-age=0, s-maxage=3600'
const COOKIE_HEADER = 'Set-Cookie: session=…; path=/; HttpOnly'

const SCENARIOS: Scenario[] = [
  {
    id: 'public',
    label: 'Public page, no cookie',
    origin: [CACHE_HEADER],
    rule: 'Eligible for cache. Edge TTL: use the origin header.',
    blurb:
      'The setup this post builds. The first request goes to the origin, then the edge answers until the copy is stale.',
  },
  {
    id: 'cookie',
    label: 'Page that sets a cookie',
    origin: [CACHE_HEADER, COOKIE_HEADER],
    rule: 'Eligible for cache. Edge TTL: use the origin header.',
    blurb:
      'The trap. The rule says eligible and the origin says public, but a response with Set-Cookie is never stored.',
  },
  {
    id: 'private',
    label: 'Origin says private',
    origin: ['Cache-Control: no-cache, private'],
    rule: 'Eligible for cache. Edge TTL: use the origin header.',
    blurb: 'Cloudflare obeys the origin and does not store the page, however eligible the rule makes it.',
  },
  {
    id: 'override',
    label: 'Edge TTL override',
    origin: [CACHE_HEADER, COOKIE_HEADER],
    rule: 'Eligible for cache. Edge TTL: ignore the origin header, cache for 1 hour.',
    blurb:
      'Do not do this to HTML. Cloudflare removes Set-Cookie and stores the page, so it can be served to everyone.',
  },
]

const INITIAL: State = { scenario: 'public', signedIn: false, clock: 0, storedAt: null, rows: [], seq: 0 }

function respond(state: State): Omit<Row, 'n'> & { store: boolean } {
  const edge = (status: Status, note: string, warn = false) => ({
    status,
    fromEdge: true,
    seconds: EDGE_SECONDS,
    note,
    warn,
    store: false,
  })
  const origin = (status: Status, note: string, store = false, warn = false) => ({
    status,
    fromEdge: false,
    seconds: ORIGIN_SECONDS,
    note,
    warn,
    store,
  })

  if (state.signedIn) {
    return origin(
      'DYNAMIC',
      'The rule skips requests that carry the session cookie, so this visitor always gets a page made just for them.',
    )
  }

  if (state.scenario === 'cookie') {
    return origin(
      'MISS',
      'The response has Set-Cookie, so Cloudflare passes it through and stores nothing. Every request is a MISS.',
      false,
      true,
    )
  }

  if (state.scenario === 'private') {
    return origin(
      'BYPASS',
      'The origin said private, so Cloudflare did not try to store it. Every request reaches the origin.',
    )
  }

  const age = state.storedAt === null ? null : state.clock - state.storedAt
  const override = state.scenario === 'override'

  if (age !== null && age < TTL) {
    return edge(
      'HIT',
      override
        ? 'Served from the edge. This copy was made from one visitor’s response and now goes to everyone.'
        : 'Served from the edge. The origin never saw this request.',
      override,
    )
  }

  if (age !== null) {
    return origin(
      'EXPIRED',
      'The copy was older than an hour, so Cloudflare went back to the origin and stored a fresh one.',
      true,
    )
  }

  return origin(
    'MISS',
    override
      ? 'Cloudflare removed Set-Cookie and stored the page for an hour. Anyone can get it now.'
      : 'Nothing stored yet, so Cloudflare asked the origin and kept a copy for an hour.',
    true,
    override,
  )
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'send': {
      const { store, ...row } = respond(state)
      const seq = state.seq + 1

      return {
        ...state,
        seq,
        storedAt: store ? state.clock : state.storedAt,
        rows: [...state.rows, { n: seq, ...row }].slice(-200),
      }
    }
    case 'wait':
      return { ...state, clock: state.clock + action.minutes }
    case 'purge':
      return { ...state, storedAt: null }
    case 'scenario':
      return { ...INITIAL, scenario: action.id }
    case 'signed':
      return { ...state, signedIn: action.on }
    case 'reset':
      return { ...INITIAL, scenario: state.scenario }
  }
}

type Step = Action

const PUBLIC_SCRIPT: Step[] = [
  { type: 'send' },
  { type: 'send' },
  { type: 'send' },
  { type: 'wait', minutes: 30 },
  { type: 'send' },
  { type: 'wait', minutes: 40 },
  { type: 'send' },
  { type: 'purge' },
  { type: 'send' },
  { type: 'signed', on: true },
  { type: 'send' },
  { type: 'signed', on: false },
]
const SHORT_SCRIPT: Step[] = [{ type: 'send' }, { type: 'send' }, { type: 'send' }]
const ORDER: ScenarioId[] = ['public', 'cookie', 'private', 'override']

const STATUS_STYLE: Record<Status, string> = {
  HIT: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200',
  MISS: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200',
  EXPIRED: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
  DYNAMIC: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
  BYPASS: 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200',
}
const STATUS_COLOR: Record<Status, string> = {
  HIT: '#059669',
  MISS: '#0284c7',
  EXPIRED: '#d97706',
  DYNAMIC: '#64748b',
  BYPASS: '#e11d48',
}

function Pill({
  pressed,
  onClick,
  children,
  ...data
}: {
  pressed: boolean
  onClick: () => void
  children: ReactNode
  [key: `data-${string}`]: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      {...data}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
        pressed
          ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950'
          : 'border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
      }`}
    >
      {children}
    </button>
  )
}

function ControlButton({
  onClick,
  children,
  primary = false,
  ...data
}: {
  onClick: () => void
  children: ReactNode
  primary?: boolean
  [key: `data-${string}`]: string | boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...data}
      className={`rounded-full px-3.5 py-2 text-xs font-semibold ${
        primary
          ? 'bg-sky-600 text-white hover:bg-sky-700'
          : 'border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
      }`}
    >
      {children}
    </button>
  )
}

function Node({ title, children, tone }: { title: string; children: ReactNode; tone: string }) {
  return (
    <div className={`rounded-xl border px-2.5 py-2 text-center ${tone}`}>
      <p className="!my-0 text-xs font-semibold text-slate-950 dark:text-white">{title}</p>
      <div className="mt-1 text-[0.7rem] leading-4 text-slate-600 dark:text-slate-300">{children}</div>
    </div>
  )
}

const seconds = (value: number) => `${value} s`

// Keep each header token whole so a line wraps at a space, never inside s-maxage.
const tokens = (line: string) =>
  line.split(' ').map((token, i) => (
    <Fragment key={i}>
      {i > 0 ? ' ' : null}
      <span className="whitespace-nowrap">{token}</span>
    </Fragment>
  ))

export default function EdgeCacheActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const onScreen = useRef(false)
  const touched = useRef(false)
  const [state, dispatch] = useReducer(reducer, INITIAL)
  const [auto, setAuto] = useState(false)
  const [scriptIndex, setScriptIndex] = useState(0)

  const scenario = SCENARIOS.find((s) => s.id === state.scenario) ?? SCENARIOS[0]
  const script = state.scenario === 'public' ? PUBLIC_SCRIPT : SHORT_SCRIPT
  const last = state.rows[state.rows.length - 1]
  const age = state.storedAt === null ? null : state.clock - state.storedAt
  const fresh = age !== null && age < TTL
  const total = state.rows.length
  const hits = state.rows.filter((r) => r.fromEdge).length
  const origin = total - hits

  useEffect(() => {
    const node = rootRef.current

    if (!node || reducedMotion !== false) {
      setAuto(false)
      return
    }

    const sync = () => setAuto(onScreen.current && !document.hidden && !touched.current)
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen.current = entry.isIntersecting
        sync()
      },
      { threshold: 0.35 },
    )

    observer.observe(node)
    document.addEventListener('visibilitychange', sync)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [reducedMotion])

  useEffect(() => {
    if (!auto || touched.current) {
      return
    }

    const timer = window.setTimeout(() => {
      if (scriptIndex >= script.length) {
        const next = ORDER[(ORDER.indexOf(state.scenario) + 1) % ORDER.length]
        dispatch({ type: 'scenario', id: next })
        setScriptIndex(0)

        return
      }

      dispatch(script[scriptIndex])
      setScriptIndex(scriptIndex + 1)
    }, 1100)

    return () => window.clearTimeout(timer)
  }, [auto, script, scriptIndex, state.scenario])

  // Any click by the reader ends the demo loop for good.
  const act = (action: Action) => {
    touched.current = true
    setAuto(false)
    dispatch(action)
  }

  const packetKeyframes = last && !last.fromEdge ? ['16.7%', '50%', '83.3%', '50%', '16.7%'] : ['16.7%', '50%', '16.7%']

  return (
    <div
      ref={rootRef}
      data-edge-cache=""
      className="not-prose my-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm md:p-5"
    >
      <div className="mb-3">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">
          Send requests to a page behind Cloudflare
        </p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          Pick what the origin sends, then send requests and move the clock. Each one gets the{' '}
          <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[0.85em]">
            cf-cache-status
          </code>{' '}
          Cloudflare would report.
        </p>
      </div>

      <div className="flex flex-wrap gap-1" role="group" aria-label="What the origin sends">
        {SCENARIOS.map((s) => (
          <Pill
            key={s.id}
            pressed={state.scenario === s.id}
            onClick={() => act({ type: 'scenario', id: s.id })}
            data-activity-scenario={s.id}
          >
            {s.label}
          </Pill>
        ))}
      </div>
      <p className="!my-0 mt-2 text-sm leading-6 text-slate-700 dark:text-slate-200">{scenario.blurb}</p>

      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <div className="rounded-xl bg-slate-950 px-3 py-2.5 font-mono text-[0.7rem] leading-5 text-slate-200 md:text-xs">
          <p className="!my-0 text-[0.65rem] uppercase tracking-[0.14em] text-slate-400">Origin sends</p>
          {scenario.origin.map((line) => (
            <p key={line} className={`!my-0 break-words ${line.startsWith('Set-Cookie') ? 'text-amber-300' : ''}`}>
              {tokens(line)}
            </p>
          ))}
        </div>
        <div className="rounded-xl bg-slate-950 px-3 py-2.5 font-mono text-[0.7rem] leading-5 text-slate-200 md:text-xs">
          <p className="!my-0 text-[0.65rem] uppercase tracking-[0.14em] text-slate-400">Cache Rule</p>
          <p className={`!my-0 break-words ${state.scenario === 'override' ? 'text-rose-300' : ''}`}>
            {tokens(scenario.rule)}
          </p>
          <p className="!my-0 break-words text-slate-400">Skips: signed-in cookies.</p>
        </div>
      </div>

      <div className="mt-4" aria-hidden="true">
        <div className="relative h-6">
          <div className="absolute left-[16.7%] right-[16.7%] top-1/2 -translate-y-1/2 border-t-2 border-dashed border-slate-300 dark:border-slate-700" />
          {['16.7%', '50%', '83.3%'].map((left) => (
            <span
              key={left}
              className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-300 dark:bg-slate-600"
              style={{ left }}
            />
          ))}
          {last && reducedMotion === false ? (
            <motion.span
              key={last.n}
              className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-slate-900"
              style={{ backgroundColor: STATUS_COLOR[last.status] }}
              initial={{ left: packetKeyframes[0], opacity: 1 }}
              animate={{
                left: packetKeyframes,
                opacity: packetKeyframes.map((_, i) => (i === packetKeyframes.length - 1 ? 0 : 1)),
              }}
              transition={{ duration: last.fromEdge ? 0.45 : 1.1, ease: 'easeInOut' }}
            />
          ) : null}
        </div>
        <div className="relative grid grid-cols-3 gap-3">
          <Node title="Visitor" tone="border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            {state.signedIn ? 'signed in, sends the cookie' : 'anonymous, no cookie'}
          </Node>
          <Node
            title="Cloudflare edge"
            tone={
              fresh
                ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60'
            }
          >
            {age === null ? 'nothing stored' : fresh ? `copy is ${age} min old` : `copy is stale (${age} min)`}
            <div className="mx-auto mt-1 h-1.5 w-full max-w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full ${fresh ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${age === null ? 0 : Math.min(100, (age / TTL) * 100)}%` }}
              />
            </div>
          </Node>
          <Node title="Your origin" tone="border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            {origin} {origin === 1 ? 'request' : 'requests'} reached it
          </Node>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ControlButton primary onClick={() => act({ type: 'send' })} data-activity-control="send">
          Send request
        </ControlButton>
        <ControlButton onClick={() => act({ type: 'wait', minutes: 30 })} data-activity-control="wait">
          Skip ahead 30 min
        </ControlButton>
        <ControlButton onClick={() => act({ type: 'purge' })} data-activity-control="purge">
          Purge this URL
        </ControlButton>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <input
            type="checkbox"
            data-activity-control="signed-in"
            checked={state.signedIn}
            onChange={(event) => act({ type: 'signed', on: event.target.checked })}
            className="h-4 w-4 accent-sky-600"
          />
          Visitor is signed in
        </label>
        <span className="ml-auto flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Clock +{state.clock} min</span>
          <ControlButton onClick={() => act({ type: 'reset' })} data-activity-control="reset">
            Reset
          </ControlButton>
        </span>
      </div>

      <div
        className="mt-3 min-h-[3.25rem] rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2"
        aria-live="polite"
      >
        {last ? (
          <p className="!my-0 text-sm leading-6 text-slate-800 dark:text-slate-100">
            <span className={`mr-2 rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${STATUS_STYLE[last.status]}`}>
              {last.status}
            </span>
            {last.note}
            {last.warn ? (
              <span className="font-semibold text-rose-600 dark:text-rose-300"> Check this setup.</span>
            ) : null}
          </p>
        ) : (
          <p className="!my-0 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Press Send request. The first answer is always a MISS or a BYPASS, because nothing is stored yet.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Request log">
        {state.rows.slice(-12).map((row) => (
          <span
            key={row.n}
            className={`rounded px-1.5 py-1 font-mono text-[0.65rem] font-semibold ${STATUS_STYLE[row.status]}`}
            title={`Request ${row.n}: ${row.status}, ${seconds(row.seconds)}`}
          >
            #{row.n} {row.status} {seconds(row.seconds)}
          </span>
        ))}
      </div>

      <p className="!my-0 mt-3 text-xs text-slate-500 dark:text-slate-400" data-edge-cache-tally="">
        {total === 0
          ? 'Times are what I measured on my own site: about 0.04 s from the edge, about 0.8 s from the origin.'
          : `${total} ${total === 1 ? 'request' : 'requests'}: ${hits} from the edge, ${origin} from the origin. Times are what I measured on my own site: about 0.04 s from the edge, about 0.8 s from the origin.`}
      </p>
    </div>
  )
}
