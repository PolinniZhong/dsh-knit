import test from 'node:test'
import assert from 'node:assert/strict'

import { makeWorkspace } from './fixture.mjs'
import { startKnitServer } from './http-harness.mjs'

// https://github.com/PolinniZhong/dsh-knit/issues/1
const ROOT = makeWorkspace([
  ['docs/knit.md', '# Knit\n\n相关内容 上下文 会话\n'],
  ['docs/genui.md', '# genui\n\n{"type":"callout","title":"x","content":"y","items":[]}\n'],
])

function userMessage(seq, text) {
  return {
    type: 'user/message',
    seq,
    time: 1000 + seq,
    data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } },
  }
}

function assistantMessage(seq, text) {
  return {
    type: 'assistant/message',
    seq,
    time: 1000 + seq,
    data: { message: { role: 'assistant', content: [{ type: 'text', text }] } },
  }
}

async function keywordsFor(sessionId, events) {
  const session = { header: { cwd: ROOT }, snapshotEvents: () => events }
  const { base, close } = await startKnitServer({ root: ROOT, session, sessionId })
  try {
    const r = await fetch(base + '/api/recent?sessionId=' + sessionId + '&sort=relevance&kind=doc')
    const body = await r.json()
    return body.keywords || []
  } finally {
    await close()
  }
}

test('relevance keywords ignore fenced code blocks in assistant replies (#1)', async () => {
  const fence = String.fromCharCode(96, 96, 96)
  const reply = [
    '这里是关于相关内容和上下文的说明。',
    fence + 'dsh-ui',
    '{"type":"callout","title":"GenUI","content":"...","items":[{"type":"text"}]}',
    fence,
  ].join('\n')
  const keywords = await keywordsFor('s-code', [
    userMessage(1, '我在当前会话打开 Knit，返回的相关内容却是上下文'),
    assistantMessage(2, reply),
  ])
  assert.ok(keywords.length > 0, 'keywords should come from the conversation text')
  for (const bad of ['type', 'callout', 'title', 'content', 'items', 'genui']) {
    assert.ok(!keywords.map((k) => String(k).toLowerCase()).includes(bad), 'unexpected keyword ' + bad + ' in ' + JSON.stringify(keywords))
  }
})

test('assistant prose outside code fences still contributes keywords', async () => {
  const keywords = await keywordsFor('s-prose', [
    userMessage(1, '帮我看看'),
    assistantMessage(2, 'Knit ranks documents by relevance for the sidebar.'),
  ])
  assert.ok(keywords.map((k) => String(k).toLowerCase()).includes('sidebar'), JSON.stringify(keywords))
})
