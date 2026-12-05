'use client'

import { useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getImageUrl } from '@/lib/imageUtils'

/**
 * Replays the shape of Laravel's ramp test (1 to 2,000 RPS over 20 minutes) against each framework's
 * best clean RPS from laravel.com/blog/laravel-rust-benchmark. Each ball rolls at a speed proportional
 * to the requests its framework is serving right now. Above a framework's measured peak the extra
 * traffic counts as failed. A teaching model, not a re-run of the benchmark.
 */
type Lane = {
  id: string
  name: string
  capacity: number
  color: string
  logo: string
  laravel: boolean
}

const LOGOS = {
  rust: getImageUrl('/images/tech/rust.svg'),
  go: getImageUrl('/images/tech/go.svg'),
  php: getImageUrl('/images/tech/php.svg'),
  ruby: getImageUrl('/images/tech/ruby.svg'),
  django: getImageUrl('/images/tech/django.svg'),
  laravel: getImageUrl('/images/tech/laravel.svg'),
}

const LANES: Lane[] = [
  { id: 'laravel-rust', name: 'Laravel Rust', capacity: 1774, color: '#E8590C', logo: LOGOS.rust, laravel: true },
  { id: 'laravel-go', name: 'Laravel Go', capacity: 1294, color: '#00ADD8', logo: LOGOS.go, laravel: true },
  { id: 'laravel-php', name: 'Laravel PHP', capacity: 97, color: '#777BB4', logo: LOGOS.php, laravel: true },
  { id: 'rocket', name: 'Rocket', capacity: 1623, color: '#94A3B8', logo: LOGOS.rust, laravel: false },
  { id: 'beego', name: 'Beego', capacity: 1596, color: '#94A3B8', logo: LOGOS.go, laravel: false },
  { id: 'rails', name: 'Rails', capacity: 253, color: '#94A3B8', logo: LOGOS.ruby, laravel: false },
  { id: 'django', name: 'Django', capacity: 183, color: '#94A3B8', logo: LOGOS.django, laravel: false },
]

const TEST_SECONDS = 1200
const MAX_LOAD = 2000
/** Test seconds per real second at 1x: the 20-minute ramp plays in 40 seconds. */
const TEST_SECONDS_PER_REAL = 30
/** Requests per second that make a ball cross the track once per real second at 1x. */
const RPS_PER_CROSSING = 1500
const BALL_PX = 40
const TRACK_INSET_PX = 24
const SPEED_MIN = 0.5
const SPEED_MAX = 10

/** Inline sizes beat the post body's `[&_img]:w-full` border/shadow styling. */
const logoStyle = (size: number) => ({ width: size, height: size, margin: 0, border: 0, borderRadius: 0, boxShadow: 'none' })

const loadAt = (testSeconds: number) => Math.max(1, Math.round((testSeconds / TEST_SECONDS) * MAX_LOAD))

type LaneSim = { phase: number; served: number; failed: number }

const freshSims = (): Record<string, LaneSim> => Object.fromEntries(LANES.map((lane) => [lane.id, { phase: 0, served: 0, failed: 0 }]))

const compact = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 10_000 ? `${Math.round(value / 1000)}k` : Math.round(value).toLocaleString('en-US')

function clock(testSeconds: number): string {
  const minutes = Math.floor(testSeconds / 60)
  const seconds = Math.floor(testSeconds % 60)

  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

const speedToSlider = (speed: number) => Math.round((Math.log(speed / SPEED_MIN) / Math.log(SPEED_MAX / SPEED_MIN)) * 1000)

function sliderToSpeed(position: number): number {
  const raw = SPEED_MIN * (SPEED_MAX / SPEED_MIN) ** (Math.min(1000, Math.max(0, position)) / 1000)

  return raw < 2 ? Math.round(raw * 4) / 4 : Math.round(raw * 2) / 2
}

/** Triangle wave over [0, 2): 0 to 1 and back, so the ball bounces off each end. */
const pingPong = (phase: number) => (phase % 2 <= 1 ? phase % 2 : 2 - (phase % 2))

export default function LaravelLoadRaceActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const tracks = useRef<Record<string, HTMLDivElement | null>>({})
  const balls = useRef<Record<string, HTMLDivElement | null>>({})
  const sims = useRef<Record<string, LaneSim>>(freshSims())
  const testTime = useRef(0)
  const playingRef = useRef(false)
  const speedRef = useRef(1)
  const startedOnce = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [showAll, setShowAll] = useState(false)
  const [, setTick] = useState(0)

  playingRef.current = playing
  speedRef.current = speed

  const restart = useCallback(() => {
    testTime.current = 0
    sims.current = freshSims()
    setTick((tick) => tick + 1)
  }, [])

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

      if (playingRef.current && testTime.current < TEST_SECONDS) {
        const speedNow = speedRef.current
        const testDt = realDt * TEST_SECONDS_PER_REAL * speedNow
        testTime.current = Math.min(TEST_SECONDS, testTime.current + testDt)
        const load = loadAt(testTime.current)

        for (const lane of LANES) {
          const sim = sims.current[lane.id]
          const served = Math.min(load, lane.capacity)
          sim.served += served * testDt
          sim.failed += Math.max(0, load - lane.capacity) * testDt
          sim.phase = (sim.phase + (served / RPS_PER_CROSSING) * realDt * speedNow) % 2
        }

        if (testTime.current >= TEST_SECONDS) {
          setPlaying(false)
        }
      }

      for (const lane of LANES) {
        const track = tracks.current[lane.id]
        const ball = balls.current[lane.id]

        if (!track || !ball) {
          continue
        }

        const travel = Math.max(track.clientWidth - TRACK_INSET_PX * 2, 0)
        const phase = sims.current[lane.id].phase
        const x = pingPong(phase) * travel
        // Roll: distance travelled along the ping-pong path over the ball's circumference.
        const rolled = (phase * travel) / (Math.PI * BALL_PX)
        const direction = phase % 2 <= 1 ? 1 : -1
        ball.style.transform = `translate3d(${x}px, -50%, 0) translateX(-50%) rotate(${direction * rolled * 360}deg)`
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
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Turn the traffic up</p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          Laravel's ramp test, replayed. Each ball rolls as fast as its framework is serving requests. Once traffic passes the peak a framework reached in the benchmark, its ball can't go any faster and the extra requests fail.
        </p>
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
              <div className="flex min-w-0 items-center gap-2">
                {lane.laravel ? <img src={LOGOS.laravel} alt="" className="shrink-0 object-contain" style={logoStyle(16)} decoding="async" /> : null}
                <div className="min-w-0">
                  <p className={`!my-0 truncate text-sm ${lane.laravel ? 'font-semibold text-slate-950 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>{lane.name}</p>
                  <p className="!my-0 text-[0.68rem] leading-4 tabular-nums text-slate-500 dark:text-slate-400">peak {lane.capacity.toLocaleString('en-US')} req/s</p>
                </div>
              </div>
              <div
                ref={(node) => {
                  tracks.current[lane.id] = node
                }}
                data-race-track={lane.id}
                className={`relative h-12 overflow-hidden rounded-full transition-colors duration-300 ${saturated ? 'bg-rose-100 dark:bg-rose-950/50' : 'bg-slate-100 dark:bg-slate-800'}`}
              >
                <div className="pointer-events-none absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-200/80 dark:bg-slate-700/80" aria-hidden="true" />
                <div
                  ref={(node) => {
                    balls.current[lane.id] = node
                  }}
                  data-race-ball={lane.id}
                  className="absolute top-1/2 z-10 will-change-transform"
                  style={{ left: TRACK_INSET_PX, transform: 'translate3d(0, -50%, 0) translateX(-50%)' }}
                  aria-hidden="true"
                >
                  <span
                    className="flex items-center justify-center rounded-full bg-white shadow-md"
                    style={{ width: BALL_PX, height: BALL_PX, boxShadow: `0 0 0 3px ${lane.color}, 0 3px 8px rgb(15 23 42 / 0.25)` }}
                  >
                    <img src={lane.logo} alt="" className="object-contain" style={logoStyle(24)} decoding="async" draggable={false} />
                  </span>
                </div>
              </div>
              <div className="col-start-2 flex items-baseline justify-between gap-2 sm:col-start-auto sm:block sm:text-right">
                <p className="!my-0 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">{served.toLocaleString('en-US')} req/s</p>
                <p className={`!my-0 text-[0.7rem] font-semibold tabular-nums ${saturated ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {saturated ? `failing ${failing.toLocaleString('en-US')}/s` : 'keeping up'}
                </p>
                <p className="!my-0 hidden text-[0.65rem] tabular-nums text-slate-500 dark:text-slate-400 sm:block">
                  {compact(sim.served)} served{sim.failed >= 1 ? ` · ${compact(sim.failed)} failed` : ''}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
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
          <label htmlFor="laravel-race-speed" className="!my-0 ml-auto text-xs font-semibold text-slate-700 dark:text-slate-200">
            Speed
          </label>
          <p className="!my-0 w-10 text-right text-sm font-semibold tabular-nums text-slate-950 dark:text-white" data-race-speed-value="">
            {speed}x
          </p>
        </div>
        <input
          id="laravel-race-speed"
          type="range"
          min={0}
          max={1000}
          value={speedToSlider(speed)}
          onChange={(event) => setSpeed(sliderToSpeed(Number(event.target.value)))}
          className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-slate-950 dark:bg-slate-700 dark:accent-white"
        />
        <div className="mt-1 flex justify-between text-[0.65rem] text-slate-500 dark:text-slate-400">
          <span>0.5x</span>
          <span>10x</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} className="rounded border-slate-300" />
          Add Rocket, Beego, Rails and Django
        </label>
        <p className="!my-0 text-[0.68rem] text-slate-500 dark:text-slate-400">At 1x the 20-minute test plays in 40 seconds.</p>
      </div>
      <p className="!my-0 mt-2 text-xs text-slate-500 dark:text-slate-400">
        A model built on each framework's best clean RPS from Laravel's benchmark (1 vCPU each), not a re-run. Real servers slow down and queue before they fail outright.
      </p>
    </div>
  )
}
