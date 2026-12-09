/** Chat apps a reader can open this post in. Each one takes the prompt as a query parameter, so the prompt has to
 *  stay short: it points the assistant at the canonical URL instead of carrying the whole article. */
export type AgentTarget = {
  id: 'claude' | 'chatgpt' | 'perplexity'
  label: string
  hint: string
  buildUrl: (prompt: string) => string
}

export const AGENT_TARGETS: readonly AgentTarget[] = [
  {
    id: 'claude',
    label: 'Open in Claude',
    hint: 'New chat with this guide',
    buildUrl: (prompt) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
  },
  {
    id: 'chatgpt',
    label: 'Open in ChatGPT',
    hint: 'New chat with this guide',
    buildUrl: (prompt) => `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
  },
  {
    id: 'perplexity',
    label: 'Open in Perplexity',
    hint: 'New search with this guide',
    buildUrl: (prompt) => `https://www.perplexity.ai/search?q=${encodeURIComponent(prompt)}`,
  },
]

/** The short prompt sent to a chat app: read the post at its canonical URL and apply it to the reader's project. */
export function buildAgentOpenPrompt(post: { title: string; canonicalUrl: string }): string {
  return [
    `Read this guide: ${post.title}`,
    post.canonicalUrl,
    '',
    'Then help me apply it to my own project. Ask me about my setup first, adapt names, paths and versions to it instead of copying the example, run read-only checks before changing anything, never run a destructive or production-changing step without my approval, and never print or commit secrets.',
  ].join('\n')
}
