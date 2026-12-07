'use client'

import { useMemo, useState } from 'react'

type Row = {
  id: string
  name: string
  color: string
  /** Peak RPS on one 1 vCPU / 4 GiB instance, from Laravel's ramp test. */
  peakRps: number
  /** Median cold build on Laravel Cloud, in seconds. */
  buildSeconds: number
}

const ROWS: Row[] = [
  { id: 'laravel-php', name: 'Laravel PHP', color: '#777BB4', peakRps: 97, buildSeconds: 27 },
  { id: 'laravel-go', name: 'Laravel Go', color: '#00ADD8', peakRps: 1294, buildSeconds: 64 },
  { id: 'laravel-rust', name: 'Laravel Rust', color: '#E8590C', peakRps: 1774, buildSeconds: 181 },
]

/**
 * Illustrative default: one Fargate task with 1 vCPU and 4 GB, Linux/x86, us-east-1 on-demand
 * ($0.04048 per vCPU-hour + $0.004445 per GB-hour) x 730 hours. Editable in the figure.
 */
const DEFAULT_PRICE = 42.53

const RPS_MIN = 5
const RPS_MAX = 20000

function sliderToRps(position: number): number {
  const t = Math.min(1000, Math.max(0, position)) / 1000
  const raw = RPS_MIN * (RPS_MAX / RPS_MIN) ** t

  if (raw < 100) return Math.round(raw)
  if (raw < 1000) return Math.round(raw / 10) * 10

  return Math.round(raw / 100) * 100
}

function rpsToSlider(rps: number): number {
  return Math.round((Math.log(rps / RPS_MIN) / Math.log(RPS_MAX / RPS_MIN)) * 1000)
}

const money = (value: number) =>
  `$${value.toLocaleString('en-US', { maximumFractionDigits: value < 100 ? 2 : 0, minimumFractionDigits: value < 100 ? 2 : 0 })}`

function Slider({
  id,
  label,
  value,
  display,
  min,
  max,
  step = 1,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: number
  display: string
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  hint?: string
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="!my-0 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </label>
        <p className="!my-0 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">{display}</p>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-slate-950 dark:bg-slate-700 dark:accent-white"
      />
      {hint ? <p className="!my-0 mt-1 text-[0.7rem] leading-4 text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  )
}

export default function LaravelCapacityActivity() {
  const [position, setPosition] = useState(rpsToSlider(300))
  const [heaviness, setHeaviness] = useState(5)
  const [utilization, setUtilization] = useState(60)
  const [price, setPrice] = useState(DEFAULT_PRICE)
  const [deploys, setDeploys] = useState(60)

  const peak = sliderToRps(position)

  const results = useMemo(
    () =>
      ROWS.map((row) => {
        const perInstance = (row.peakRps / heaviness) * (utilization / 100)
        const instances = Math.max(1, Math.ceil(peak / perInstance))
        const monthly = instances * price
        const buildMinutes = (row.buildSeconds * deploys) / 60

        return { row, perInstance, instances, monthly, buildMinutes }
      }),
    [deploys, heaviness, peak, price, utilization],
  )

  const php = results[0]
  const maxInstances = Math.max(...results.map((result) => result.instances))
  const saving = php.monthly - Math.min(...results.map((result) => result.monthly))

  const verdict =
    saving < 1
      ? 'At this traffic every option fits on one instance. The framework gap costs you nothing, so the rewrite buys you nothing yet.'
      : saving < 200
        ? `The best option saves about ${money(saving)} a month over Laravel PHP. Weigh that against a rewrite and a second language on the team.`
        : `The best option saves about ${money(saving)} a month (${money(saving * 12)} a year) over Laravel PHP. This is where moving a hot endpoint starts to pay.`

  return (
    <div className="not-prose my-8 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-5">
      <div className="mb-4">
        <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">
          What the gap is worth at your traffic
        </p>
        <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
          Set your peak traffic and how heavy your endpoint is compared to the benchmark's two-row lookup. The figure
          sizes a 1 vCPU / 4 GB fleet for each framework.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Slider
          id="laravel-capacity-rps"
          label="Peak traffic"
          value={position}
          display={`${peak.toLocaleString('en-US')} req/s`}
          min={0}
          max={1000}
          onChange={setPosition}
          hint="Log scale, 5 to 20,000 requests per second."
        />
        <Slider
          id="laravel-capacity-heaviness"
          label="Endpoint weight vs benchmark"
          value={heaviness}
          display={`${heaviness}x heavier`}
          min={1}
          max={30}
          onChange={setHeaviness}
          hint="1x is the benchmark's tiny JSON read. Real endpoints with auth, joins and serialization are often several times heavier."
        />
        <Slider
          id="laravel-capacity-utilization"
          label="Target CPU before scaling out"
          value={utilization}
          display={`${utilization}%`}
          min={30}
          max={90}
          step={5}
          onChange={setUtilization}
          hint="Headroom so a spike doesn't push you into the queueing cliff PHP hit at about 97 req/s."
        />
        <Slider
          id="laravel-capacity-deploys"
          label="Deploys per month"
          value={deploys}
          display={`${deploys}`}
          min={4}
          max={300}
          step={4}
          onChange={setDeploys}
          hint="Used for build minutes, the cost that goes the other way."
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label
          htmlFor="laravel-capacity-price"
          className="!my-0 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          Price per instance per month
        </label>
        <span className="text-sm text-slate-500 dark:text-slate-400">$</span>
        <input
          id="laravel-capacity-price"
          type="number"
          min={1}
          step={0.5}
          value={price}
          onChange={(event) => setPrice(Math.max(1, Number(event.target.value) || DEFAULT_PRICE))}
          className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm tabular-nums text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <span className="text-[0.7rem] text-slate-500 dark:text-slate-400">
          Default: Fargate 1 vCPU / 4 GB, us-east-1, on-demand. Change it to your own.
        </span>
      </div>

      <div className="mt-5 space-y-3" data-capacity-rows="">
        {results.map(({ row, perInstance, instances, monthly, buildMinutes }) => (
          <div key={row.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">
                <span
                  className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle"
                  style={{ backgroundColor: row.color }}
                />
                {row.name}
              </p>
              <p className="!my-0 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">
                {instances.toLocaleString('en-US')} {instances === 1 ? 'instance' : 'instances'} · {money(monthly)}/mo
              </p>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${Math.max((instances / maxInstances) * 100, 2)}%`, backgroundColor: row.color }}
              />
            </div>
            <p className="!my-0 mt-2 text-[0.75rem] leading-5 tabular-nums text-slate-600 dark:text-slate-300">
              About {Math.max(1, Math.floor(perInstance)).toLocaleString('en-US')} req/s per instance at your settings ·{' '}
              {Math.round(buildMinutes).toLocaleString('en-US')} build minutes a month
              {row.id !== 'laravel-php' && php.instances > instances
                ? ` · ${Math.round(php.instances / instances)}x fewer instances than PHP`
                : ''}
            </p>
          </div>
        ))}
      </div>

      <p
        className="!my-0 mt-4 text-sm font-medium leading-6 text-slate-800 dark:text-slate-100"
        data-capacity-verdict=""
      >
        {verdict}
      </p>
      <p className="!my-0 mt-2 text-xs text-slate-500 dark:text-slate-400">
        A model, not a quote. It assumes throughput scales linearly across instances and the database keeps up, which it
        won't forever. Per-instance capacity comes from Laravel's ramp test divided by your weight setting.
      </p>
    </div>
  )
}
