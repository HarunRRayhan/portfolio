'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { getImageUrl } from '@/lib/imageUtils'

/**
 * Each ball's speed is proportional to its framework's peak throughput on one 1 vCPU / 4 GiB box in
 * Laravel's ramp test (laravel.com/blog/laravel-rust-benchmark). Laravel PHP = 1x.
 */
type Lane = {
  id: string
  name: string
  peakRps: number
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
  { id: 'laravel-rust', name: 'Laravel Rust', peakRps: 1774, color: '#E8590C', logo: LOGOS.rust, laravel: true },
  { id: 'laravel-go', name: 'Laravel Go', peakRps: 1294, color: '#00ADD8', logo: LOGOS.go, laravel: true },
  { id: 'laravel-php', name: 'Laravel PHP', peakRps: 97, color: '#777BB4', logo: LOGOS.php, laravel: true },
  { id: 'rocket', name: 'Rocket', peakRps: 1623, color: '#94A3B8', logo: LOGOS.rust, laravel: false },
  { id: 'beego', name: 'Beego', peakRps: 1596, color: '#94A3B8', logo: LOGOS.go, laravel: false },
  { id: 'rails', name: 'Rails', peakRps: 253, color: '#94A3B8', logo: LOGOS.ruby, laravel: false },
  { id: 'django', name: 'Django', peakRps: 183, color: '#94A3B8', logo: LOGOS.django, laravel: false },
]

const PHP_RPS = 97
/** Seconds for the Laravel PHP ball to cross once at 1x. */
const PHP_CROSSING_SECONDS = 14
const BALL_PX = 40
const TRACK_INSET_PX = 24
const SPEED_MIN = 0.25
const SPEED_MAX = 4

/** Inline sizes beat the post body's `[&_img]:w-full` border/shadow styling. */
const logoStyle = (size: number) => ({
  width: size,
  height: size,
  margin: 0,
  border: 0,
  borderRadius: 0,
  boxShadow: 'none',
})

const relative = (rps: number) => rps / PHP_RPS

function formatRelative(rps: number): string {
  const value = relative(rps)

  return value >= 10 ? `${Math.round(value)}x` : `${value.toFixed(1).replace(/\.0$/, '')}x`
}

const speedToSlider = (speed: number) =>
  Math.round((Math.log(speed / SPEED_MIN) / Math.log(SPEED_MAX / SPEED_MIN)) * 1000)

function sliderToSpeed(position: number): number {
  const raw = SPEED_MIN * (SPEED_MAX / SPEED_MIN) ** (Math.min(1000, Math.max(0, position)) / 1000)

  return raw < 1 ? Math.round(raw * 20) / 20 : Math.round(raw * 4) / 4
}

/** Triangle wave over [0, 2): 0 to 1 and back, so the ball bounces off each end. */
const pingPong = (phase: number) => (phase % 2 <= 1 ? phase % 2 : 2 - (phase % 2))

export default function LaravelLoadRaceActivity() {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const tracks = useRef<Record<string, HTMLDivElement | null>>({})
  const balls = useRef<Record<string, HTMLDivElement | null>>({})
  const phases = useRef<Record<string, number>>(Object.fromEntries(LANES.map((lane) => [lane.id, 0])))
  const playingRef = useRef(false)
  const speedRef = useRef(1)
  const startedOnce = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [showAll, setShowAll] = useState(false)

  playingRef.current = playing
  speedRef.current = speed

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

    const step = (now: number) => {
      const realDt = Math.min((now - last) / 1000, 0.1)
      last = now

      for (const lane of LANES) {
        if (playingRef.current) {
          const crossingsPerSecond = (relative(lane.peakRps) / PHP_CROSSING_SECONDS) * speedRef.current
          phases.current[lane.id] = (phases.current[lane.id] + crossingsPerSecond * realDt) % 2
        }

        const track = tracks.current[lane.id]
        const ball = balls.current[lane.id]

        if (!track || !ball) {
          continue
        }

        const travel = Math.max(track.clientWidth - TRACK_INSET_PX * 2, 0)
        const phase = phases.current[lane.id]
        const x = pingPong(phase) * travel
        const direction = phase % 2 <= 1 ? 1 : -1
        const rolled = (phase * travel) / (Math.PI * BALL_PX)
        ball.style.transform = `translate3d(${x}px, -50%, 0) translateX(-50%) rotate(${direction * rolled * 360}deg)`
      }

      frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  }, [])

  const lanes = LANES.filter((lane) => showAll || lane.laravel)

  return (
    <div
      ref={rootRef}
      className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5"
    >
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Same box, same app, three Laravels</p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          Each ball moves as fast as its framework served requests at peak in Laravel's benchmark, on the same 1 vCPU
          box. Laravel PHP is 1x.
        </p>
      </div>

      <div className="space-y-3">
        {lanes.map((lane) => (
          <div
            key={lane.id}
            className="grid grid-cols-[6.75rem_minmax(0,1fr)_2.75rem] items-center gap-x-3 sm:grid-cols-[8.5rem_minmax(0,1fr)_3.5rem]"
          >
            <div className="flex min-w-0 items-center gap-2">
              {lane.laravel ? (
                <img
                  src={LOGOS.laravel}
                  alt=""
                  className="shrink-0 object-contain"
                  style={logoStyle(16)}
                  decoding="async"
                />
              ) : null}
              <p
                className={`!my-0 truncate text-sm ${lane.laravel ? 'font-semibold text-slate-950 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {lane.name}
              </p>
            </div>
            <div
              ref={(node) => {
                tracks.current[lane.id] = node
              }}
              data-race-track={lane.id}
              className="relative h-12 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            >
              <div
                className="pointer-events-none absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-200/80 dark:bg-slate-700/80"
                aria-hidden="true"
              />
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
                  className="flex items-center justify-center rounded-full bg-white"
                  style={{
                    width: BALL_PX,
                    height: BALL_PX,
                    boxShadow: `0 0 0 3px ${lane.color}, 0 3px 8px rgb(15 23 42 / 0.25)`,
                  }}
                >
                  <img
                    src={lane.logo}
                    alt=""
                    className="object-contain"
                    style={logoStyle(24)}
                    decoding="async"
                    draggable={false}
                  />
                </span>
              </div>
            </div>
            <p
              className="!my-0 text-right text-sm font-semibold tabular-nums text-slate-950 dark:text-white"
              data-race-relative={lane.id}
            >
              {formatRelative(lane.peakRps)}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={playing}
            data-race-play=""
            onClick={() => setPlaying((current) => !current)}
            className="rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-950"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <label
            htmlFor="laravel-race-speed"
            className="!my-0 ml-auto text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Speed
          </label>
          <p
            className="!my-0 w-12 text-right text-sm font-semibold tabular-nums text-slate-950 dark:text-white"
            data-race-speed-value=""
          >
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
          <span>{SPEED_MIN}x</span>
          <span>{SPEED_MAX}x</span>
        </div>
      </div>

      <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={showAll}
          onChange={(event) => setShowAll(event.target.checked)}
          className="rounded border-slate-300"
        />
        Add Rocket, Beego, Rails and Django
      </label>
    </div>
  )
}
