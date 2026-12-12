'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { getImageUrl } from '@/lib/imageUtils'

/**
 * Requests per second from Yuichi Okada's v0.2.0 to v0.3.0 comparison (Apple M4 Max, MySQL 8.4,
 * oha): dev.to/yichokd/laravel-rust-go-030-benchmarked-direct-db-drivers-67x-faster-go-validation-and-real-upgrade-lb3
 * Each pair is [v0.2.0, v0.3.0].
 *
 * The race: every runner must serve the same number of requests, so the one with the higher
 * throughput finishes first. Real finish time is REQUESTS / rps. On screen the race is slowed so the
 * slowest runner takes SLOWEST_ON_SCREEN_SECONDS at 1x.
 */
type Route = {
  id: string
  label: string
  detail: string
  go: [number, number]
  rust: [number, number]
}

const ROUTES: Route[] = [
  {
    id: 'validation',
    label: 'JSON validation',
    detail: 'Nested JSON validation',
    go: [2673, 17965],
    rust: [126945, 129706],
  },
  {
    id: 'hydration',
    label: 'ORM, 1,000 rows',
    detail: '1,000-row ORM hydration',
    go: [2019, 2939],
    rust: [3847, 4133],
  },
  { id: 'eager-500', label: 'Eager load 500', detail: 'Eager load, 500 posts', go: [2063, 2619], rust: [2926, 3181] },
  { id: 'eager-2000', label: 'Eager load 2,000', detail: 'Eager load, 2,000 posts', go: [571, 688], rust: [709, 780] },
  {
    id: 'cursor',
    label: 'Pagination',
    detail: 'Cursor pagination, 100k rows',
    go: [30395, 31947],
    rust: [69043, 72684],
  },
  { id: 'ping', label: 'Ping', detail: 'Ping, no database', go: [109932, 115227], rust: [148114, 147822] },
]

const OVERVIEW = 'overview'
const REQUESTS = 10_000
/** Seconds for the slowest ball in the overview to cross once at 1x. */
const OVERVIEW_CROSS_SECONDS = 6
const SLOWEST_ON_SCREEN_SECONDS = 8
const SPEEDS = [0.25, 0.5, 1, 2, 4] as const
const BADGE_PX = 36

const GO_COLOR = '#00ADD8'
const RUST_COLOR = '#E8590C'
const LOGOS = {
  go: getImageUrl('/images/tech/go.svg'),
  rust: getImageUrl('/images/tech/rust.svg'),
}

type Runner = {
  id: string
  lang: 'Go' | 'Rust'
  version: 0 | 1
  rps: number
}

const logoStyle = (size: number) => ({
  width: size,
  height: size,
  margin: 0,
  border: 0,
  borderRadius: 0,
  boxShadow: 'none',
})

const number = (value: number) => value.toLocaleString('en-US')

function realTime(rps: number): string {
  const seconds = REQUESTS / rps

  if (seconds < 1) {
    return `${Math.round(seconds * 1000)} ms`
  }

  return seconds >= 10 ? `${seconds.toFixed(1)} s` : `${seconds.toFixed(2)} s`
}

const ordinal = (place: number) => ['1st', '2nd', '3rd', '4th'][place - 1]

function faster(ratio: number): string {
  return ratio >= 2 ? `${ratio.toFixed(1)}x faster` : `${Math.round((ratio - 1) * 100)}% faster`
}

/** Triangle wave over [0, 2): 0 to 1 and back, so the ball bounces off each end. */
const pingPong = (phase: number) => (phase % 2 <= 1 ? phase % 2 : 2 - (phase % 2))

const geometricMean = (values: number[]) =>
  Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length)

/** One overall score per runner: the geometric mean of its requests per second over all six routes. */
function overviewRunners(): Runner[] {
  return [
    { id: 'go-0', lang: 'Go', version: 0, rps: geometricMean(ROUTES.map((route) => route.go[0])) },
    { id: 'rust-0', lang: 'Rust', version: 0, rps: geometricMean(ROUTES.map((route) => route.rust[0])) },
    { id: 'go-1', lang: 'Go', version: 1, rps: geometricMean(ROUTES.map((route) => route.go[1])) },
    { id: 'rust-1', lang: 'Rust', version: 1, rps: geometricMean(ROUTES.map((route) => route.rust[1])) },
  ]
}

function runnersFor(route: Route): Runner[] {
  return [
    { id: 'go-0', lang: 'Go', version: 0, rps: route.go[0] },
    { id: 'rust-0', lang: 'Rust', version: 0, rps: route.rust[0] },
    { id: 'go-1', lang: 'Go', version: 1, rps: route.go[1] },
    { id: 'rust-1', lang: 'Rust', version: 1, rps: route.rust[1] },
  ]
}

export default function LaravelGoRaceActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const startedOnce = useRef(false)
  const clock = useRef(0)
  const speedRef = useRef(1)
  const overviewRef = useRef(true)

  const [routeId, setRouteId] = useState(OVERVIEW)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)

  speedRef.current = speed
  overviewRef.current = routeId === OVERVIEW

  const route = ROUTES.find((item) => item.id === routeId) ?? ROUTES[0]
  const isOverview = routeId === OVERVIEW
  const overview = overviewRunners()
  const runners = isOverview ? overview : runnersFor(route)
  const slowestRps = Math.min(...runners.map((runner) => runner.rps))
  // On-screen seconds that one real second is stretched to, chosen so the slowest runner takes 8 s at 1x.
  const stretch = SLOWEST_ON_SCREEN_SECONDS / (REQUESTS / slowestRps)
  const onScreenSeconds = (runner: Runner) => (REQUESTS / runner.rps) * stretch
  const finished = !isOverview && time >= SLOWEST_ON_SCREEN_SECONDS

  const restart = (autoplay: boolean) => {
    clock.current = 0
    setTime(0)
    setPlaying(autoplay)
  }

  const showFinish = () => {
    clock.current = SLOWEST_ON_SCREEN_SECONDS
    setTime(SLOWEST_ON_SCREEN_SECONDS)
    setPlaying(false)
  }

  useEffect(() => {
    const node = rootRef.current

    if (!node || reducedMotion !== false) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !startedOnce.current) {
          startedOnce.current = true
          clock.current = 0
          setTime(0)
          setPlaying(true)
        }
      },
      { threshold: 0.4 },
    )
    observer.observe(node)

    return () => observer.disconnect()
  }, [reducedMotion])

  useEffect(() => {
    if (!playing) {
      return
    }

    let frame = 0
    let last = performance.now()

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const overviewNow = overviewRef.current
      clock.current = overviewNow
        ? clock.current + dt * speedRef.current
        : Math.min(clock.current + dt * speedRef.current, SLOWEST_ON_SCREEN_SECONDS)
      setTime(clock.current)

      if (!overviewNow && clock.current >= SLOWEST_ON_SCREEN_SECONDS) {
        setPlaying(false)
        return
      }

      frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  }, [playing])

  const pickRoute = (id: string) => {
    setRouteId(id)
    overviewRef.current = id === OVERVIEW

    if (reducedMotion) {
      if (id === OVERVIEW) {
        restart(false)
      } else {
        showFinish()
      }

      return
    }

    restart(true)
  }

  const places = [...runners].sort((a, b) => b.rps - a.rps).map((runner, index) => [runner.id, index + 1] as const)
  const place = (runner: Runner) => places.find(([id]) => id === runner.id)?.[1] ?? 4
  const goGain = route.go[1] / route.go[0]
  const gapBefore = route.rust[0] / route.go[0]
  const gapAfter = route.rust[1] / route.go[1]

  const slowestOverall = Math.min(...overview.map((runner) => runner.rps))
  const overall = (id: string) => (overview.find((runner) => runner.id === id)?.rps ?? slowestOverall) / slowestOverall
  const overallGoGain = overall('go-1') / overall('go-0')
  const overallGapBefore = overall('rust-0') / overall('go-0')
  const overallGapAfter = overall('rust-1') / overall('go-1')

  const tabs = [{ id: OVERVIEW, label: 'Overview' }, ...ROUTES.map((item) => ({ id: item.id, label: item.label }))]

  const heats = [
    { version: 0 as const, title: 'v0.2.0', note: 'Dec 4, before' },
    { version: 1 as const, title: 'v0.3.0', note: 'Dec 8, after' },
  ]

  return (
    <div
      ref={rootRef}
      data-race-figure=""
      className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5"
    >
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">
          Laravel Go vs Laravel Rust: a race, before and after 0.3.0
        </p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          {isOverview
            ? 'Four balls bounce from side to side. The faster the framework, the faster its ball moves. The top pair is v0.2.0, the bottom pair is v0.3.0. Pick a tab to race one route, or speed the balls up and slow them down.'
            : `Four runners, one finish line. Each has to serve the same ${number(REQUESTS)} requests, so the faster framework finishes first. The top pair is v0.2.0, the bottom pair is v0.3.0. Speed the race up or slow it down.`}
        </p>
      </div>

      <div role="group" aria-label="Route" className="flex flex-wrap gap-1.5">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            data-race-route={item.id}
            aria-pressed={item.id === routeId}
            onClick={() => pickRoute(item.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              item.id === routeId
                ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {heats.map((heat) => (
          <div
            key={heat.version}
            className={`rounded-2xl p-3 ${
              heat.version === 0 ? 'bg-slate-50 dark:bg-slate-950' : 'bg-cyan-50/70 dark:bg-cyan-400/5'
            }`}
          >
            <p className="!my-0 mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 dark:text-slate-300">
              {heat.title} <span className="font-normal normal-case tracking-normal opacity-80">{heat.note}</span>
            </p>
            <div className="space-y-2">
              {runners
                .filter((runner) => runner.version === heat.version)
                .map((runner) => {
                  const relative = runner.rps / slowestOverall
                  const phase = (time * relative) / OVERVIEW_CROSS_SECONDS
                  const progress = isOverview ? pingPong(phase) : Math.min(time / onScreenSeconds(runner), 1)
                  const done = !isOverview && progress >= 1
                  const spin = isOverview ? (phase % 2 <= 1 ? 1 : -1) * phase * 540 : 0
                  const color = runner.lang === 'Go' ? GO_COLOR : RUST_COLOR
                  const offset = `calc(${progress} * (100% - ${BADGE_PX}px))`

                  return (
                    <div
                      key={runner.id}
                      data-race-lane={runner.id}
                      className="grid grid-cols-[2.75rem_minmax(0,1fr)_6rem] items-center gap-x-2 sm:grid-cols-[4rem_minmax(0,1fr)_6.5rem] sm:gap-x-3"
                    >
                      <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">{runner.lang}</p>
                      <div className="relative h-9 overflow-hidden rounded-full bg-white shadow-inner dark:bg-slate-800">
                        {isOverview ? (
                          <div
                            className="pointer-events-none absolute inset-x-5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-200/80 dark:bg-slate-700/80"
                            aria-hidden="true"
                          />
                        ) : (
                          <>
                            <div
                              className="absolute inset-y-0 left-0 rounded-full opacity-25"
                              style={{ width: `calc(${offset} + ${BADGE_PX}px)`, backgroundColor: color }}
                              aria-hidden="true"
                            />
                            <div
                              className="absolute inset-y-0 right-0 w-1.5 bg-[repeating-linear-gradient(0deg,#0f172a_0_4px,#fff_4px_8px)] dark:bg-[repeating-linear-gradient(0deg,#f8fafc_0_4px,#0f172a_4px_8px)]"
                              aria-hidden="true"
                            />
                          </>
                        )}
                        <span
                          className="absolute top-0 flex items-center justify-center rounded-full bg-white"
                          style={{
                            left: offset,
                            width: BADGE_PX,
                            height: BADGE_PX,
                            boxShadow: `0 0 0 3px ${color}`,
                            transform: isOverview ? `rotate(${spin}deg)` : undefined,
                          }}
                          aria-hidden="true"
                        >
                          <img
                            src={runner.lang === 'Go' ? LOGOS.go : LOGOS.rust}
                            alt=""
                            style={logoStyle(22)}
                            decoding="async"
                            draggable={false}
                          />
                        </span>
                      </div>
                      <p
                        className="!my-0 whitespace-nowrap text-right text-xs tabular-nums text-slate-600 dark:text-slate-300"
                        data-race-time={runner.id}
                      >
                        {isOverview ? (
                          <>
                            <span className="font-semibold text-slate-950 dark:text-white">
                              {relative >= 10 ? Math.round(relative) : relative.toFixed(1)}x
                            </span>{' '}
                            <span className="opacity-60">overall</span>
                          </>
                        ) : done ? (
                          <>
                            <span className="mr-1 inline-block rounded-full bg-slate-950 px-1.5 py-0.5 text-[0.65rem] font-bold text-white dark:bg-white dark:text-slate-950">
                              {ordinal(place(runner))}
                            </span>
                            <span className="font-semibold text-slate-950 dark:text-white">{realTime(runner.rps)}</span>
                          </>
                        ) : (
                          <span className="opacity-60">{number(runner.rps)} req/s</span>
                        )}
                      </p>
                    </div>
                  )
                })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-race-play=""
          onClick={() => {
            if (finished) {
              restart(true)
              return
            }

            setPlaying((current) => !current)
          }}
          className="rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-950"
        >
          {finished ? 'Race again' : playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          data-race-restart=""
          onClick={() => restart(true)}
          className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
        >
          Restart
        </button>
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Race speed">
          <span className="mr-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Speed</span>
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              data-race-speed={value}
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
              className={`rounded-full px-2.5 py-1.5 text-xs font-semibold tabular-nums ${
                speed === value
                  ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                  : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              {value}x
            </button>
          ))}
        </div>
      </div>

      <div
        className="mt-4 min-h-[6.5rem] rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 dark:bg-slate-950 dark:text-slate-100"
        data-race-verdict=""
        aria-live="polite"
      >
        {isOverview ? (
          <>
            <p className="!my-0">
              <span className="font-semibold">Overall, across all six routes:</span> Go got{' '}
              <span className="font-semibold tabular-nums">{overallGoGain.toFixed(1)}x</span> faster between v0.2.0 and
              v0.3.0.
            </p>
            <p className="!my-0 mt-1">
              Rust was <span className="font-semibold tabular-nums">{overallGapBefore.toFixed(1)}x</span> faster than Go
              before, and is <span className="font-semibold tabular-nums">{overallGapAfter.toFixed(1)}x</span> faster
              now. Pick a tab to race one route.
            </p>
          </>
        ) : finished ? (
          <>
            <p className="!my-0">
              <span className="font-semibold">{route.detail}.</span> Go {faster(goGain)} after the upgrade:{' '}
              {number(REQUESTS)} requests took {realTime(route.go[0])} on v0.2.0 and {realTime(route.go[1])} on v0.3.0.
            </p>
            <p className="!my-0 mt-1">
              Rust was <span className="font-semibold tabular-nums">{gapBefore.toFixed(1)}x</span> faster than Go
              before, and is <span className="font-semibold tabular-nums">{gapAfter.toFixed(1)}x</span> faster now.
            </p>
          </>
        ) : (
          <p className="!my-0 text-slate-600 dark:text-slate-300">
            Racing: {route.detail.toLowerCase()}. The race is slowed down so you can watch it. The real finish times
            show up as each runner crosses the line.
          </p>
        )}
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
        (Apple M4 Max, MySQL 8.4, <code>oha</code>). Race times are {number(REQUESTS)} divided by each route's requests
        per second. The overview score is the geometric mean over the six routes, my own summary of Okada's numbers. One
        article, one machine. Rust moved too: v0.3.0 swapped <code>sqlx</code> for direct database drivers.
      </p>
    </div>
  )
}
