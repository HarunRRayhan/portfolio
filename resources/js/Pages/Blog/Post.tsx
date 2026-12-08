'use client'

import { Link, useForm } from '@inertiajs/react'
import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { mountBlogActivities } from '@/Components/BlogActivities/mountBlogActivities'
import Modal from '@/Components/Modal'
import { BlogDiscussion } from '@/Components/BlogDiscussion'
import { SubscribeButton } from '@/Components/SubscribeButton'
import { CopyForAgentsButton } from '@/Components/CopyForAgentsButton'
import { ShareButton } from '@/Components/ShareButton'
import type { AgentPromptPost } from '@/lib/postToMarkdown'
import { toast } from '@/lib/toast'
import { viewCountLabel } from '@/lib/viewCountLabel'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clock3,
  Eye,
  List,
  MessageCircle,
  Share2,
  Sparkles,
  Tag,
} from 'lucide-react'

interface BlogPostTag {
  name: string
  slug: string
}

interface BlogPostSummary {
  title: string
  slug: string
  brief: string
  publishedAtHuman: string
  publishedAtIso: string
  readTimeLabel: string
  reactionCount: number
  responseCount: number
  replyCount: number
  coverImageUrl?: string | null
  coverImageSources?: Array<{ url: string; width: number }>
  coverImageAlt: string
  isDraft: boolean
  draftPreviewUrl?: string | null
  viewCount: number
  tags: BlogPostTag[]
  url: string
  canonicalUrl: string
  shareUrl: string
  sourceUrl: string
}

interface BlogPostHeading {
  id: string
  text: string
  level: number
}

interface BlogPost extends BlogPostSummary {
  contentHtml: string
  headings?: BlogPostHeading[]
}

interface BlogCommentUser {
  id: number
  name: string
  email?: string | null
}

interface BlogCommentNode {
  id: number
  content: string
  createdAtIso: string
  createdAtHuman: string
  parentId: number | null
  user: BlogCommentUser | null
  children: BlogCommentNode[]
}

interface MediumAdmin {
  postUrl: string
  publishedUrl: string | null
  saveUrl: string
}

function MediumAdminPanel({ postUrl, publishedUrl, saveUrl }: MediumAdmin) {
  const [open, setOpen] = useState(false)
  const form = useForm({ url: '' })

  // Medium's importer has no URL parameter, so copy the link first and paste it there.
  const openImporter = () => {
    void navigator.clipboard?.writeText(postUrl)
    window.open('https://medium.com/p/import', '_blank', 'noopener,noreferrer')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
      >
        {publishedUrl ? 'Medium: published' : 'Publish to Medium'}
      </button>
      <Modal show={open} onClose={() => setOpen(false)} maxWidth="lg">
        <div className="space-y-4 p-6 text-sm text-slate-700 dark:text-slate-200">
          <p className="text-base font-semibold text-slate-950 dark:text-white">Medium (admin only)</p>
          {publishedUrl ? (
            <p>
              Published on Medium:{' '}
              <a
                className="font-medium underline underline-offset-4"
                href={publishedUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {publishedUrl}
              </a>
            </p>
          ) : (
            <>
              <p>1. Copies this post's URL and opens Medium's importer. Paste it, import, review, publish.</p>
              <button
                type="button"
                onClick={openImporter}
                className="rounded-full bg-slate-900 px-4 py-2 font-medium text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Copy URL and open Medium import
              </button>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  form.post(saveUrl, { preserveScroll: true, onSuccess: () => form.reset() })
                }}
              >
                <p className="w-full">2. Paste the published Medium story URL, then mark it done.</p>
                <input
                  type="url"
                  required
                  value={form.data.url}
                  onChange={(event) => form.setData('url', event.target.value)}
                  placeholder="https://medium.com/@you/your-story-123"
                  className="min-w-0 flex-1 rounded-full border border-slate-300 dark:border-slate-700 px-4 py-2"
                />
                <button
                  type="submit"
                  disabled={form.processing}
                  className="rounded-full border border-slate-900 px-4 py-2 font-medium"
                >
                  Mark published on Medium
                </button>
              </form>
              {form.errors.url ? <p className="text-red-700 dark:text-red-300">{form.errors.url}</p> : null}
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-500 dark:text-slate-400 underline underline-offset-4"
          >
            Close
          </button>
        </div>
      </Modal>
    </>
  )
}

interface AdjacentPost {
  title: string
  url: string
}

interface BlogPostPageProps {
  publication: {
    title: string
    url: string
    host: string
  }
  post: BlogPost
  relatedPosts: BlogPostSummary[]
  adjacentPosts?: { previous: AdjacentPost | null; next: AdjacentPost | null }
  relatedService?: {
    title: string
    url: string
  } | null
  canonicalUrl: string
  siteUrl: string
  commentCount: number
  comments: BlogCommentNode[]
  mediumAdmin?: MediumAdmin | null
}

function getCodeLanguage(code: HTMLElement): string {
  // Check preserved original language first (set before highlight.js runs)
  if (code.dataset.language) {
    return code.dataset.language.replace(/-/g, ' ')
  }

  const className = code.className || ''
  const match = className.match(/language-([a-z0-9-]+)/i) ?? className.match(/lang-([a-z0-9-]+)/i)

  if (!match?.[1]) {
    return 'code'
  }

  return match[1].replace(/-/g, ' ')
}

async function enhanceCodeBlocks(root: HTMLElement) {
  const blocks = Array.from(root.querySelectorAll('pre'))

  if (blocks.length === 0) {
    return
  }

  const [{ default: hljs }] = await Promise.all([
    import('highlight.js/lib/common'),
    import('highlight.js/styles/github-dark.css'),
  ])

  blocks.forEach((pre) => {
    if (pre.dataset.enhanced === 'true') {
      return
    }

    const code = pre.querySelector('code')
    if (!(code instanceof HTMLElement)) {
      return
    }

    pre.dataset.enhanced = 'true'
    pre.classList.add('m-0', 'overflow-x-auto', 'bg-transparent', 'p-0')
    code.classList.add('bg-transparent', 'p-0')

    // Save original language from HTML before highlight.js replaces it
    const langMatch = code.className.match(/language-([a-z0-9-]+)/i) ?? code.className.match(/lang-([a-z0-9-]+)/i)
    if (langMatch?.[1]) {
      code.dataset.language = langMatch[1]
    }

    try {
      hljs.highlightElement(code)
    } catch (error) {
      console.warn('Code highlighting failed:', error)
    }

    const shell = document.createElement('div')
    shell.className =
      'group relative my-8 overflow-hidden rounded-[1.5rem] border border-slate-700 bg-slate-950 shadow-[0_24px_70px_-34px_rgba(15,23,42,0.75)]'

    const toolbar = document.createElement('div')
    toolbar.className = 'flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3'

    const languageBadge = document.createElement('span')
    languageBadge.className =
      'inline-flex items-center rounded-full bg-white/5 dark:bg-slate-900/5 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-slate-200'
    languageBadge.textContent = getCodeLanguage(code)

    const copyButton = document.createElement('button')
    copyButton.type = 'button'
    copyButton.className =
      'inline-flex items-center gap-2 rounded-full bg-white/10 dark:bg-slate-900/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/15 dark:hover:bg-slate-900/15'
    copyButton.textContent = 'Copy code'

    const resetLabel = copyButton.textContent ?? 'Copy code'
    copyButton.addEventListener('click', async () => {
      const fullSourceText = code.textContent || pre.textContent || ''

      try {
        await navigator.clipboard.writeText(fullSourceText)
        copyButton.textContent = 'Copied'
        copyButton.disabled = true
        window.setTimeout(() => {
          copyButton.textContent = resetLabel
          copyButton.disabled = false
        }, 1400)
      } catch (error) {
        console.warn('Unable to copy code block:', error)
        copyButton.textContent = 'Copy failed'
        window.setTimeout(() => {
          copyButton.textContent = resetLabel
        }, 1400)
      }
    })

    toolbar.append(languageBadge, copyButton)

    if (pre.parentNode) {
      pre.parentNode.insertBefore(shell, pre)
    }

    shell.append(toolbar, pre)
  })
}

// The server puts an empty a.heading-anchor in each heading (styled in app.css). The link works on
// its own; this also copies the section URL. Delegated, so nothing in the article DOM is rewritten.
function copySectionLink(event: MouseEvent<HTMLElement>) {
  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a.heading-anchor')
  if (!link) {
    return
  }

  navigator.clipboard?.writeText(link.href).then(
    () => void toast.success('Section link copied'),
    () => {},
  )
}

function ReadingProgress({ targetId }: { targetId: string }) {
  const barRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const target = document.getElementById(targetId)
    const bar = barRef.current
    if (!target || !bar) {
      return
    }

    let frame = 0
    const update = () => {
      frame = 0
      const rect = target.getBoundingClientRect()
      const distance = rect.height - window.innerHeight
      const progress = distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : rect.top < 0 ? 1 : 0
      bar.style.transform = 'scaleX(' + progress + ')'
    }
    const onScroll = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame !== 0) {
        cancelAnimationFrame(frame)
      }
    }
  }, [targetId])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div
        ref={barRef}
        data-reading-progress
        className="h-full origin-left bg-indigo-500"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}

function AdjacentPosts({ previous, next }: { previous: AdjacentPost | null; next: AdjacentPost | null }) {
  if (!previous && !next) {
    return null
  }

  const card =
    'group flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
  const label =
    'inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400'
  const title =
    'text-base font-semibold leading-6 text-slate-950 underline-offset-4 group-hover:underline dark:text-white'

  return (
    <nav aria-label="More posts" className="mx-auto grid max-w-7xl gap-4 px-4 pb-8 sm:grid-cols-2 sm:px-6 lg:px-8">
      {previous ? (
        <Link href={previous.url} rel="prev" className={card}>
          <span className={label}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous post
          </span>
          <span className={title}>{previous.title}</span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next ? (
        <Link href={next.url} rel="next" className={card + ' sm:items-end sm:text-right'}>
          <span className={label}>
            Next post
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className={title}>{next.title}</span>
        </Link>
      ) : null}
    </nav>
  )
}

function BackToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 1.5)

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) {
    return null
  }

  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      }}
      className="fixed bottom-5 right-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}

function ArticleSections({ headings }: { headings: BlogPostHeading[] }) {
  const sections = headings.filter((heading) => heading.level === 2)

  if (sections.length < 3) {
    return null
  }

  return (
    <nav aria-label="In this article" className="mb-8">
      <details className="group rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-white [&::-webkit-details-marker]:hidden">
          <List className="h-4 w-4" aria-hidden="true" />
          In this article
          <span className="font-normal text-slate-500 dark:text-slate-400">{sections.length} sections</span>
          <ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ol className="space-y-1 border-t border-slate-200 px-4 py-3 text-[0.95rem] leading-6 dark:border-slate-800">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={'#' + section.id}
                className="block rounded py-1 text-slate-700 underline-offset-4 hover:text-slate-950 hover:underline dark:text-slate-300 dark:hover:text-white"
              >
                {section.text}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  )
}

function enhanceContentImages(root: HTMLElement) {
  root.querySelectorAll('img').forEach((img) => {
    if (!img.hasAttribute('loading')) {
      img.loading = 'lazy'
    }
    if (!img.hasAttribute('decoding')) {
      img.decoding = 'async'
    }
  })
}

function enhanceTables(root: HTMLElement) {
  const tables = Array.from(root.querySelectorAll('table'))

  tables.forEach((table) => {
    if (table.dataset.enhanced === 'true') {
      return
    }

    table.dataset.enhanced = 'true'
    table.style.margin = '0'
    table.className = 'w-full min-w-[36rem] border-collapse text-[0.95rem] leading-6 text-slate-700 dark:text-slate-200'

    table.querySelectorAll('th').forEach((th) => {
      th.className =
        'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-left align-top font-semibold text-slate-950 dark:text-white'
    })

    table.querySelectorAll('td').forEach((td) => {
      td.className =
        'border border-slate-200 dark:border-slate-800 px-3.5 py-3 align-top text-slate-700 dark:text-slate-200'
    })

    table.querySelectorAll('tbody tr:nth-child(even)').forEach((tr) => {
      tr.classList.add('bg-slate-50/70', 'dark:bg-slate-950/70')
    })

    const shell = document.createElement('div')
    shell.className =
      'my-8 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm'

    if (table.parentNode) {
      table.parentNode.insertBefore(shell, table)
    }

    shell.append(table)
  })
}

const PILL_BUTTON_CLASS =
  'inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'

export default function BlogPostPage({
  post,
  relatedPosts,
  adjacentPosts,
  relatedService = null,
  canonicalUrl,
  siteUrl,
  commentCount,
  comments,
  mediumAdmin = null,
}: BlogPostPageProps) {
  const contentRef = useRef<HTMLDivElement | null>(null)
  const coverImageUrl = post.coverImageUrl ?? null
  const isDraft = post.isDraft
  const agentPost = useMemo<AgentPromptPost>(
    () => ({
      title: post.title,
      brief: post.brief,
      canonicalUrl: post.canonicalUrl,
      publishedAtHuman: post.publishedAtHuman,
      tags: post.tags.map((tag) => tag.name),
      contentHtml: post.contentHtml,
    }),
    [post.title, post.brief, post.canonicalUrl, post.publishedAtHuman, post.tags, post.contentHtml],
  )
  const relatedRailPosts = relatedPosts.length > 1 ? [...relatedPosts, ...relatedPosts] : relatedPosts

  useEffect(() => {
    if (!contentRef.current) {
      return
    }

    const root = contentRef.current
    void enhanceCodeBlocks(root)
    enhanceTables(root)
    enhanceContentImages(root)

    return mountBlogActivities(root)
  }, [post.slug, post.contentHtml])

  // Track page view
  useEffect(() => {
    if (!isDraft && post.slug) {
      fetch(`/blog/${post.slug}/view`, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' } }).catch(
        () => {},
      )
    }
  }, [post.slug, isDraft])

  return (
    <>
      <ReadingProgress targetId="article" />
      <BackToTop />

      <div className="pt-24">
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <article className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_30px_90px_-55px_rgba(15,23,42,0.45)]">
            {coverImageUrl ? (
              <div className="overflow-hidden rounded-t-[2rem] border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <img
                  src={coverImageUrl}
                  alt={post.coverImageAlt}
                  width={1600}
                  height={840}
                  fetchPriority="high"
                  decoding="async"
                  srcSet={[
                    ...(post.coverImageSources ?? []).map((v) => `${v.url} ${v.width}w`),
                    `${coverImageUrl} 1600w`,
                  ].join(', ')}
                  sizes="(min-width: 1280px) 1280px, 100vw"
                  className="h-[clamp(16rem,42vw,30rem)] w-full object-cover object-top"
                />
              </div>
            ) : (
              <div className="rounded-t-[2rem] border-b border-slate-200 dark:border-slate-800 bg-[linear-gradient(180deg,#0f172a_0%,#111827_100%)] px-6 py-14 text-white sm:px-10 sm:py-16 lg:px-14 lg:py-20">
                <div className="max-w-3xl space-y-5">
                  <p className="inline-flex items-center gap-2 rounded-full bg-white/10 dark:bg-slate-900/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-white/90">
                    <BookOpen className="h-3.5 w-3.5" />
                    Reading mode
                  </p>
                  <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">{post.title}</h1>
                  <p className="max-w-2xl text-lg leading-8 text-white/75 sm:text-xl sm:leading-9">{post.brief}</p>
                </div>
              </div>
            )}

            <div className="px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1.5 text-[0.72rem] tracking-[0.22em] text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Blog article
                </span>
                <span className="text-slate-400">/</span>
                <Link href="/blog" className="transition-colors hover:text-slate-950 dark:hover:text-white">
                  Blog archive
                </Link>
              </div>

              <h1 className="mt-6 max-w-5xl text-4xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl">
                {post.title}
              </h1>

              <p className="mt-5 max-w-4xl text-lg leading-8 text-slate-600 dark:text-slate-300 sm:text-xl sm:leading-9">
                {post.brief}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 font-medium text-slate-700 dark:text-slate-200">
                  <CalendarDays className="h-4 w-4" />
                  {post.publishedAtHuman}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 font-medium text-slate-700 dark:text-slate-200">
                  <Clock3 className="h-4 w-4" />
                  {post.readTimeLabel}
                </span>
                <a
                  href="#comments"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white"
                  aria-label={`${commentCount} comments, jump to comments section`}
                >
                  <MessageCircle className="h-4 w-4" />
                  {commentCount} comments
                </a>
                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 font-medium text-slate-700 dark:text-slate-200">
                  <Eye className="h-4 w-4" />
                  {viewCountLabel(post.viewCount ?? 0)}
                </span>
                <ShareButton
                  url={post.shareUrl}
                  title={post.title}
                  shareTitle={post.title}
                  label={`Share "${post.title}"`}
                  theme="slate"
                  agentPost={agentPost}
                  triggerClassName={PILL_BUTTON_CLASS}
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </ShareButton>
                <CopyForAgentsButton post={agentPost} className={PILL_BUTTON_CLASS} />
              </div>

              <div className="mt-8 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag.slug}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Tag className="h-3 w-3" />
                    {tag.name}
                  </span>
                ))}
              </div>

              {isDraft ? (
                <div className="mt-6 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm leading-7 text-amber-900 dark:text-amber-300">
                  <strong className="font-semibold">Draft preview.</strong> This post is only available through the
                  private draft link and stays out of the index, sitemap, and comments until it is published.
                  {post.draftPreviewUrl ? (
                    <>
                      {' '}
                      Draft link:{' '}
                      <a className="font-semibold underline underline-offset-4" href={post.draftPreviewUrl}>
                        {post.draftPreviewUrl}
                      </a>
                    </>
                  ) : null}
                </div>
              ) : null}

              {isDraft ? null : (
                <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-950 dark:text-white">
                      Do you want to receive these blog updates?
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      One email a week, only when there's a new post.
                    </p>
                  </div>
                  <SubscribeButton source="post-top" label="Subscribe to the newsletter" className="shrink-0" />
                </div>
              )}
            </div>
          </article>
        </section>

        <section id="article" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <article className="overflow-hidden rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <div className="px-6 py-8 md:px-8 lg:px-10">
              <div ref={contentRef} onClick={copySectionLink} className="mx-auto max-w-[78ch]">
                <ArticleSections headings={post.headings ?? []} />
                <div
                  className="blog-content text-[1.05rem] leading-8 text-slate-700 dark:text-slate-200 [&_a]:font-medium [&_a]:text-slate-900 dark:[&_a]:text-white [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-8 [&_blockquote]:rounded-r-2xl [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 dark:[&_blockquote]:border-slate-700 [&_blockquote]:bg-slate-50 dark:[&_blockquote]:bg-slate-950 [&_blockquote]:px-5 [&_blockquote]:py-4 [&_blockquote]:not-italic [&_blockquote]:text-slate-700 dark:[&_blockquote]:text-slate-200 [&_code]:rounded [&_code]:bg-slate-100 dark:[&_code]:bg-slate-800 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.95em] [&_figcaption]:mt-3 [&_figcaption]:text-center [&_figcaption]:text-sm [&_figcaption]:leading-6 [&_figcaption]:text-slate-500 dark:[&_figcaption]:text-slate-400 [&_figure]:my-10 [&_h2]:mt-14 [&_h2]:scroll-mt-28 [&_h3]:scroll-mt-28 [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-slate-950 dark:[&_h2]:text-white [&_h3]:mt-10 [&_h3]:mb-3 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-slate-950 dark:[&_h3]:text-white [&_img]:my-0 [&_img]:w-full [&_img]:rounded-2xl [&_img]:border [&_img]:border-slate-200 dark:[&_img]:border-slate-800 [&_img]:shadow-sm [&_li]:my-2 [&_ol]:my-6 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_p]:my-5 [&_pre]:my-0 [&_pre]:overflow-x-auto [&_pre]:bg-slate-950 [&_pre]:p-4 [&_pre]:text-slate-100 [&_pre]:font-mono [&_pre]:text-[0.95rem] [&_pre]:leading-7 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit [&_pre_code]:whitespace-pre-wrap [&_pre_code]:break-words [&_table]:my-8 [&_table]:w-full [&_table]:min-w-[36rem] [&_table]:border-collapse [&_table]:text-[0.95rem] [&_table]:leading-6 [&_td]:border [&_td]:border-slate-200 dark:[&_td]:border-slate-800 [&_td]:px-3.5 [&_td]:py-3 [&_td]:align-top [&_td]:text-slate-700 dark:[&_td]:text-slate-200 [&_th]:border [&_th]:border-slate-200 dark:[&_th]:border-slate-800 [&_th]:bg-slate-50 dark:[&_th]:bg-slate-950 [&_th]:px-3.5 [&_th]:py-3 [&_th]:text-left [&_th]:align-top [&_th]:font-semibold [&_th]:text-slate-950 dark:[&_th]:text-white [&_ul]:my-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6"
                  dangerouslySetInnerHTML={{ __html: post.contentHtml }}
                />
              </div>
            </div>
          </article>
        </section>

        <AdjacentPosts previous={adjacentPosts?.previous ?? null} next={adjacentPosts?.next ?? null} />

        {mediumAdmin ? <MediumAdminPanel {...mediumAdmin} /> : null}

        <section className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">Get our services</h2>
            <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">
              Want this applied on your product?{' '}
              {relatedService ? (
                <>
                  Start with{' '}
                  <Link
                    href={relatedService.url}
                    className="font-semibold text-slate-950 dark:text-white underline underline-offset-4"
                  >
                    {relatedService.title}
                  </Link>
                  , or browse{' '}
                </>
              ) : (
                'Browse '
              )}
              <Link
                href="/services"
                className="font-semibold text-slate-950 dark:text-white underline underline-offset-4"
              >
                all services
              </Link>
              .
            </p>
            <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">
              Not sure which one fits? Book a consultation and we'll work out the right next step for your setup
              together.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/consultation"
                className="inline-flex items-center rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
              >
                Book a consultation
              </Link>
              <Link
                href="/services"
                className="inline-flex items-center rounded-full border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white transition-colors hover:bg-slate-50 dark:hover:bg-slate-950"
              >
                See all services
              </Link>
            </div>
          </div>
        </section>

        {relatedPosts.length > 0 ? (
          <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm sm:p-8 lg:p-10">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                    Related reading
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    More posts, sliding underneath the article
                  </h2>
                </div>
                <p className="max-w-2xl text-sm leading-7 text-slate-500 dark:text-slate-400">
                  Kept below the post instead of in a sidebar, with a slow continuous motion for a cleaner editorial
                  feel.
                </p>
              </div>

              <div className="mt-6 overflow-hidden rounded-[1.75rem] border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4">
                <div className="related-marquee-track flex w-max gap-4 pr-4">
                  {relatedRailPosts.map((related, index) => (
                    <article
                      key={`${related.slug}-${index}`}
                      className="group w-[min(80vw,21rem)] shrink-0 overflow-hidden rounded-[1.5rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_24px_70px_-34px_rgba(15,23,42,0.35)]"
                    >
                      <Link href={related.url} className="block h-full">
                        <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                          {related.coverImageUrl ? (
                            <img
                              src={related.coverImageUrl}
                              alt={related.coverImageAlt}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full items-end bg-[linear-gradient(135deg,#0f172a_0%,#1f2937_100%)] p-5 text-white">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/70">
                                  Article
                                </p>
                                <p className="mt-2 text-xl font-semibold tracking-tight">{related.title}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="p-5">
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {related.publishedAtHuman}
                          </p>
                          <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-white transition-colors group-hover:text-slate-700 dark:group-hover:text-slate-200">
                            {related.title}
                          </h3>
                          <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                            {related.brief}
                          </p>

                          <div className="mt-4 flex flex-wrap gap-2">
                            {related.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag.slug}
                                className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[0.72rem] font-medium text-slate-600 dark:text-slate-300"
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>

                          <div className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                            Read more
                            <ArrowRight className="h-4 w-4" />
                          </div>
                        </div>
                      </Link>
                    </article>
                  ))}
                </div>
              </div>
            </div>

            <style>{`
                @keyframes related-marquee {
                  0% {
                    transform: translateX(0);
                  }
                  100% {
                    transform: translateX(-50%);
                  }
                }

                .related-marquee-track {
                  animation: related-marquee 44s linear infinite;
                }

                .related-marquee-track:hover {
                  animation-play-state: paused;
                }
              `}</style>
          </section>
        ) : null}

        {!isDraft ? (
          <section id="comments" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <BlogDiscussion slug={post.slug} title={post.title} commentCount={commentCount} comments={comments} />
          </section>
        ) : null}
      </div>
    </>
  )
}
