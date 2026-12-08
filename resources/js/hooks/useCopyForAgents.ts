import { useCallback, useEffect, useRef, useState } from 'react'
import { copyText } from '@/lib/copyText'
import { buildAgentPrompt, type AgentPromptPost } from '@/lib/postToMarkdown'

export type CopyForAgentsStatus = 'idle' | 'copied' | 'failed'

/** Copies a blog post as an AI-agent prompt. The conversion runs inside `copy`, from the click, so nothing here
 *  touches the DOM while a page renders on the server. The status goes back to `idle` after about two seconds. */
export function useCopyForAgents(post: AgentPromptPost | undefined) {
  const [status, setStatus] = useState<CopyForAgentsStatus>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const copy = useCallback(async () => {
    if (!post) return

    let ok = false
    try {
      ok = await copyText(buildAgentPrompt(post))
    } catch {
      ok = false
    }

    if (timer.current) clearTimeout(timer.current)
    setStatus(ok ? 'copied' : 'failed')
    timer.current = setTimeout(() => setStatus('idle'), 2000)
  }, [post])

  return { status, copy }
}

export const COPY_FOR_AGENTS_ANNOUNCEMENT: Record<CopyForAgentsStatus, string> = {
  idle: '',
  copied: 'Post copied to the clipboard for your AI agent.',
  failed: 'Copy failed. Select the article text and copy it by hand.',
}
