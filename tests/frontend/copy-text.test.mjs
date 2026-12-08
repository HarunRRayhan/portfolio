import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { copyText } from '../../resources/js/lib/copyText.ts'

const setGlobal = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })

setGlobal('HTMLElement', class {})

afterEach(() => {
  delete globalThis.navigator
  delete globalThis.document
})

function fakeDocument(execResult) {
  const calls = { appended: 0, removed: 0, copied: 0 }
  const area = {
    style: {},
    setAttribute() {},
    select() {},
    setSelectionRange() {},
    remove: () => calls.removed++,
  }
  setGlobal('document', {
    activeElement: null,
    body: { appendChild: () => calls.appended++ },
    createElement: () => area,
    execCommand: (command) => {
      assert.equal(command, 'copy')
      calls.copied++
      if (execResult instanceof Error) throw execResult
      return execResult
    },
  })
  return calls
}

test('uses the Clipboard API when it works', async () => {
  let written = ''
  setGlobal('navigator', { clipboard: { writeText: async (text) => (written = text) } })
  assert.equal(await copyText('hello'), true)
  assert.equal(written, 'hello')
})

test('falls back to a hidden textarea when the Clipboard API rejects', async () => {
  setGlobal('navigator', { clipboard: { writeText: async () => Promise.reject(new Error('denied')) } })
  const calls = fakeDocument(true)
  assert.equal(await copyText('hello'), true)
  assert.deepEqual(calls, { appended: 1, removed: 1, copied: 1 })
})

test('falls back when there is no Clipboard API (insecure context)', async () => {
  setGlobal('navigator', {})
  const calls = fakeDocument(true)
  assert.equal(await copyText('hello'), true)
  assert.equal(calls.copied, 1)
})

test('reports failure when both paths fail, and cleans up the textarea', async () => {
  setGlobal('navigator', { clipboard: { writeText: async () => Promise.reject(new Error('denied')) } })
  const calls = fakeDocument(false)
  assert.equal(await copyText('hello'), false)
  assert.equal(calls.removed, 1)

  const thrown = fakeDocument(new Error('blocked'))
  assert.equal(await copyText('hello'), false)
  assert.equal(thrown.removed, 1)
})

test('reports failure without a document or navigator', async () => {
  assert.equal(await copyText('hello'), false)
})
