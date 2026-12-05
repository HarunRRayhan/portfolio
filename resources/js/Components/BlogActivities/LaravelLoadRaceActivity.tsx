'use client'

import { useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Replays the shape of Laravel's ramp test (1 to 2,000 RPS over 20 minutes) against each framework's
 * best clean RPS from laravel.com/blog/laravel-rust-benchmark. A teaching model: anything above a
 * framework's measured peak is drawn as failed requests. It is not a re-run of the benchmark.
 */
type Lane = {
  id: string
  name: string
  capacity: number
  color: string
  laravel: boolean
}

const LANES: Lane[] = [
  { id: 'laravel-rust', name: 'Laravel Rust', capacity: 1774, color: '#E8590C', laravel: true },
  { id: 'laravel-go', name: 'Laravel Go', capacity: 1294, color: '#00ADD8', laravel: true },
  { id: 'laravel-php', name: 'Laravel PHP', capacity: 97, color: '#777BB4', laravel: true },
  { id: 'rocket', name: 'Rocket (Rust)', capacity: 1623, color: '#94A3B8', laravel: false },
  { id: 'beego', name: 'Beego (Go)', capacity: 1596, color: '#94A3B8', laravel: false },
  { id: 'rails', name: 'Rails', capacity: 253, color: '#94A3B8', laravel: false },
  { id: 'django', name: 'Django', capacity: 183, color: '#94A3B8', laravel: false },
]

const TEST_SECONDS = 1200
const MAX_LOAD = 2000
/** Test seconds that pass per real second at 1x: the full 20-minute ramp plays in 40 seconds. */
const TEST_SECONDS_PER_REAL = 30
const SPEEDS = [0.5, 1, 2, 4, 8] as const
/** One dot stands for this many requests. */
const REQUESTS_PER_DOT = 40
/** Real seconds a dot takes to cross the track at 1x. */
const TRAVEL_SECONDS = 1.6
const FAIL_COLOR = '#E11D48'

type Dot = { x: number; y: number; failed: boolean; vy: number }

type LaneSim = {
  spawn: number
  failSpawn: number
  served: number
  failed: number
  dots: Dot[]
}

const loadAt = (testSeconds: number) => Math.max(1, Math.round((testSeconds / TEST_SECONDS) * MAX_LOAD))

const freshSims = (): Record<string, LaneSim> =>
  Object.fromEntries(LANES.map((lane) => [lane.id, { spawn: 0, failSpawn: 0, served: 0, failed: 0, dots: [] }]))

const compact = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 10_000 ? `${Math.round(value / 1000)}k` : Math.round(value).toLocaleString('en-US')

function clock(testSeconds: number): string {
  const minutes = Math.floor(testSeconds / 60)
  const seconds = Math.floor(testSeconds % 60)

  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export default function LaravelLoadRaceActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const canvases = useRef<Record<string, HTMLCanvasElement | null>>({})
  const sims = useRef<Record<string, LaneSim>>(freshSims())
  const testTime = useRef(0)
  const playingRef = useRef(false)
  const speedRef = useRef<number>(1)
  const showAllRef = useRef(false)
  const startedOnce = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [showAll, setShowAll] = useState(false)
  const [, setTick] = useState(0)

  playingRef.current = playing
  speedRef.current = speed
  showAllRef.current = showAll

  const restart = useCallback(() => {
    testTime.current = 0
    sims.current = freshSims()
    setTick((tick) => tick + 1)
  }, [])

  // Start once the figure scrolls into view, unless the reader prefers reduced motion.
  useEffect(() => {
    const node = rootRef.current

    if (!node || reducedMotion !== false) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !startedOnce.current) {
          startedOnce.current = true
          setPlaying(true)
        }
      },
      { threshold: 0.35 },
    )
    observer.observe(node)

    return () => observer.disconnect()
  }, [reducedMotion])

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let sinceRender = 0

    const step = (now: number) => {
      const realDt = Math.min((now - last) / 1000, 0.1)
      last = now
      const speedNow = speedRef.current
      const advancing = playingRef.current && testTime.current < TEST_SECONDS

      if (advancing) {
        const testDt = realDt * TEST_SECONDS_PER_REAL * speedNow
        testTime.current = Math.min(TEST_SECONDS, testTime.current + testDt)
        const load = loadAt(testTime.current)

        for (const lane of LANES) {
          const sim = sims.current[lane.id]
          const served = Math.min(load, lane.capacity)
          const failing = Math.max(0, load - lane.capacity)
          sim.served += served * testDt
          sim.failed += failing * testDt
          sim.spawn += (served / REQUESTS_PER_DOT) * realDt * speedNow
          sim.failSpawn += (failing / REQUESTS_PER_DOT) * realDt * speedNow * 0.35

          while (sim.spawn >= 1) {
            sim.spawn -= 1
            sim.dots.push({ x: 0, y: 0.2 + Math.random() * 0.6, failed: false, vy: 0 })
          }

          while (sim.failSpawn >= 1) {
            sim.failSpawn -= 1
            sim.dots.push({ x: 0, y: 0.2 + Math.random() * 0.6, failed: true, vy: 0 })
          }

          if (sim.dots.length > 400) {
            sim.dots.splice(0, sim.dots.length - 400)
          }
        }

        if (testTime.current >= TEST_SECONDS) {
          setPlaying(false)
        }
      }

      for (const lane of LANES) {
        const sim = sims.current[lane.id]
        const travel = (realDt * speedNow) / TRAVEL_SECONDS

        sim.dots = sim.dots.filter((dot) => {
          if (dot.failed) {
            dot.x += travel * 0.5
            dot.vy += realDt * speedNow * 3.2
            dot.y += dot.vy * realDt * speedNow

            return dot.x < 0.22 && dot.y < 1.3
          }

          if (playingRef.current) {
            dot.x += travel
          }

          return dot.x < 1
        })

        const canvas = canvases.current[lane.id]

        if (!canvas || (!lane.laravel && !showAllRef.current)) {
          continue
        }

        const ratio = window.devicePixelRatio || 1
        const width = canvas.clientWidth
        const height = canvas.clientHeight

        if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
          canvas.width = Math.round(width * ratio)
          canvas.height = Math.round(height * ratio)
        }

        const context = canvas.getContext('2d')

        if (!context) {
          continue
        }

        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        context.clearRect(0, 0, width, height)

        for (const dot of sim.dots) {
          context.beginPath()
          context.fillStyle = dot.failed ? FAIL_COLOR : lane.color
          context.globalAlpha = dot.failed ? 0.85 : lane.laravel ? 0.95 : 0.7
          context.arc(8 + dot.x * (width - 16), dot.y * height, 3.2, 0, Math.PI * 2)
          context.fill()
        }

        context.globalAlpha = 1
      }

      sinceRender += realDt

      if (sinceRender > 0.08) {
        sinceRender = 0
        setTick((tick) => (tick + 1) % 1_000_000)
      }

      frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  }, [])

  const load = loadAt(testTime.current)
  const finished = testTime.current >= TEST_SECONDS
  const lanes = LANES.filter((lane) => showAll || lane.laravel)

  return (
    <div ref={rootRef} className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Turn the traffic up</p>
          <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
            Laravel's ramp test, replayed: traffic climbs from 1 to 2,000 requests per second. Each lane keeps up until it hits the peak it reached in the benchmark. Past that, requests fail (red).
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <div className="flex items-baseline justify-between gap-3">
          <p className="!my-0 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Incoming traffic</p>
          <p className="!my-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">test clock {clock(testTime.current)} / 20:00</p>
        </div>
        <p className="!my-0 mt-1 text-2xl font-semibold tabular-nums text-slate-950 dark:text-white" data-race-load="">
          {load.toLocaleString('en-US')} <span className="text-sm font-medium text-slate-500 dark:text-slate-400">req/s</span>
        </p>
        <input
          type="range"
          aria-label="Incoming traffic"
          min={0}
          max={TEST_SECONDS}
          step={1}
          value={Math.round(testTime.current)}
          onChange={(event) => {
            testTime.current = Number(event.target.value)
            setPlaying(false)
            setTick((tick) => tick + 1)
          }}
          className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-slate-950 dark:bg-slate-700 dark:accent-white"
        />
      </div>

      <div className="space-y-3">
        {lanes.map((lane) => {
          const sim = sims.current[lane.id]
          const served = Math.min(load, lane.capacity)
          const failing = Math.max(0, load - lane.capacity)
          const saturated = failing > 0

          return (
            <div key={lane.id} className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[8.5rem_minmax(0,1fr)_8rem]">
              <div className="min-w-0">
                <p className={`!my-0 truncate text-sm ${lane.laravel ? 'font-semibold text-slate-950 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>{lane.name}</p>
                <p className="!my-0 text-[0.68rem] leading-4 tabular-nums text-slate-500 dark:text-slate-400">peak {lane.capacity.toLocaleString('en-US')} req/s</p>
              </div>
              <div className={`relative h-11 overflow-hidden rounded-full ${saturated ? 'bg-rose-50 dark:bg-rose-950/40' : 'bg-slate-100 dark:bg-slate-800'}`}>
                <div
                  className="absolute inset-y-0 left-0 rounded-full opacity-15 transition-[width] duration-200"
                  style={{ width: `${Math.min(100, (served / MAX_LOAD) * 100)}%`, backgroundColor: lane.color }}
                />
                <canvas
                  ref={(node) => {
                    canvases.current[lane.id] = node
                  }}
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true"
                />
              </div>
              <div className="col-start-2 flex items-baseline justify-between gap-2 sm:col-start-auto sm:block sm:text-right">
                <p className={`!my-0 text-xs font-semibold tabular-nums ${saturated ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {saturated ? `failing ${failing.toLocaleString('en-US')}/s` : 'keeping up'}
                </p>
                <p className="!my-0 text-[0.68rem] tabular-nums text-slate-500 dark:text-slate-400">
                  {compact(sim.served)} served{sim.failed >= 1 ? ` · ${compact(sim.failed)} failed` : ''}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <button
          type="button"
          aria-pressed={playing}
          data-race-play=""
          onClick={() => {
            if (finished) restart()
            setPlaying((current) => (finished ? true : !current))
          }}
          className="rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-950"
        >
          {playing ? 'Pause' : finished ? 'Replay' : 'Play'}
        </button>
        <button
          type="button"
          onClick={restart}
          className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
        >
          Restart
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Speed">
          <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">Speed</span>
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              data-race-speed={value}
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

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} className="rounded border-slate-300" />
          Add Rocket, Beego, Rails and Django
        </label>
        <p className="!my-0 text-[0.68rem] text-slate-500 dark:text-slate-400">One dot = {REQUESTS_PER_DOT} requests. At 1x the 20-minute test plays in 40 seconds.</p>
      </div>
      <p className="!my-0 mt-2 text-xs text-slate-500 dark:text-slate-400">
        A model built on each framework's best clean RPS from Laravel's benchmark (1 vCPU each), not a re-run. Real servers slow down and queue before they fail outright.
      </p>
    </div>
  )
}
