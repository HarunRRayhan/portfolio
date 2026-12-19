'use client'

import { useState } from 'react'

type Answer = 'year' | 'short' | 'never'

type Item = {
  id: string
  what: string
  context: string
  answer: Answer
  reason: string
  header: string
}

const OPTIONS: { id: Answer; label: string; hint: string }[] = [
  { id: 'year', label: 'A year, immutable', hint: 'hashed or renamed files' },
  { id: 'short', label: 'An hour to a week', hint: 'public pages, feeds' },
  { id: 'never', label: 'Never at the edge', hint: 'private or per-visitor' },
]

const ITEMS: Item[] = [
  {
    id: 'hashed-js',
    what: '/build/assets/app-4f9c2a1b.js',
    context: 'A JavaScript file whose name is a hash of its contents.',
    answer: 'year',
    reason:
      'If the content changes, the name changes, so no copy can ever be stale. Cache it for a year and tell browsers not to ask again, but only when the file exists on this release.',
    header: 'Cache-Control: public, max-age=31536000, immutable',
  },
  {
    id: 'account',
    what: '/account/settings',
    context: 'A signed-in visitor’s settings page.',
    answer: 'never',
    reason:
      'It is different for every person. The Cache Rule skips requests with the session cookie, and the origin sends private as a second lock.',
    header: 'Cache-Control: no-cache, private',
  },
  {
    id: 'post',
    what: '/blog/my-latest-post',
    context: 'A public post. Anonymous reader, no cookie.',
    answer: 'short',
    reason:
      'Everyone sees the same page, but a comment or a scheduled post can change it. An hour at the edge, or a day if the app purges the URL when something changes.',
    header: 'Cache-Control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
  },
  {
    id: 'bio',
    what: '/bio',
    context: 'Anonymous visitor, but one of the links has a country rule.',
    answer: 'never',
    reason:
      'Two visitors can get two different pages from one URL. When any link has a country rule or an expiry date, the route marks the response private.',
    header: 'Cache-Control: no-cache, private',
  },
  {
    id: 'cover',
    what: 'cdn.example.com/blog-assets/my-post/cover-v2.jpg',
    context: 'A post cover image on the CDN host.',
    answer: 'year',
    reason:
      'The same for everyone, so a year is safe. The catch is the name: if the image changes, give it a new name, because no purge can reach a browser that already has it.',
    header: 'Cache-Control: public, max-age=31536000, immutable',
  },
  {
    id: 'sitemap',
    what: '/sitemap.xml',
    context: 'Built from the same catalog as the blog.',
    answer: 'short',
    reason: 'It changes when a post goes out. One hour at the edge and 15 minutes in the client is plenty.',
    header: 'Cache-Control: public, max-age=900, s-maxage=3600, stale-while-revalidate=86400',
  },
  {
    id: 'webhook',
    what: 'POST /github/sponsors/webhook',
    context: 'A webhook that GitHub sends to the app.',
    answer: 'never',
    reason:
      'It is a POST, so Cloudflare never caches it. The real risk is the other edge feature: a WAF challenge can’t be solved by a server, so keep webhook paths exempt.',
    header: 'POST: not cacheable, not challengeable',
  },
  {
    id: 'about',
    what: '/about',
    context: 'A page that only a deploy can change.',
    answer: 'short',
    reason:
      'A week at the edge is safe here because the deploy purges it. “Short” covers everything from an hour to a week.',
    header: 'Cache-Control: public, max-age=0, s-maxage=604800, stale-while-revalidate=604800',
  },
]

const LABEL: Record<Answer, string> = {
  year: 'A year, immutable',
  short: 'An hour to a week',
  never: 'Never at the edge',
}

export default function CacheOrNotActivity() {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<Answer | null>(null)
  const [results, setResults] = useState<boolean[]>([])

  const done = index >= ITEMS.length
  const item = ITEMS[Math.min(index, ITEMS.length - 1)]
  const correct = picked !== null && picked === item.answer
  const score = results.filter(Boolean).length

  const choose = (answer: Answer) => {
    if (picked !== null) {
      return
    }

    setPicked(answer)
    setResults((current) => [...current, answer === item.answer])
  }

  const next = () => {
    setPicked(null)
    setIndex((current) => current + 1)
  }

  const restart = () => {
    setPicked(null)
    setResults([])
    setIndex(0)
  }

  return (
    <div
      data-cache-or-not=""
      className="not-prose my-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm md:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">Cache it or not? Eight URLs</p>
          <p className="!my-0 mt-1 text-sm text-slate-600 dark:text-slate-300">
            Pick the longest lifetime that is still safe at the edge.
          </p>
        </div>
        <div className="flex gap-1" role="img" aria-label={`${results.length} of ${ITEMS.length} answered`}>
          {ITEMS.map((entry, i) => (
            <span
              key={entry.id}
              className={`h-2 w-5 rounded-full ${
                i < results.length
                  ? results[i]
                    ? 'bg-emerald-500'
                    : 'bg-rose-500'
                  : i === index
                    ? 'bg-slate-400'
                    : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      {done ? (
        <div
          className="rounded-2xl border border-slate-200 dark:border-slate-800 px-4 py-5"
          data-cache-or-not-result=""
        >
          <p className="!my-0 text-2xl font-semibold text-slate-950 dark:text-white">
            {score} of {ITEMS.length}
          </p>
          <p className="!my-0 mt-1 text-sm leading-6 text-slate-700 dark:text-slate-200">
            {score === ITEMS.length
              ? 'Every one right. Before you add a rule, the audit checklist at the end of this post is the same test run on your own site.'
              : 'Most misses come from one idea: a lifetime is only safe when every visitor would get the same bytes. The sections above cover each case.'}
          </p>
          <ul className="!my-3 space-y-1 !pl-0 text-sm" style={{ listStyle: 'none' }}>
            {ITEMS.map((entry, i) => (
              <li key={entry.id} className="flex flex-wrap items-baseline gap-x-2">
                <span
                  className={results[i] ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
                >
                  {results[i] ? '✓' : '✗'}
                </span>
                <code className="font-mono text-xs text-slate-800 dark:text-slate-100">{entry.what}</code>
                <span className="text-slate-500 dark:text-slate-400">{LABEL[entry.answer]}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            data-activity-control="restart"
            onClick={restart}
            className="rounded-full border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            Try again
          </button>
        </div>
      ) : (
        <div>
          <div className="rounded-2xl bg-slate-950 px-4 py-4">
            <p className="!my-0 text-[0.65rem] uppercase tracking-[0.14em] text-slate-400">
              {index + 1} / {ITEMS.length}
            </p>
            <p
              className="!my-0 mt-1 break-all font-mono text-sm font-semibold text-sky-300 md:text-base"
              data-cache-or-not-what=""
            >
              {item.what}
            </p>
            <p className="!my-0 mt-1 text-sm leading-6 text-slate-300">{item.context}</p>
          </div>

          <div className="mt-3 grid gap-2 md:grid-cols-3" role="group" aria-label="How long is it safe to cache?">
            {OPTIONS.map((option) => {
              const isAnswer = picked !== null && option.id === item.answer
              const isWrongPick = picked === option.id && option.id !== item.answer

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={picked !== null}
                  data-activity-answer={option.id}
                  onClick={() => choose(option.id)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm disabled:cursor-default ${
                    isAnswer
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                      : isWrongPick
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-900/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <span className="block font-semibold text-slate-950 dark:text-white">{option.label}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{option.hint}</span>
                </button>
              )
            })}
          </div>

          <div
            className="mt-3 min-h-[5.5rem] rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5"
            aria-live="polite"
          >
            {picked === null ? (
              <p className="!my-0 text-sm leading-6 text-slate-500 dark:text-slate-400">Choose one to see why.</p>
            ) : (
              <div data-cache-or-not-feedback="">
                <p className="!my-0 text-sm font-semibold text-slate-950 dark:text-white">
                  {correct ? 'Right.' : `Not quite. The answer is “${LABEL[item.answer]}”.`}
                </p>
                <p className="!my-0 mt-1 text-sm leading-6 text-slate-700 dark:text-slate-200">{item.reason}</p>
                <p className="!my-0 mt-1.5 break-words rounded bg-slate-100 dark:bg-slate-800 px-2 py-1 font-mono text-[0.7rem] text-slate-800 dark:text-slate-100">
                  {item.header}
                </p>
              </div>
            )}
          </div>

          {picked !== null ? (
            <button
              type="button"
              data-activity-control="next"
              onClick={next}
              className="mt-3 rounded-full bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              {index === ITEMS.length - 1 ? 'See my score' : 'Next URL'}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
