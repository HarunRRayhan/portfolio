// Turns a blog post into a Markdown prompt that a reader can paste into their own AI coding agent.
//
// Pure module: the DOM is only touched inside `htmlToMarkdown`, which runs from a click handler (or a test with a
// DOMParser stand-in), never while a page renders, so it is safe to import from server-rendered pages.

export const SITE_ORIGIN = 'https://harun.dev'

export type AgentPromptPost = {
  title: string
  brief: string
  /** Canonical post URL (not the short /s/ link). Also the base for relative links and images. */
  canonicalUrl: string
  publishedAtHuman?: string | null
  tags?: string[]
  contentHtml: string
}

export const AGENT_PREAMBLE = [
  'You are an AI coding agent. The guide below is published at {url}. Use it to help the developer who pasted it.',
  '',
  'Ground rules:',
  "- Follow the steps for the developer's own project, not for the example in the guide.",
  '- Adapt names, paths, hostnames, regions and versions to their setup instead of copying values blindly. Ask when something is missing.',
  '- Run read-only or dry-run steps first (list, describe, diff, plan) and show what you found before you change anything.',
  "- Never run a destructive or production-changing step (delete, overwrite, deploy, migrate, apply) without the developer's explicit approval.",
  '- Never print or commit secrets, tokens or credentials.',
].join('\n')

const SKIPPED = new Set([
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'video',
  'audio',
  'source',
  'head',
])
const BLOCKS = new Set([
  'p',
  'div',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'main',
  'nav',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'pre',
  'blockquote',
  'table',
  'figure',
  'figcaption',
  'hr',
  'details',
  'summary',
  'dl',
  'dt',
  'dd',
  'fieldset',
  'picture',
])

const ELEMENT = 1
const TEXT = 3

type Ctx = { base: string }

const tagOf = (node: Node): string => (node as Element).tagName.toLowerCase()

const collapse = (text: string): string => text.replace(/\s+/g, ' ')

/** Move leading and trailing spaces outside the markers, because `** bold **` is not bold. */
function wrap(marker: string, content: string): string {
  const trimmed = content.trim()
  if (!trimmed) return content
  const lead = content.startsWith(' ') ? ' ' : ''
  const trail = content.endsWith(' ') ? ' ' : ''
  return `${lead}${marker}${trimmed}${marker}${trail}`
}

function absolute(href: string, base: string): string {
  try {
    return new URL(href, base).href
  } catch {
    return href
  }
}

function inlineCode(text: string): string {
  const flat = collapse(text).trim()
  if (!flat) return ''
  const longest = Math.max(0, ...(flat.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  const pad = flat.startsWith('`') || flat.endsWith('`') ? ' ' : ''
  return `${fence}${pad}${flat}${pad}${fence}`
}

function inline(node: Node, ctx: Ctx): string {
  if (node.nodeType === TEXT) return collapse(node.textContent ?? '')
  if (node.nodeType !== ELEMENT) return ''

  const tag = tagOf(node)
  const el = node as Element
  if (SKIPPED.has(tag) || el.hasAttribute('data-blog-activity')) return ''

  const children = () =>
    Array.from(node.childNodes)
      .map((child) => inline(child, ctx))
      .join('')

  switch (tag) {
    case 'br':
      return '\n'
    case 'strong':
    case 'b':
      return wrap('**', children())
    case 'em':
    case 'i':
      return wrap('*', children())
    case 'del':
    case 's':
    case 'strike':
      return wrap('~~', children())
    case 'code':
    case 'kbd':
    case 'samp':
      return inlineCode(node.textContent ?? '')
    case 'img': {
      const src = el.getAttribute('src')
      if (!src) return ''
      const alt = collapse(el.getAttribute('alt') ?? '')
        .trim()
        .replace(/[[\]]/g, '')
      return `![${alt}](${absolute(src, ctx.base)})`
    }
    case 'a': {
      const href = el.getAttribute('href')?.trim()
      const text = children()
      if (!href || /^javascript:/i.test(href)) return text
      if (!text.trim()) return ''
      return `[${text.trim()}](${absolute(href, ctx.base)})`
    }
    case 'iframe': {
      const src = el.getAttribute('src')
      return src
        ? `[${collapse(el.getAttribute('title') ?? 'Embedded content').trim()}](${absolute(src, ctx.base)})`
        : ''
    }
    default:
      // Unknown or purely presentational element: keep its text. A block inside an inline element is flattened.
      return BLOCKS.has(tag) ? ` ${children()} ` : children()
  }
}

/** Finish a run of inline content: trim it and turn <br> into a Markdown hard break. */
function paragraph(run: string): string {
  return run
    .replace(/[ \t]*\n[ \t]*/g, '  \n')
    .replace(/ {2,}(?!\n)/g, ' ')
    .trim()
}

function inlineChildren(node: Node, ctx: Ctx): string {
  return paragraph(
    Array.from(node.childNodes)
      .map((child) => inline(child, ctx))
      .join(''),
  )
}

function preText(node: Node): string {
  if (node.nodeType === TEXT) return node.textContent ?? ''
  if (node.nodeType !== ELEMENT) return ''
  if (tagOf(node) === 'br') return '\n'
  return Array.from(node.childNodes).map(preText).join('')
}

function codeBlock(pre: Element): string {
  const code = pre.querySelector('code')
  const langSource = [code, pre].find((el) => el && /(?:^|\s)language-([\w+#.-]+)/.test(el.getAttribute('class') ?? ''))
  const lang = langSource
    ? ((langSource.getAttribute('class') ?? '').match(/(?:^|\s)language-([\w+#.-]+)/)?.[1] ?? '')
    : ''
  const text = preText(code ?? pre)
    .replace(/\r\n?/g, '\n')
    .replace(/\n+$/, '')
  const longest = Math.max(2, ...(text.match(/^ {0,3}(`{3,})/gm) ?? []).map((run) => run.trim().length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}${lang}\n${text}\n${fence}`
}

function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces)
  return text
    .split('\n')
    .map((line) => (line ? pad + line : line))
    .join('\n')
}

function list(el: Element, ctx: Ctx): string {
  const ordered = tagOf(el) === 'ol'
  const start = ordered ? Number.parseInt(el.getAttribute('start') ?? '1', 10) || 1 : 1
  const items = Array.from(el.children).filter((child) => tagOf(child) === 'li')
  return items
    .map((item, index) => {
      const marker = ordered ? `${start + index}. ` : '- '
      const parts = blocks(item.childNodes, ctx)
      let body = ''
      parts.forEach((part, partIndex) => {
        const nested = /^(?:- |\d+\. )/.test(part)
        body += partIndex === 0 ? part : `${nested ? '\n' : '\n\n'}${part}`
      })
      return `${marker}${indent(body, marker.length).slice(marker.length)}`
    })
    .join('\n')
}

function table(el: Element, ctx: Ctx): string {
  const rows = Array.from(el.querySelectorAll('tr')).map((row) =>
    Array.from(row.children)
      .filter((cell) => ['th', 'td'].includes(tagOf(cell)))
      .map((cell) =>
        inlineChildren(cell, ctx)
          .replace(/\s*\n\s*/g, ' ')
          .replace(/\|/g, '\\|'),
      ),
  )
  const filled = rows.filter((row) => row.length > 0)
  if (filled.length === 0) return ''
  const width = Math.max(...filled.map((row) => row.length))
  const line = (row: string[]) => `| ${Array.from({ length: width }, (_, i) => row[i] ?? '').join(' | ')} |`
  const [head, ...body] = filled
  return [line(head), `| ${Array(width).fill('---').join(' | ')} |`, ...body.map(line)].join('\n')
}

function block(el: Element, ctx: Ctx): string {
  const tag = tagOf(el)
  if (/^h[1-6]$/.test(tag)) {
    const text = inlineChildren(el, ctx).replace(/\s*\n\s*/g, ' ')
    return text ? `${'#'.repeat(Number(tag[1]))} ${text}` : ''
  }
  switch (tag) {
    case 'p':
    case 'summary':
    case 'dt':
      return inlineChildren(el, ctx)
    case 'pre':
      return codeBlock(el)
    case 'ul':
    case 'ol':
      return list(el, ctx)
    case 'blockquote':
      return blocks(el.childNodes, ctx)
        .join('\n\n')
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n')
    case 'table':
      return table(el, ctx)
    case 'hr':
      return '---'
    case 'figcaption': {
      const text = inlineChildren(el, ctx)
      return text ? wrap('_', text) : ''
    }
    default:
      return blocks(el.childNodes, ctx).join('\n\n')
  }
}

/** Convert child nodes into Markdown blocks. Loose inline content between blocks becomes its own paragraph. */
function blocks(nodes: NodeListOf<ChildNode>, ctx: Ctx): string[] {
  const out: string[] = []
  let run = ''
  const flush = () => {
    const text = paragraph(run)
    if (text) out.push(text)
    run = ''
  }

  for (const node of Array.from(nodes)) {
    if (node.nodeType === ELEMENT) {
      const el = node as Element
      const tag = tagOf(el)
      if (SKIPPED.has(tag) || el.hasAttribute('data-blog-activity')) continue
      if (BLOCKS.has(tag)) {
        flush()
        const text = block(el, ctx)
        if (text) out.push(text)
        continue
      }
    }
    run += inline(node, ctx)
  }
  flush()
  return out
}

/** Convert post HTML to Markdown. Relative links and images are resolved against `base`. Needs a global DOMParser. */
export function htmlToMarkdown(html: string, base: string = SITE_ORIGIN): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return blocks(doc.body.childNodes, { base }).join('\n\n')
}

/** The full text to paste into an AI agent: preamble, the post as Markdown, and a source line. */
export function buildAgentPrompt(post: AgentPromptPost): string {
  const base = (() => {
    try {
      return new URL(post.canonicalUrl).href
    } catch {
      return SITE_ORIGIN
    }
  })()
  const meta = [
    `URL: ${post.canonicalUrl}`,
    post.publishedAtHuman ? `Published: ${post.publishedAtHuman}` : '',
    post.tags && post.tags.length > 0 ? `Tags: ${post.tags.join(', ')}` : '',
  ].filter(Boolean)

  return [
    AGENT_PREAMBLE.replace('{url}', post.canonicalUrl),
    '---',
    `# ${post.title}`,
    meta.join(' | '),
    post.brief.trim(),
    htmlToMarkdown(post.contentHtml, base),
    `Source: ${post.canonicalUrl}`,
  ]
    .filter((part) => part.length > 0)
    .join('\n\n')
    .concat('\n')
}
