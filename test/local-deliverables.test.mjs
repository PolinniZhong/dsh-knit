import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { deliverablesFromEvent, createDeliverableStore } from '../src/host/deliverables.js'
import { resetDeliverables } from '../src/host/index.js'
import { startKnitServer } from './http-harness.mjs'
function presented(files, { time = 1000, seq = 1, turn = 1, callId = 'c1' } = {}) {
  return { type: 'deliverables/presented', time, seq, data: { turn, callId, files } }
}

test('Local · 纯层：只认清楚写下来的 present 交付，不猜工具参数，不越过工作区', () => {
  const event = presented([
    { path: '/w/report.html', description: '最终报告' },
    { path: '/w/docs/方案.docx', desc: '真实事件兼容的 desc 字段' },
    { path: 'relative/note.md' },
    { path: '/elsewhere/secret.txt' },
    { path: '../w-other/file.md' },
    { path: '/w/missing-description.md' },
    { path: '' }, null, { description: 'no path' },
  ], { turn: 4, callId: 'call-4' })
  const got = deliverablesFromEvent(event, '/w')
  assert.deepEqual(got.map((item) => item.rel), ['report.html', 'docs/方案.docx', 'relative/note.md', 'missing-description.md'])
  assert.equal(got[0].description, '最终报告')
  assert.equal(got[1].description, '真实事件兼容的 desc 字段')
  assert.equal(got[0].turn, 4)
  assert.equal(got[0].callId, 'call-4')

  for (const type of ['tool/call', 'tool/result', 'deliverables/not-presented', 'assistant/message']) {
    assert.deepEqual(deliverablesFromEvent({ type, time: 1, seq: 2, data: event.data }, '/w'), [])
  }
  assert.deepEqual(deliverablesFromEvent(null, '/w'), [])
  assert.deepEqual(deliverablesFromEvent(event, ''), [])
})

test('Local · 纯层：同一路径重交取最新描述；会话与条目都有上限', () => {
  const store = createDeliverableStore({ maxSessions: 1, maxPerSession: 2 })
  store.note('s1', presented([{ path: '/w/a.html', description: 'v1' }], { seq: 10, time: 10 }), '/w')
  store.note('s1', presented([{ path: '/w/b.md' }], { seq: 11, time: 11 }), '/w')
  assert.deepEqual(store.list('s1').map((x) => x.rel), ['a.html', 'b.md'])
  store.note('s1', presented([{ path: '/w/a.html', description: 'v2' }], { seq: 12, time: 12 }), '/w')
  assert.deepEqual(store.list('s1').map((x) => [x.rel, x.description]), [['b.md', ''], ['a.html', 'v2']])
  store.note('s1', presented([{ path: '/w/a.html', description: 'stale' }], { seq: 9, time: 9 }), '/w')
  assert.equal(store.get('s1', 'a.html').description, 'v2', '晚到的旧回填不能覆盖新交付')
  store.note('s1', presented([{ path: '/w/c.txt' }], { seq: 13, time: 13 }), '/w')
  assert.deepEqual(store.list('s1').map((x) => x.rel), ['a.html', 'c.txt'])
  store.note('s2', presented([{ path: '/w/x.md' }], { seq: 1, time: 1 }), '/w')
  assert.deepEqual(store.list('s1'), [])
  assert.deepEqual(store.list('s2').map((x) => x.rel), ['x.md'])
})

test('Local · HTTP：按 sessionId 只列 present 记录；缺失/外部路径不出现；live 事件即时更新', async () => {
  resetDeliverables()
  const root = await mkdtemp(join(tmpdir(), 'knit-local-http-'))
  try {
    await mkdir(join(root, 'docs'), { recursive: true })
    await writeFile(join(root, 'report.html'), '<!doctype html><h1>report</h1>')
    await writeFile(join(root, 'docs', 'summary.md'), '# summary')
    await writeFile(join(root, '方案.docx'), Buffer.from('fake-office-bytes'))
    const events = [
      presented([{ path: join(root, 'report.html'), description: '最终报告' }, { path: join(root, 'docs', 'gone.md') }, { path: '/etc/outside.md' }], { time: 100, seq: 1, turn: 1 }),
      presented([{ path: join(root, 'docs', 'summary.md') }], { time: 200, seq: 2, turn: 2 }),
      presented([{ path: join(root, '方案.docx'), description: 'Word 交付' }], { time: 300, seq: 3, turn: 3 }),
    ]
    const session = { header: { cwd: root, id: 's-local' }, snapshotEvents: () => events }
    const server = await startKnitServer({ root, session, sessionId: 's-local' })
    try {
      let res = await fetch(server.base + '/api/local?sessionId=s-local&limit=50')
      let data = await res.json()
      assert.equal(res.status, 200)
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(data.ok, true)
      assert.equal(data.scope, 'local')
      assert.equal(data.sessionId, 's-local')
      assert.deepEqual(data.docs.map((d) => d.rel), ['方案.docx', 'docs/summary.md', 'report.html'])
      assert.equal(data.docs[0].description, 'Word 交付')
      assert.equal(data.docs[1].description, '')
      assert.equal(data.docs[2].description, '最终报告')
      assert.equal(data.docs[2].kind, 'code')
      assert.equal(data.docs[0].previewableByKnit, false, 'Word 仍可列在 Local，由原生预览直接打开')
      assert.equal(data.total, 3)
      assert.ok(data.docs.every((d) => !('haystack' in d)))

      server.emit(presented([{ path: join(root, 'docs', 'new.md'), description: 'later' }], { time: 400, seq: 4, turn: 4 }))
      await writeFile(join(root, 'docs', 'new.md'), '# new')
      res = await fetch(server.base + '/api/local?sessionId=s-local&limit=1')
      data = await res.json()
      assert.equal(data.total, 4)
      assert.equal(data.docs.length, 1)
      assert.equal(data.truncated, true)
      assert.equal(data.docs[0].rel, 'docs/new.md')

      const post = await fetch(server.base + '/api/local?sessionId=s-local', { method: 'POST' })
      assert.equal(post.status, 405)
    } finally {
      await server.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
    resetDeliverables()
  }
})
