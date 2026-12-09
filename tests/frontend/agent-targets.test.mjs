import assert from 'node:assert/strict'
import { test } from 'node:test'

const { AGENT_TARGETS, buildAgentOpenPrompt } = await import('../../resources/js/lib/agentTargets.ts')

const POST = { title: 'Block Scanner Traffic: the "easy" way & more', canonicalUrl: 'https://harun.dev/blog/sample-post' }

test('the open prompt points at the canonical URL and carries the ground rules', () => {
  const prompt = buildAgentOpenPrompt(POST)
  assert.ok(prompt.includes('https://harun.dev/blog/sample-post'))
  assert.ok(prompt.includes(POST.title))
  assert.match(prompt, /without my approval/)
  assert.match(prompt, /never print or commit secrets/)
})

test('the prompt stays short enough for a query string', () => {
  assert.ok(encodeURIComponent(buildAgentOpenPrompt(POST)).length < 1500)
})

test('each target opens its chat app with the whole prompt encoded in q', () => {
  const prompt = buildAgentOpenPrompt(POST)
  const hosts = Object.fromEntries(AGENT_TARGETS.map((target) => [target.id, new URL(target.buildUrl(prompt))]))

  assert.deepEqual(Object.keys(hosts), ['claude', 'chatgpt', 'perplexity'])
  assert.equal(hosts.claude.origin + hosts.claude.pathname, 'https://claude.ai/new')
  assert.equal(hosts.chatgpt.origin, 'https://chatgpt.com')
  assert.equal(hosts.perplexity.origin + hosts.perplexity.pathname, 'https://www.perplexity.ai/search')
  for (const url of Object.values(hosts)) assert.equal(url.searchParams.get('q'), prompt)
})
