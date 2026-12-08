import { Bot, Check, TriangleAlert } from 'lucide-react'
import { COPY_FOR_AGENTS_ANNOUNCEMENT, useCopyForAgents } from '@/hooks/useCopyForAgents'
import type { AgentPromptPost } from '@/lib/postToMarkdown'

const LABEL = { idle: 'Copy for AI agents', copied: 'Copied', failed: 'Copy failed' } as const

/** Pill button that copies the post as a ready-to-paste prompt for an AI coding agent. */
export function CopyForAgentsButton({ post, className = '' }: { post: AgentPromptPost; className?: string }) {
  const { status, copy } = useCopyForAgents(post)
  const Icon = status === 'copied' ? Check : status === 'failed' ? TriangleAlert : Bot

  return (
    <>
      <button type="button" onClick={copy} className={className}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {LABEL[status]}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {COPY_FOR_AGENTS_ANNOUNCEMENT[status]}
      </span>
    </>
  )
}
