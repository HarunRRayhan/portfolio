import { Bot, Check, ChevronDown, Copy, ExternalLink, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { COPY_FOR_AGENTS_ANNOUNCEMENT, useCopyForAgents } from '@/hooks/useCopyForAgents'
import { AGENT_TARGETS, buildAgentOpenPrompt } from '@/lib/agentTargets'
import type { AgentPromptPost } from '@/lib/postToMarkdown'

const ITEM_CLASS =
  'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:bg-slate-100 dark:focus-visible:bg-slate-800 focus-visible:outline-none'

/** "For AI agents" dropdown: open the post in Claude, ChatGPT or Perplexity, or copy the full instructions. */
export function AgentMenuButton({ post, className = '' }: { post: AgentPromptPost; className?: string }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const { status, copy } = useCopyForAgents(post)
  const prompt = buildAgentOpenPrompt(post)

  const close = useCallback((returnFocus = false) => {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }, [])

  // The menu hangs from the trigger's left edge. On a phone the trigger can sit far enough right that the menu
  // would run off the screen, so slide it back inside the viewport (16px margin). Nothing to do on the server:
  // the menu only exists after a click.
  useLayoutEffect(() => {
    if (!open) return

    const fit = () => {
      const menu = menuRef.current
      const root = rootRef.current
      if (!menu || !root) return
      const left = root.getBoundingClientRect().left
      const room = document.documentElement.clientWidth
      const shift = Math.max(16 - left, Math.min(0, room - 16 - (left + menu.offsetWidth)))
      menu.style.transform = shift === 0 ? '' : `translateX(${Math.round(shift)}px)`
    }

    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [open])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close(true)
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

      const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
      if (items.length === 0) return
      event.preventDefault()
      const current = items.indexOf(document.activeElement as HTMLElement)
      const next =
        event.key === 'ArrowDown' ? (current + 1) % items.length : (current - 1 + items.length) % items.length
      items[next]?.focus()
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [close, open])

  const CopyIcon = status === 'copied' ? Check : status === 'failed' ? TriangleAlert : Copy

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={className}
      >
        <Bot className="h-4 w-4" aria-hidden="true" />
        For AI agents
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="For AI agents"
          className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 text-left shadow-xl"
        >
          {AGENT_TARGETS.map((target) => (
            <a
              key={target.id}
              role="menuitem"
              href={target.buildUrl(prompt)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => close()}
              className={ITEM_CLASS}
            >
              <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                <span className="block font-medium text-slate-950 dark:text-white">{target.label}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{target.hint}</span>
              </span>
            </a>
          ))}
          <div className="my-1 border-t border-slate-200 dark:border-slate-800" aria-hidden="true" />
          <button type="button" role="menuitem" onClick={copy} className={ITEM_CLASS}>
            <CopyIcon
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                status === 'copied' ? 'text-emerald-500' : status === 'failed' ? 'text-red-500' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>
              <span className="block font-medium text-slate-950 dark:text-white">
                {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : 'Copy for AI agents'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Full instructions and the article as Markdown
              </span>
            </span>
          </button>
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {COPY_FOR_AGENTS_ANNOUNCEMENT[status]}
      </span>
    </div>
  )
}
