import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'

// The converter parses with the browser's DOMParser, so give it jsdom's.
globalThis.DOMParser = new JSDOM('').window.DOMParser
const { AGENT_PREAMBLE, buildAgentPrompt, htmlToMarkdown } = await import('../../resources/js/lib/postToMarkdown.ts')

const BASE = 'https://harun.dev/blog/sample-post'
const md = (html) => htmlToMarkdown(html, BASE)

test('headings keep their level and inline marks survive', () => {
  assert.equal(
    md('<h2>Setup &amp; run</h2><p>Use <strong>bold</strong>, <em>italic</em> and <code>npm ci</code>.</p><h3>Next</h3>'),
    '## Setup & run\n\nUse **bold**, *italic* and `npm ci`.\n\n### Next',
  )
})

test('whitespace inside marks moves outside the markers and line breaks become hard breaks', () => {
  assert.equal(md('<p>a <strong> b </strong>c<br>d</p>'), 'a **b** c  \nd')
})

test('nested lists keep their indentation and numbering', () => {
  const html = `<ul><li>One<ul><li>One A</li><li>One B<ol><li>Deep</li></ol></li></ul></li><li>Two</li></ul>
    <ol start="3"><li>Third</li><li>Fourth</li></ol>`
  assert.equal(
    md(html),
    '- One\n  - One A\n  - One B\n    1. Deep\n- Two\n\n3. Third\n4. Fourth',
  )
})

test('list items can hold a paragraph and a code block', () => {
  const html = '<ol><li><p>Run it:</p><pre><code class="language-bash">make test\n</code></pre></li></ol>'
  assert.equal(md(html), '1. Run it:\n\n   ```bash\n   make test\n   ```')
})

test('code blocks take the language from the code element and keep their text verbatim', () => {
  const html = `<pre><code class="language-yaml"><span class="hljs-attr">name</span>: ci

on: push
</code></pre><pre><code>plain &lt;b&gt;</code></pre>`
  assert.equal(md(html), '```yaml\nname: ci\n\non: push\n```\n\n```\nplain <b>\n```')
})

test('a code block that contains a fence gets a longer fence', () => {
  assert.equal(md('<pre><code class="language-md">```js\nx\n```</code></pre>'), '````md\n```js\nx\n```\n````')
})

test('tables become Markdown tables and escape pipes', () => {
  const html = `<table><thead><tr><th>Tool</th><th>Cost</th></tr></thead>
    <tbody><tr><td><code>a|b</code></td><td>Free</td></tr><tr><td>Two</td></tr></tbody></table>`
  assert.equal(md(html), '| Tool | Cost |\n| --- | --- |\n| `a\\|b` | Free |\n| Two |  |')
})

test('relative links and anchors resolve against the post URL, other links are kept', () => {
  const html = `<p><a href="/blog/other">other</a> <a href="#setup">setup</a> <a href="https://example.com/x?a=1">ext</a>
    <a href="mailto:hi@example.com">mail</a> <a href="javascript:alert(1)">bad</a> <a name="x">anchor</a></p>`
  assert.equal(
    md(html),
    '[other](https://harun.dev/blog/other) [setup](https://harun.dev/blog/sample-post#setup) [ext](https://example.com/x?a=1) [mail](mailto:hi@example.com) bad anchor',
  )
})

test('images and figures keep the alt text, an absolute URL and the caption', () => {
  const html = `<p><img src="/blog-assets/x/a.png" alt="Diagram [1]"></p>
    <figure><img src="https://cdn.harun.dev/b.jpg" alt="Chart"><figcaption>Figure <em>1</em>: cost</figcaption></figure>`
  assert.equal(
    md(html),
    '![Diagram 1](https://harun.dev/blog-assets/x/a.png)\n\n![Chart](https://cdn.harun.dev/b.jpg)\n\n_Figure *1*: cost_',
  )
})

test('blockquotes prefix every line, including nested paragraphs and lists', () => {
  assert.equal(md('<blockquote><p>First</p><ul><li>a</li></ul></blockquote>'), '> First\n>\n> - a')
})

test('unknown elements keep their text and scripts, styles and empty figures are dropped', () => {
  const html = `<div><section><custom-tag>Kept</custom-tag> <span>text</span></section></div>
    <script>alert(1)</script><style>p{}</style><div data-blog-activity="load-balancer"></div><hr>`
  assert.equal(md(html), 'Kept text\n\n---')
})

test('the prompt wraps the post with the preamble, a metadata line and a source footer', () => {
  const prompt = buildAgentPrompt({
    title: 'Sample post',
    brief: 'A short brief.',
    canonicalUrl: BASE,
    publishedAtHuman: 'December 8, 2026',
    tags: ['AWS', 'Terraform'],
    contentHtml: '<h2>Step one</h2><p>Run <code>terraform plan</code>. See <a href="/blog/other">this</a>.</p>',
  })

  assert.equal(
    prompt,
    `${AGENT_PREAMBLE.replace('{url}', BASE)}

---

# Sample post

URL: ${BASE} | Published: December 8, 2026 | Tags: AWS, Terraform

A short brief.

## Step one

Run \`terraform plan\`. See [this](https://harun.dev/blog/other).

Source: ${BASE}
`,
  )
  assert.match(prompt, /^You are an AI coding agent\. The guide below is published at https:\/\/harun\.dev\/blog\/sample-post\./)
  for (const rule of ['own project', 'blindly', 'read-only or dry-run', "explicit approval", 'secrets']) {
    assert.ok(prompt.includes(rule), `preamble mentions ${rule}`)
  }
})

test('the prompt leaves out the metadata it does not have', () => {
  const prompt = buildAgentPrompt({ title: 'T', brief: '', canonicalUrl: BASE, contentHtml: '' })
  assert.match(prompt, /# T\n\nURL: https:\/\/harun\.dev\/blog\/sample-post\n\nSource: /)
  assert.ok(!prompt.includes('Tags:') && !prompt.includes('Published:'))
})
