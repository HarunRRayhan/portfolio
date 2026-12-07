import { Head, Link } from '@inertiajs/react'
import { useEffect, useState } from 'react'
import { ShareButton } from '@/Components/ShareButton'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ExternalLink,
  MonitorPlay,
  Plane,
  Presentation,
  Share2,
} from 'lucide-react'

type MediaItemDetail = {
  slug: string
  title: string
  summary: string | null
  thumbnailUrl: string | null
  sourceLabel: string | null
  publishedAtHuman: string | null
  shareUrl: string
  pageShareUrl: string
  embedUrl: string | null
}

type PairedMediaItem = {
  title: string
  summary: string | null
  detailUrl: string
}

type RelatedMediaItem = {
  slug: string
  title: string
  thumbnailUrl: string | null
  detailUrl: string
}

type Props = {
  type: 'slide' | 'video'
  item: MediaItemDetail
  paired: PairedMediaItem | null
  related: RelatedMediaItem[]
  canonicalUrl: string
}

// Figure-8 / infinity (∞) flightpath for the loading "holding pattern". Traced
// by the plane via CSS offset-path; kept identical to the `.holding-plane`
// offset-path in app.css so the plane rides the visible track. Coordinate
// space is the fixed 300×150 instrument stage below.
const HOLDING_PATTERN_PATH =
  'M150 75 C214 8 274 14 274 75 C274 136 214 142 150 75 C86 8 26 14 26 75 C26 136 86 142 150 75 Z'

const planeGlow = { filter: 'drop-shadow(0 0 6px rgba(251, 191, 36, 0.9))' } as const

const copyByType = {
  slide: {
    backLabel: 'Back to slides',
    backHref: '/slides',
    ctaLabel: 'View slides',
    relatedHeading: 'Related slides',
    fallbackDescription: 'A slide deck from a talk or workshop.',
    pairedKicker: 'Same talk, another format',
    pairedHeading: 'Want to watch the talk?',
    pairedCta: 'Watch the video',
  },
  video: {
    backLabel: 'Back to videos',
    backHref: '/videos',
    ctaLabel: 'Watch video',
    relatedHeading: 'Related videos',
    fallbackDescription: 'A recorded talk or walkthrough.',
    pairedKicker: 'Same talk, another format',
    pairedHeading: 'Want the slide deck?',
    pairedCta: 'View the slides',
  },
} as const

export default function MediaDetailPage({ type, item, paired, related, canonicalUrl }: Props) {
  const copy = copyByType[type]
  const Icon = type === 'slide' ? Presentation : MonitorPlay
  const showEmbed = item.embedUrl !== null
  const [embedLoaded, setEmbedLoaded] = useState(false)

  // Inertia re-renders this same component when navigating between detail
  // pages (e.g. clicking a related item), so reset the loading state whenever
  // the embed source changes or the skeleton won't reappear for the new embed.
  useEffect(() => {
    setEmbedLoaded(false)
  }, [item.embedUrl])

  // Warm DNS/TLS to the embed's origins before the iframe element mounts.
  // Slides serve the embed document from docs.google.com and pull rendered
  // assets from docs.googleusercontent.com; YouTube serves the player from
  // youtube-nocookie.com and thumbnails/poster from i.ytimg.com.
  const preconnectOrigins = showEmbed
    ? type === 'slide'
      ? ['https://docs.google.com', 'https://docs.googleusercontent.com']
      : ['https://www.youtube-nocookie.com', 'https://i.ytimg.com']
    : []

  return (
    <>
      <Head>
        {preconnectOrigins.map((origin) => (
          <link key={origin} head-key={`preconnect-${origin}`} rel="preconnect" href={origin} />
        ))}
      </Head>

      <div className="pt-24">
        <section id={item.slug} className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
          <Link
            href={copy.backHref}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-950 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {copy.backLabel}
          </Link>

          <div className="mt-6 max-w-3xl">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              {item.title}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              {item.sourceLabel ? <span>{item.sourceLabel}</span> : null}
              {item.publishedAtHuman ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" />
                  {item.publishedAtHuman}
                </span>
              ) : null}
            </div>
            {item.summary ? (
              <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">{item.summary}</p>
            ) : null}
            <div className="mt-6">
              <ShareButton
                url={item.pageShareUrl}
                title={item.title}
                shareTitle={item.title}
                label={`Share "${item.title}"`}
                theme="slate"
                triggerClassName="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white"
              >
                <Share2 className="h-4 w-4" />
                Share
              </ShareButton>
            </div>
          </div>

          <div className="mt-10">
            {showEmbed ? (
              <>
                <div className="relative aspect-video overflow-hidden rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-slate-950">
                  <iframe
                    src={item.embedUrl as string}
                    title={item.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    onLoad={() => setEmbedLoaded(true)}
                    className="absolute inset-0 h-full w-full border-0"
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950 transition-opacity duration-700 ease-out sm:gap-5 ${
                      embedLoaded ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900" />

                    <span className="relative hidden font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-amber-500/80 sm:block">
                      Holding pattern
                    </span>

                    {/* Radar-style instrument: a fixed 300×150 stage scaled to fit. The
                        SVG track and the offset-path plane share this coordinate space,
                        so they stay aligned as the wrapper scales on small screens. */}
                    <div className="relative h-[150px] w-[300px] scale-[0.62] sm:scale-100">
                      <div className="pointer-events-none absolute left-1/2 top-1/2 h-36 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/10 blur-2xl" />
                      <svg
                        viewBox="0 0 300 150"
                        fill="none"
                        className="absolute inset-0 h-full w-full overflow-visible"
                        style={{ filter: 'drop-shadow(0 0 5px rgba(251, 191, 36, 0.25))' }}
                      >
                        <path
                          d={HOLDING_PATTERN_PATH}
                          stroke="currentColor"
                          strokeWidth={2}
                          className="text-amber-500/20"
                        />
                        <path
                          d={HOLDING_PATTERN_PATH}
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeDasharray="4 12"
                          className="flightpath-flow text-amber-400/70"
                        />
                      </svg>
                      {embedLoaded ? (
                        <div
                          className="plane-depart absolute left-[150px] top-[28px] -ml-2 -mt-2 h-4 w-4 text-amber-300"
                          style={planeGlow}
                        >
                          <Plane className="h-full w-full" fill="currentColor" strokeWidth={1} />
                        </div>
                      ) : (
                        <div className="holding-plane absolute left-0 top-0 h-4 w-4 text-amber-300" style={planeGlow}>
                          <Plane className="h-full w-full" fill="currentColor" strokeWidth={1} />
                        </div>
                      )}
                    </div>

                    <div className="relative hidden whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400 sm:block">
                      Plan · Code · Build · Test · Release · Deploy · Operate · Monitor
                    </div>

                    <div className="relative flex items-center gap-2.5 px-6 text-center font-mono text-xs text-slate-300 sm:text-sm">
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                      </span>
                      You&apos;ve entered the holding pattern. Please wait.
                    </div>
                  </div>
                </div>
                <a
                  href={item.shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 transition-colors hover:text-slate-950 dark:hover:text-white"
                >
                  Open full screen
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </>
            ) : (
              <div className="relative aspect-video overflow-hidden rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                {item.thumbnailUrl ? (
                  <img src={item.thumbnailUrl} alt={item.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col justify-end bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 p-8 text-white">
                    <Icon className="h-8 w-8 text-amber-200/90" />
                    <p className="mt-4 text-2xl font-semibold">{item.title}</p>
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30">
                  <a
                    href={item.shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-950 dark:text-white shadow-lg transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {copy.ctaLabel}
                  </a>
                </div>
              </div>
            )}
          </div>

          {paired ? (
            <section className="mt-10 rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                {copy.pairedKicker}
              </p>
              <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-2xl">
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    {copy.pairedHeading}
                  </h2>
                  <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">{paired.title}</p>
                  {paired.summary ? (
                    <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">{paired.summary}</p>
                  ) : null}
                </div>
                <Link
                  href={paired.detailUrl}
                  className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white transition-colors hover:text-slate-600 dark:hover:text-slate-300"
                >
                  {copy.pairedCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          ) : null}

          {related.length > 0 ? (
            <div className="mt-12">
              <h2 className="text-xl font-semibold text-slate-950 dark:text-white">{copy.relatedHeading}</h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    href={r.detailUrl}
                    className="group overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:border-slate-300 dark:hover:border-slate-700"
                  >
                    <div className="relative aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {r.thumbnailUrl ? (
                        <img
                          src={r.thumbnailUrl}
                          alt={r.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-end bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 p-4 text-white">
                          <p className="text-sm font-semibold">{r.title}</p>
                        </div>
                      )}
                    </div>
                    <p className="p-4 font-semibold text-slate-950 dark:text-white">{r.title}</p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </>
  )
}
