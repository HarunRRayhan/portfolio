import { Link } from '@inertiajs/react'
import { ArrowRight, CalendarDays, Clock3 } from 'lucide-react'
import { caseStudyReaderTitle } from '@/lib/caseStudyTitle'

export type CaseStudySummary = {
  slug: string
  codename: string
  title: string
  client: string
  industry: string
  duration: string
  headlineOutcome: string
  problem: string
  brief: string
  techStack: string[]
  publishedAtHuman: string
  publishedAtIso: string
  readTimeLabel: string
  url: string
  coverImageUrl?: string | null
  coverImageAlt: string
}

type Props = {
  studies: CaseStudySummary[]
  canonicalUrl: string
}

export default function CaseStudiesIndex({ studies, canonicalUrl }: Props) {
  return (
    <>
      <div className="pt-24">
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-5xl">
              Work from real engagements
            </h1>
            <p className="mt-4 text-lg leading-8 text-slate-600 dark:text-slate-300">
              The client name stays off the page.
            </p>
          </div>

          {studies.length === 0 ? (
            <div className="mt-16 rounded-[2rem] border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                Coming soon
              </p>
              <p className="mx-auto mt-4 max-w-lg text-slate-600 dark:text-slate-300">
                Stories from real engagements, with the client name left out. The next one shows up here when it's
                ready.
              </p>
              <Link
                href="/services"
                className="mt-8 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Explore services
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-12 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
              {studies.map((study) => (
                <article
                  key={study.slug}
                  className="group overflow-hidden rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <Link href={study.url} className="block h-full">
                    <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {study.coverImageUrl ? (
                        <img
                          src={study.coverImageUrl}
                          alt={study.coverImageAlt}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full flex-col justify-end bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 p-6 text-white">
                          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-200/90">
                            {study.industry}
                          </p>
                          <p className="mt-2 text-2xl font-semibold">{study.codename}</p>
                        </div>
                      )}
                    </div>
                    <div className="p-6">
                      <div className="flex flex-wrap gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {study.publishedAtHuman}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 className="h-3.5 w-3.5" />
                          {study.readTimeLabel}
                        </span>
                      </div>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-amber-800 dark:text-amber-300">
                        {study.industry}
                      </p>
                      <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-white">
                        {caseStudyReaderTitle(study)}
                      </h2>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{study.client}</p>
                      <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
                        {study.headlineOutcome}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {study.techStack.slice(0, 4).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300"
                          >
                            {tech}
                          </span>
                        ))}
                        {study.techStack.length > 4 ? (
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            +{study.techStack.length - 4}
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        Read case study
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
