'use client'

import { useMemo, useState } from 'react'

/**
 * Numbers from Laravel's own benchmark post (laravel.com/blog/laravel-rust-benchmark, edited 2026-12-03)
 * and github.com/laravel/laravel-framework-benchmarking-2026. One 1 vCPU / 4 GiB Laravel Cloud instance per app,
 * tiny two-endpoint JSON API, 200 rows in MySQL. Nothing here is measured by me.
 */
type FrameworkId = 'laravel-rust' | 'laravel-go' | 'laravel-php' | 'rocket' | 'beego' | 'rails' | 'django'

type Framework = {
  id: FrameworkId
  name: string
  stack: string
  laravel: boolean
  color: string
}

const FRAMEWORKS: Framework[] = [
  { id: 'laravel-rust', name: 'Laravel Rust', stack: 'Rust, Laravel Rust 0.1.0', laravel: true, color: '#E8590C' },
  { id: 'laravel-go', name: 'Laravel Go', stack: 'Go 1.27.4, Laravel Go 0.1.1', laravel: true, color: '#00ADD8' },
  {
    id: 'laravel-php',
    name: 'Laravel PHP',
    stack: 'Laravel 13, Octane on FrankenPHP, PHP 8.5',
    laravel: true,
    color: '#777BB4',
  },
  { id: 'rocket', name: 'Rocket', stack: 'Rust, Rocket 0.5 + SeaORM', laravel: false, color: '#94A3B8' },
  { id: 'beego', name: 'Beego', stack: 'Go, Beego 2 + Beego ORM', laravel: false, color: '#94A3B8' },
  { id: 'rails', name: 'Rails', stack: 'Ruby, Rails 8.1 + Puma', laravel: false, color: '#94A3B8' },
  { id: 'django', name: 'Django', stack: 'Python, Django 5.2 + DRF + Gunicorn', laravel: false, color: '#94A3B8' },
]

type Metric = {
  id: string
  label: string
  unit: string
  /** true when a bigger number is better (RPS). */
  higherIsBetter: boolean
  values: Record<FrameworkId, number>
  format: (value: number) => string
  note: string
}

type Test = {
  id: string
  label: string
  blurb: string
  metrics: Metric[]
}

const ms = (value: number) => `${value.toLocaleString('en-US')} ms`
const seconds = (value: number) => (value >= 60 ? `${Math.floor(value / 60)}m ${value % 60}s` : `${value}s`)

const TESTS: Test[] = [
  {
    id: 'ramp',
    label: 'Ramp to 2,000 RPS',
    blurb:
      'k6 ramps from 1 to 2,000 requests per second over 20 minutes. Each score is the best 10-second window with zero failed requests.',
    metrics: [
      {
        id: 'rps',
        label: 'Peak RPS',
        unit: 'req/s',
        higherIsBetter: true,
        values: {
          'laravel-rust': 1774,
          rocket: 1623,
          beego: 1596,
          'laravel-go': 1294,
          rails: 253,
          django: 183,
          'laravel-php': 97,
        },
        format: (value) => `${value.toLocaleString('en-US')} req/s`,
        note: 'Peak throughput on one vCPU. This is the number behind the "18x" headline.',
      },
      {
        id: 'p50',
        label: 'p50 latency',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 65,
          rocket: 110,
          beego: 275,
          'laravel-go': 120,
          rails: 121,
          django: 689,
          'laravel-php': 1995,
        },
        format: ms,
        note: 'Median latency in that best window. PHP was already saturated at about 97 RPS, so its requests queued.',
      },
      {
        id: 'p99',
        label: 'p99 latency',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 137,
          rocket: 213,
          beego: 940,
          'laravel-go': 299,
          rails: 283,
          django: 987,
          'laravel-php': 2707,
        },
        format: ms,
        note: 'Tail latency in the best window. Note Beego: high throughput, but a long tail.',
      },
      {
        id: 'ram',
        label: 'RAM',
        unit: 'MB',
        higherIsBetter: false,
        values: {
          'laravel-rust': 179,
          rocket: 146,
          beego: 159,
          'laravel-go': 380,
          rails: 252,
          django: 147,
          'laravel-php': 481,
        },
        format: (value) => `${value}M`,
        note: 'Memory at peak load, as reported by the benchmark.',
      },
    ],
  },
  {
    id: 'steady',
    label: 'Steady 50 RPS',
    blurb:
      'Five minutes at a flat 50 requests per second. Closer to what most real apps see. Latency is the busiest 10-second window; CPU and RAM are the peak values.',
    metrics: [
      {
        id: 'cpu',
        label: 'CPU',
        unit: '%',
        higherIsBetter: false,
        values: {
          'laravel-rust': 4.2,
          rocket: 4.4,
          beego: 5.2,
          'laravel-go': 7.2,
          rails: 20.5,
          django: 28.1,
          'laravel-php': 52.4,
        },
        format: (value) => `${value}%`,
        note: 'The real gap at normal load. Same traffic, very different CPU bill.',
      },
      {
        id: 'ram',
        label: 'RAM',
        unit: 'MB',
        higherIsBetter: false,
        values: {
          'laravel-rust': 16,
          rocket: 11,
          beego: 18,
          'laravel-go': 180,
          rails: 119,
          django: 111,
          'laravel-php': 134,
        },
        format: (value) => `${value}M`,
        note: 'Laravel Go uses more memory here than Laravel PHP. Laravel Rust uses about a tenth of either.',
      },
      {
        id: 'p50',
        label: 'p50 latency',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 62,
          rocket: 60,
          beego: 58,
          'laravel-go': 58,
          rails: 69,
          django: 60,
          'laravel-php': 78,
        },
        format: ms,
        note: 'Almost flat. At 50 RPS every framework answers in about the same time.',
      },
      {
        id: 'p99',
        label: 'p99 latency',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 117,
          rocket: 86,
          beego: 104,
          'laravel-go': 100,
          rails: 198,
          django: 104,
          'laravel-php': 127,
        },
        format: ms,
        note: 'Laravel Go has the best tail of the three Laravels at this load. Users will not feel 10 to 27 ms.',
      },
    ],
  },
  {
    id: 'build',
    label: 'Cold build',
    blurb:
      '100 cold builds per framework on Laravel Cloud, build phase only. This is the price you pay in CI and deploy time.',
    metrics: [
      {
        id: 'median',
        label: 'Median',
        unit: 's',
        higherIsBetter: false,
        values: {
          'laravel-php': 27,
          django: 37,
          rails: 53,
          'laravel-go': 64,
          beego: 66,
          rocket: 130,
          'laravel-rust': 181,
        },
        format: seconds,
        note: 'Here the order flips. PHP has nothing to compile.',
      },
      {
        id: 'slowest',
        label: 'Slowest',
        unit: 's',
        higherIsBetter: false,
        values: {
          'laravel-php': 67,
          django: 61,
          rails: 147,
          'laravel-go': 91,
          beego: 174,
          rocket: 280,
          'laravel-rust': 364,
        },
        format: seconds,
        note: 'Worst of 100 builds. A six-minute deploy step is what to plan a hotfix around.',
      },
    ],
  },
  {
    id: 'wake',
    label: 'Wake from sleep',
    blurb:
      'Laravel Cloud scale-to-zero restore time, 100 trials in each of 9 regions. Platform restore only, not a full request and not an AWS Lambda cold start.',
    metrics: [
      {
        id: 'median',
        label: 'Median',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 154,
          beego: 154,
          rocket: 156,
          'laravel-go': 184,
          rails: 259,
          django: 350,
          'laravel-php': 712,
        },
        format: ms,
        note: 'A small binary restores fast. PHP restores a whole runtime plus vendor/.',
      },
      {
        id: 'p99',
        label: 'p99',
        unit: 'ms',
        higherIsBetter: false,
        values: {
          'laravel-rust': 363,
          beego: 397,
          rocket: 604,
          'laravel-go': 602,
          rails: 694,
          django: 775,
          'laravel-php': 981,
        },
        format: ms,
        note: 'The slowest 1% of wakes. The gap shrinks to about 2.7x at the tail.',
      },
    ],
  },
]

const BASELINES: FrameworkId[] = ['laravel-php', 'laravel-go', 'laravel-rust']

/** How many times better `value` is than `baseline`. Above 1 means better, below 1 means worse. */
function advantage(value: number, baseline: number, higherIsBetter: boolean): number {
  if (value <= 0 || baseline <= 0) {
    return 1
  }

  return higherIsBetter ? value / baseline : baseline / value
}

function formatAdvantage(ratio: number): string {
  if (Math.abs(ratio - 1) < 0.03) {
    return 'same'
  }

  if (ratio >= 1) {
    return `${ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1)}x better`
  }

  const inverse = 1 / ratio

  return `${inverse >= 10 ? inverse.toFixed(0) : inverse.toFixed(1)}x worse`
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
          : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
      }`}
    >
      {children}
    </button>
  )
}

export default function LaravelBenchmarkActivity() {
  const [testId, setTestId] = useState(TESTS[0].id)
  const [metricId, setMetricId] = useState(TESTS[0].metrics[0].id)
  const [baselineId, setBaselineId] = useState<FrameworkId>('laravel-php')
  const [showAll, setShowAll] = useState(false)
  const [logScale, setLogScale] = useState(false)

  const test = TESTS.find((entry) => entry.id === testId) ?? TESTS[0]
  const metric = test.metrics.find((entry) => entry.id === metricId) ?? test.metrics[0]
  const baseline = FRAMEWORKS.find((entry) => entry.id === baselineId) ?? FRAMEWORKS[2]
  const baselineValue = metric.values[baseline.id]

  const rows = useMemo(() => {
    const visible = FRAMEWORKS.filter((framework) => showAll || framework.laravel)

    return visible
      .map((framework) => ({ framework, value: metric.values[framework.id] }))
      .sort((a, b) => (metric.higherIsBetter ? b.value - a.value : a.value - b.value))
  }, [metric, showAll])

  const max = Math.max(...rows.map((row) => row.value))
  const min = Math.min(...rows.map((row) => row.value))

  const width = (value: number): number => {
    if (!logScale) {
      return Math.max((value / max) * 100, 1.5)
    }

    const floor = Math.log10(Math.max(min, 0.1)) - 0.3
    const span = Math.log10(max) - floor

    return Math.max(((Math.log10(value) - floor) / span) * 100, 1.5)
  }

  const selectTest = (id: string) => {
    const next = TESTS.find((entry) => entry.id === id) ?? TESTS[0]
    setTestId(next.id)
    setMetricId(next.metrics[0].id)
  }

  return (
    <div className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5">
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Laravel's benchmark, every number</p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">{test.blurb}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Test">
        {TESTS.map((entry) => (
          <Pill key={entry.id} active={entry.id === test.id} onClick={() => selectTest(entry.id)}>
            {entry.label}
          </Pill>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Metric">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Metric
        </span>
        {test.metrics.map((entry) => (
          <Pill key={entry.id} active={entry.id === metric.id} onClick={() => setMetricId(entry.id)}>
            {entry.label}
          </Pill>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Compare against">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Compare to
        </span>
        {BASELINES.map((id) => (
          <Pill key={id} active={id === baselineId} onClick={() => setBaselineId(id)}>
            {FRAMEWORKS.find((entry) => entry.id === id)?.name ?? id}
          </Pill>
        ))}
      </div>

      <div className="mt-5 space-y-2.5" data-benchmark-bars="">
        {rows.map(({ framework, value }) => {
          const ratio = advantage(value, baselineValue, metric.higherIsBetter)
          const isBaseline = framework.id === baseline.id
          const tone = isBaseline
            ? 'text-slate-500 dark:text-slate-400'
            : ratio >= 1.03
              ? 'text-emerald-700 dark:text-emerald-400'
              : ratio <= 0.97
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'

          return (
            <div
              key={framework.id}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[8rem_minmax(0,1fr)_7.5rem]"
            >
              <div className="min-w-0">
                <p
                  className={`!my-0 truncate text-sm ${framework.laravel ? 'font-semibold text-slate-950 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}
                >
                  {framework.name}
                </p>
                <p
                  className="!my-0 hidden truncate text-[0.65rem] leading-4 text-slate-500 dark:text-slate-400 sm:block"
                  title={framework.stack}
                >
                  {framework.stack}
                </p>
              </div>
              <div className="relative h-7 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{
                    width: `${width(value)}%`,
                    backgroundColor: framework.color,
                    opacity: framework.laravel ? 1 : 0.55,
                  }}
                />
                <span className="absolute inset-y-0 left-2.5 flex items-center text-xs font-semibold tabular-nums text-slate-950 mix-blend-normal dark:text-white">
                  {metric.format(value)}
                </span>
              </div>
              <p
                className={`!my-0 col-start-2 text-right text-xs font-semibold tabular-nums sm:col-start-auto ${tone}`}
              >
                {isBaseline ? 'baseline' : formatAdvantage(ratio)}
              </p>
            </div>
          )
        })}
      </div>

      <p className="!my-0 mt-4 text-sm leading-6 text-slate-700 dark:text-slate-200" data-benchmark-note="">
        {metric.note}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-3 dark:border-slate-800">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(event) => setShowAll(event.target.checked)}
            className="rounded border-slate-300"
          />
          Show Rocket, Beego, Rails and Django
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={logScale}
            onChange={(event) => setLogScale(event.target.checked)}
            className="rounded border-slate-300"
          />
          Log scale
        </label>
      </div>
      <p className="!my-0 mt-2 text-xs text-slate-500 dark:text-slate-400">
        Source: Laravel's benchmark post and repo, one 1 vCPU / 4 GiB instance per app. Tiny two-endpoint app, so read
        these as framework overhead, not your app.
      </p>
    </div>
  )
}
