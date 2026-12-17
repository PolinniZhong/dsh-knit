import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { utimesSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stat } from 'node:fs/promises'

import { makeWorkspace } from './fixture.mjs'
import { startKnitServer as startKnitHarness } from './http-harness.mjs'

const PROJECT_ROOT = makeWorkspace([
  ['docs/hub.md', '# hub\n\n见 `docs/notes.md` 与 README.md\n'],
  ['docs/leaf.md', '# leaf\n\n见 [笔记](docs/notes.md)\n'],
  ['x/SKILL.md', '# x 的 skill\n'],
  ['y/SKILL.md', '# y 的 skill\n'],
  ['amb.md', '# amb\n\n见 `SKILL.md`（同名两处，不该产生边）\n'],
])

const startKnitServer = (session, sessionId) => startKnitHarness({ root: PROJECT_ROOT, session, sessionId })

test('HTTP 端到端：媒体列表、/raw 整文件、Range 206、安全拒绝', async () => {
  const { base, close } = await startKnitServer()
  try {
    let r = await fetch(`${base}/api/recent?sessionId=s&kind=media&sort=time`)
    let body = await r.json()
    assert.equal(r.status, 200)
    assert.equal(body.kind, 'media')
    assert.ok(body.docs.some((d) => d.name === 'screenshot.png'))
    assert.ok(body.docs.every((d) => d.kind === 'image' || d.kind === 'video'))
    assert.ok(body.docs.every((d) => !('haystack' in d)), '不泄漏内部 haystack')

    r = await fetch(`${base}/api/recent?sessionId=s&kind=all&sort=time`)
    body = await r.json()
    assert.equal(body.kind, 'all')
    assert.ok(body.docs.some((d) => d.kind === 'md'))
    assert.ok(body.docs.some((d) => d.kind === 'image'))

    r = await fetch(`${base}/api/recent?sessionId=s`)
    body = await r.json()
    assert.equal(body.kind, 'doc')
    assert.ok(body.docs.every((d) => d.kind === 'md'))

    const rel = 'docs/screenshot.png'
    const realSize = (await stat(`${PROJECT_ROOT}/${rel}`)).size
    r = await fetch(`${base}/api/raw?sessionId=s&rel=${encodeURIComponent(rel)}`)
    assert.equal(r.status, 200)
    assert.match(r.headers.get('content-type'), /image\/png/)
    assert.equal(r.headers.get('accept-ranges'), 'bytes')
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.match(r.headers.get('content-security-policy') || '', /default-src 'none'/)
    assert.match(r.headers.get('content-security-policy') || '', /sandbox/)
    assert.equal(Number(r.headers.get('content-length')), realSize)
    assert.equal((await r.arrayBuffer()).byteLength, realSize)

    r = await fetch(`${base}/api/raw?sessionId=s&rel=${encodeURIComponent(rel)}`, {
      headers: { Range: 'bytes=0-99' },
    })
    assert.equal(r.status, 206)
    assert.equal(r.headers.get('content-range'), `bytes 0-99/${realSize}`)
    assert.equal(Number(r.headers.get('content-length')), 100)
    assert.equal((await r.arrayBuffer()).byteLength, 100)

    r = await fetch(`${base}/api/raw?sessionId=s&rel=${encodeURIComponent(rel)}`, {
      headers: { Range: 'bytes=-1000' },
    })
    assert.equal(r.status, 206)
    assert.equal(r.headers.get('content-range'), `bytes ${realSize - 1000}-${realSize - 1}/${realSize}`)
    assert.equal((await r.arrayBuffer()).byteLength, 1000)

    r = await fetch(`${base}/api/raw?sessionId=s&rel=${encodeURIComponent('../../../../etc/passwd')}`)
    body = await r.json()
    assert.equal(r.status, 404)
    assert.equal(body.code, 'knit/outside-workspace')

    r = await fetch(`${base}/api/raw?sessionId=s&rel=${encodeURIComponent('package.json')}`)
    body = await r.json()
    assert.equal(r.status, 404)
    assert.equal(body.code, 'knit/media-only')

    r = await fetch(`${base}/api/recent?sessionId=s`, { method: 'POST' })
    assert.equal(r.status, 405)
  } finally {
    await close()
  }
})

test('HTTP 端到端：/api/links 的引用关系、缺参与越界、不泄漏内部结构', async () => {
  const { base, close } = await startKnitServer()
  try {
    let r = await fetch(`${base}/api/links?sessionId=s&rel=${encodeURIComponent('docs/notes.md')}`)
    let body = await r.json()
    assert.equal(r.status, 200)
    assert.equal(body.ok, true)
    assert.equal(body.rel, 'docs/notes.md')
    assert.equal(body.incomingTotal, 2, 'hub 与 leaf 各一条')
    assert.deepEqual(body.incoming.map((d) => d.rel).sort(), ['docs/hub.md', 'docs/leaf.md'])
    assert.equal(body.outgoingTotal, 0)
    assert.deepEqual(body.outgoing, [])
    assert.ok(body.incoming.every((d) => d.rel && d.title), '每项要有 rel 与 title')

    for (const k of ['out', 'in', 'titles', 'signature', 'parsed', 'skipped', 'haystack']) {
      assert.ok(!(k in body), `不该泄漏 ${k}`)
    }

    r = await fetch(`${base}/api/links?sessionId=s&rel=${encodeURIComponent('docs/hub.md')}`)
    body = await r.json()
    assert.equal(r.status, 200)
    assert.equal(body.outgoingTotal, 2)
    assert.deepEqual(body.outgoing.map((d) => d.rel).sort(), ['README.md', 'docs/notes.md'])
    assert.deepEqual(body.incoming, [])

    r = await fetch(`${base}/api/links?sessionId=s&rel=${encodeURIComponent('x/SKILL.md')}`)
    body = await r.json()
    assert.equal(r.status, 200)
    assert.equal(body.incomingTotal, 0, '歧义 basename 不许产生边')

    r = await fetch(`${base}/api/links?sessionId=s`)
    body = await r.json()
    assert.equal(r.status, 400)
    assert.deepEqual(body, { ok: false, code: 'knit/missing-rel' })

    for (const bad of ['nope.md', '../outside.md', '/etc/passwd.md']) {
      r = await fetch(`${base}/api/links?sessionId=s&rel=${encodeURIComponent(bad)}`)
      body = await r.json()
      assert.equal(r.status, 404, `${bad} 应 404`)
      assert.deepEqual(body, { ok: false, code: 'knit/not-found' })
    }

    r = await fetch(`${base}/api/links?sessionId=s&rel=${encodeURIComponent('docs/notes.md')}`)
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(r.headers.get('cache-control'), 'no-store')
    assert.match(r.headers.get('content-type') || '', /application\/json/)

    r = await fetch(`${base}/api/links?sessionId=s&rel=x.md`, { method: 'POST' })
    assert.equal(r.status, 405)
  } finally {
    await close()
  }
})


test('HTTP 端到端：/api/recent 带 context，且不泄漏装配层的内部输入', async () => {
  const { base, close } = await startKnitServer()
  try {
    let r = await fetch(`${base}/api/recent?sessionId=s&sort=time`)
    let body = await r.json()
    assert.equal(body.context, null, '时间序不该给 Context Pack')

    r = await fetch(`${base}/api/recent?sessionId=s&sort=relevance`)
    body = await r.json()
    assert.equal(body.mode, 'time')
    assert.equal(body.context, null)

    for (const doc of body.docs) {
      for (const forbidden of ['raw', 'matchedTerms', 'strength', 'haystack', 'head']) {
        assert.ok(!(forbidden in doc), `docs 里不该出现 ${forbidden}`)
      }
    }
    assert.ok(!('ranked' in body), '顶层不该出现 ranked')
  } finally {
    await close()
  }
})

test('v0.23「全部」档：/api/recent 给得出 Context Pack，且媒体**不进任何层**', async () => {
  const { base, close } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档，还有 screenshot')]), 's-all',
  )
  try {
    const r = await fetch(`${base}/api/recent?sessionId=s-all&kind=all&sort=relevance&limit=40`)
    const body = await r.json()
    assert.equal(body.mode, 'relevance')
    assert.ok(body.context, '「全部」档必须给包 —— 它现在是「整份包的原样」')
    const tiers = [...body.context.primary, ...body.context.supporting, ...body.context.related]
    assert.ok(body.docs.some((d) => d.rel === 'docs/screenshot.png'), '媒体照旧在载荷里')
    assert.ok(tiers.every((i) => i.kind !== 'image' && i.kind !== 'video'), '媒体不进任何层')
    assert.ok(!tiers.some((i) => i.rel === 'docs/screenshot.png'), '靠文件名命中的媒体也不进层')
    const rm = await fetch(`${base}/api/recent?sessionId=s-all&kind=media&sort=relevance&limit=40`)
    assert.equal((await rm.json()).context, null, '媒体档不给包')
  } finally {
    await close()
  }
})

test('HTTP 端到端：/api/context 返回同一份 Context Model', async () => {
  const { base, close } = await startKnitServer()
  try {
    const r = await fetch(`${base}/api/context?sessionId=s`)
    const body = await r.json()
    assert.equal(r.status, 200)
    assert.equal(body.ok, true)
    assert.deepEqual(body.context.primary, [])
    assert.deepEqual(body.context.supporting, [])
    assert.deepEqual(body.context.related, [])
    assert.deepEqual(
      {
        primary: body.context.totals.primary,
        supporting: body.context.totals.supporting,
        related: body.context.totals.related,
        matched: body.context.totals.matched,
      },
      { primary: 0, supporting: 0, related: 0, matched: 0 },
    )
    assert.ok(body.context.totals.total > 0, `应当报出工作区篇数，实际 ${body.context.totals.total}`)
    assert.deepEqual(body.context.summary, {
      primary: 0,
      supporting: 0,
      related: 0,
      shown: 0,
      matched: 0,
      total: body.context.totals.total,
    })
    assert.equal(body.context.task, '')
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(r.headers.get('cache-control'), 'no-store')
  } finally {
    await close()
  }
})


function sessionWithEvents(events) {
  return { header: { cwd: PROJECT_ROOT }, snapshotEvents: () => events }
}

function userMessage(seq, text) {
  return {
    type: 'user/message',
    seq,
    time: 1000 + seq,
    data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } },
  }
}

function readCall(seq, filePath, callId = `c${seq}`) {
  return {
    type: 'tool/call',
    seq,
    time: 1000 + seq,
    data: { turn: 1, step: 1, callId, name: 'read', arguments: JSON.stringify({ file_path: filePath }) },
  }
}

function toolResult(seq, callId, isError = false) {
  return {
    type: 'tool/result',
    seq,
    time: 1000 + seq,
    sourceEventSeqs: [seq - 1],
    data: {
      turn: 1, step: 1,
      message: {
        role: 'tool',
        source: { kind: 'tool', callId },
        toolCallId: callId,
        content: [{ type: 'text', text: '<path>…</path>' }],
        isError,
        id: `m${seq}`,
      },
    },
  }
}

test('HTTP 端到端：默认不记账，usage=1 开闸，读事件由 session/event 进来', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's1',
  )
  try {
    let body = await (await fetch(`${base}/api/recent?sessionId=s1&sort=relevance`)).json()
    assert.ok(!('usage' in body), '默认不该回传 usage（更不该偷偷记账）')

    body = await (await fetch(`${base}/api/recent?sessionId=s1&sort=relevance&usage=1`)).json()
    assert.ok(body.usage, 'usage=1 应当回传使用情况')
    assert.equal(body.usage.stats.reads, 0, '没有历史可回填时照旧从 0 开始')
    assert.equal(body.usage.at, 0)
    assert.ok(!JSON.stringify(body.usage).includes(PROJECT_ROOT), 'usage 里不许出现绝对路径')

    emit(readCall(2, 'docs/hub.md'))
    emit(toolResult(3, 'c2'))

    body = await (await fetch(`${base}/api/recent?sessionId=s1&sort=relevance`)).json()
    assert.ok(body.usage, '一旦打开，后续请求仍应回传（面板靠它持续刷新）')
    assert.equal(body.usage.stats.reads, 1, '一次成功的 read 应被记成一次使用')
    assert.equal(body.usage.stats.distinct, 1)
    assert.equal(body.usage.stats.firstReadRel, 'docs/hub.md')
    assert.ok(body.usage.at > 0, '交过包之后就有了「上一份」的时间')
    assert.equal(body.usage.stats.primaryFollowThrough, true)
    assert.equal(body.usage.stats.firstReadTier, 'primary')
    assert.equal(body.usage.stats.outside, 0)
    assert.equal(body.usage.epochId, 1)
    assert.equal(body.usage.stats.firstReadEpoch, 1)
    assert.equal(body.usage.stats.churn.epochs, 1)
    assert.equal(body.usage.stats.churn.changes, 0, '一个 Epoch 里反复交同一份包不算「上下文变了」')
  } finally {
    await close()
  }
})

test('HTTP 端到端：记账幂等 —— 同一个事件派发十次，同一次读只算一次', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's2',
  )
  try {
    await fetch(`${base}/api/recent?sessionId=s2&sort=relevance&usage=1`)
    emit(readCall(2, 'docs/hub.md'))
    emit(toolResult(3, 'c2'))
    let last = null
    for (let i = 0; i < 10; i += 1) {
      emit(readCall(2, 'docs/hub.md'))
      emit(toolResult(3, 'c2'))
      last = await (await fetch(`${base}/api/recent?sessionId=s2&sort=relevance`)).json()
    }
    assert.equal(last.usage.stats.reads, 1, '同一个 seq 的事件重复派发不许重复计数')
    assert.equal(last.usage.stats.distinct, 1)
  } finally {
    await close()
  }
})

test('HTTP 端到端：根外的读与失败的工具返回都不计入使用', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's3',
  )
  try {
    await fetch(`${base}/api/recent?sessionId=s3&sort=relevance&usage=1`)
    emit(readCall(2, '/etc/passwd'))
    emit(toolResult(3, 'c2'))
    emit(readCall(4, 'docs/leaf.md'))
    emit(toolResult(5, 'c4', true))
    emit({ type: 'tool/call', seq: 6, time: 1006, data: { turn: 1, step: 1, callId: 'c6', name: 'grep', arguments: JSON.stringify({ pattern: 'hub' }) } })
    emit(toolResult(7, 'c6'))

    const body = await (await fetch(`${base}/api/recent?sessionId=s3&sort=relevance`)).json()
    assert.equal(body.usage.stats.reads, 0, `根外 / 失败 / 非 read 都不算，实际 ${body.usage.stats.reads}`)
    assert.deepEqual(body.usage.stats.outsideReads, [])
  } finally {
    await close()
  }
})

test('HTTP 端到端：畸形事件与未记账会话的事件都不许影响接口（降级）', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's4',
  )
  try {
    emit(readCall(2, 'docs/hub.md'))
    emit(toolResult(3, 'c2'))
    await fetch(`${base}/api/recent?sessionId=s4&sort=relevance&usage=1`)
    emit(null)
    emit({ type: 'tool/result', seq: 5, data: null })
    emit({ type: 'tool/result', seq: 6, data: { message: null } })
    emit({ type: 'tool/call', seq: 7, data: null })
    emit({ type: 42, seq: 8, data: {} })
    emit({ type: 'tool/call', seq: 9, data: { turn: 1, step: 1, callId: 'c9', name: 'read', arguments: '{坏掉的 JSON' } })

    const r = await fetch(`${base}/api/recent?sessionId=s4&sort=relevance`)
    const body = await r.json()
    assert.equal(r.status, 200, '畸形事件不许把列表接口搞成 500')
    assert.ok(Array.isArray(body.docs))
    assert.equal(body.usage.stats.reads, 0, '畸形事件一条都不许被记成使用')
  } finally {
    await close()
  }
})

test('HTTP 端到端：/api/context 也推进快照，但只在已记账的会话里', async () => {
  const { base, close } = await startKnitServer(sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's5')
  try {
    let body = await (await fetch(`${base}/api/context?sessionId=s5`)).json()
    assert.ok(body.ok)
    assert.ok(!('usage' in body), '/api/context 本来就不回传 usage')

    await fetch(`${base}/api/recent?sessionId=s5&sort=relevance&usage=1`)
    await fetch(`${base}/api/context?sessionId=s5`)
    body = await (await fetch(`${base}/api/recent?sessionId=s5&sort=relevance`)).json()
    assert.ok(body.usage, '已记账的会话应当继续回传使用情况')
    assert.ok(body.usage.at > 0, '快照应当已经记下（at 有值）')
    assert.equal(body.usage.stats.churn.snapshots, 0, '一模一样的一份包不许记成「变化」')
    assert.equal(body.usage.stats.churn.epochs, 1, '没换过上下文就只有一个 Epoch')
    assert.equal(body.usage.delta, null, '没有变化就没有 Delta')
  } finally {
    await close()
  }
})


const STATS_KEYS = [
  'byTier', 'churn', 'continuedReadsAfterExit', 'distinct', 'firstReadAt',
  'firstReadEpoch', 'firstReadRel', 'firstReadTier', 'outside', 'outsideReads',
  'primaryFollowThrough', 'primaryRel', 'reEntries', 'reads', 'supportingCoverage',
]

test('HTTP 端到端：usage 顶层多出生命周期 / 最近读取 / 包外明细，stats 形状不变', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's6',
  )
  try {
    await fetch(`${base}/api/recent?sessionId=s6&sort=relevance&usage=1`)
    emit(readCall(2, 'docs/hub.md'))
    emit(toolResult(3, 'c2'))
    emit(readCall(4, 'docs/screenshot.png'))
    emit(toolResult(5, 'c4'))

    const body = await (await fetch(`${base}/api/recent?sessionId=s6&sort=relevance`)).json()
    assert.deepEqual(Object.keys(body.usage.stats).sort(), STATS_KEYS, 'stats 形状是 v0.16 的，一个键都不许加')

    assert.deepEqual(body.usage.lifecycle['docs/hub.md'], {
      status: 'read', count: 1, lastReadAt: 1003,
    })
    assert.equal(body.usage.lifecycle['docs/screenshot.png'].status, 'read')

    assert.deepEqual(body.usage.recentRead, {
      rel: 'docs/screenshot.png', at: 1005, seq: 5, epochId: 1, tier: null, rank: null, inside: false,
    })
    assert.deepEqual(body.usage.outsideDocs, [
      { rel: 'docs/screenshot.png', count: 1, lastReadAt: 1005, seq: 5 },
    ])
    assert.equal(body.usage.latestDelta, null)
    assert.ok(!JSON.stringify(body.usage).includes(PROJECT_ROOT), 'usage 里不许出现绝对路径')
  } finally {
    await close()
  }
})

test('HTTP 端到端：真实改动文件 → 读后已更新；再读一次 → 修改后已重新读取', async () => {
  const { base, close, emit } = await startKnitServer(
    sessionWithEvents([userMessage(1, 'hub 这份文档')]), 's7',
  )
  try {
    await fetch(`${base}/api/recent?sessionId=s7&sort=relevance&usage=1`)
    emit(readCall(2, 'docs/hub.md'))
    emit(toolResult(3, 'c2'))

    let body = await (await fetch(`${base}/api/recent?sessionId=s7&sort=relevance`)).json()
    assert.equal(body.usage.lifecycle['docs/hub.md'].status, 'read', '刚读完就是「已读」')

    const abs = join(PROJECT_ROOT, 'docs/hub.md')
    const later = Date.now() / 1000 + 30
    utimesSync(abs, later, later)

    body = await (await fetch(`${base}/api/recent?sessionId=s7&sort=relevance`)).json()
    assert.equal(
      body.usage.lifecycle['docs/hub.md'].status, 'updated_after_read',
      '上次成功 read 之后文件变过 —— 这只是「变过」，不是「Agent 用的是旧版」',
    )
    assert.equal(body.usage.lifecycle['docs/hub.md'].count, 1, '变化本身不是一次读')

    emit(readCall(4, 'docs/hub.md'))
    emit(toolResult(5, 'c4'))
    body = await (await fetch(`${base}/api/recent?sessionId=s7&sort=relevance`)).json()
    assert.equal(body.usage.lifecycle['docs/hub.md'].status, 'reread_after_update')
    assert.equal(body.usage.lifecycle['docs/hub.md'].count, 2)
    assert.equal(body.usage.stats.reads, 2, '两次成功 read 都算数')
  } finally {
    await close()
  }
})

test('v0.17 修订：面板开晚了也能补记 —— 开闸那一刻回填会话已有的事件', async () => {
  const { base, close } = await startKnitServer(
    sessionWithEvents([
      userMessage(1, 'hub 这份文档'),
      readCall(2, 'docs/hub.md'),
      toolResult(3, 'c2'),
    ]),
    's8',
  )
  try {
    let body = await (await fetch(`${base}/api/recent?sessionId=s8&sort=relevance`)).json()
    assert.ok(!('usage' in body), '默认关：连 usage 键都不该有')

    body = await (await fetch(`${base}/api/recent?sessionId=s8&sort=relevance&usage=1`)).json()
    assert.equal(body.usage.stats.reads, 1, '开闸时回填会话已有的事件')
    assert.equal(body.usage.lifecycle['docs/hub.md'].status, 'read')
    assert.equal(body.usage.lifecycle['docs/hub.md'].count, 1)
    assert.equal(body.usage.stats.firstReadTier, 'primary')
    assert.equal(body.usage.stats.firstReadEpoch, 1)
    assert.equal(body.usage.stats.outside, 0, '不许把包内文档说成包外')
    assert.deepEqual(body.usage.outsideDocs, [])
    assert.equal(body.usage.recentRead.rel, 'docs/hub.md')
    assert.equal(body.usage.recentRead.inside, true)

    body = await (await fetch(`${base}/api/recent?sessionId=s8&sort=relevance&usage=1`)).json()
    assert.equal(body.usage.stats.reads, 1, '一个会话只回填一次')
  } finally {
    await close()
  }
})

test('HTTP 端到端：POST /api/control 只认白名单动作与工作区内的 rel', async () => {
  const root = makeWorkspace([
    ['README.md', '# 样本\n\n含关键词：相关性排序\n'],
    ['docs/hub.md', '# hub\n\n含关键词：相关性排序\n'],
    ['docs/leaf.md', '# leaf\n\n含关键词：相关性排序\n'],
  ])
  const session = { header: { cwd: root }, snapshotEvents: () => [userMessage(1, '请按相关性排序整理这些文档')] }
  const { base, close } = await startKnitServer(session, 'cn')
  const post = (payload) => fetch(`${base}/api/control?sessionId=cn`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  try {
    const before = await (await fetch(`${base}/api/recent?sessionId=cn&sort=relevance&kind=doc`)).json()
    assert.equal(before.mode, 'relevance')
    const pack0 = await (await fetch(`${base}/api/context?sessionId=cn`)).json()
    const inPack = ['primary', 'supporting', 'related']
      .flatMap((tier) => pack0.context[tier]).map((item) => item.rel)
    assert.ok(inPack.length >= 2, '样本工作区该产出至少两条上下文')
    const target = inPack[0]
    const other = inPack[1]

    let r = await fetch(`${base}/api/control?sessionId=cn`)
    assert.equal(r.status, 405, '写路由不认 GET')
    r = await fetch(`${base}/api/recent?sessionId=cn`, { method: 'POST' })
    assert.equal(r.status, 405, '开了 POST 通道不等于放开别的路由')

    r = await post({ action: 'delete', rel: target })
    assert.equal(r.status, 400)
    assert.equal((await r.json()).code, 'knit/bad-request')
    r = await post({ rel: target })
    assert.equal(r.status, 400)
    assert.equal((await r.json()).code, 'knit/bad-request')
    r = await fetch(`${base}/api/control?sessionId=cn`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{ 不是 json',
    })
    assert.equal(r.status, 400, '畸形 body 是 400，不是 500')

    for (const bad of ['../outside.md', '/etc/passwd', '', 'a/../../b.md']) {
      r = await post({ action: 'pin', rel: bad })
      assert.equal(r.status, 400, `rel=${JSON.stringify(bad)} 该被拒`)
      assert.equal((await r.json()).code, 'knit/missing-rel')
    }

    r = await post({ action: 'pin', rel: target })
    assert.equal(r.status, 200)
    let body = await r.json()
    assert.equal(body.ok, true)
    assert.equal(body.changed, true)
    assert.equal(body.persisted, false, '没有 storage 就要说没有，不许假装落盘了')
    assert.deepEqual(body.control.pinned.map((row) => row.rel), [target])

    body = await (await fetch(`${base}/api/recent?sessionId=cn&sort=relevance&kind=doc`)).json()
    assert.deepEqual(body.control.pinned.map((row) => row.rel), [target])
    assert.deepEqual(body.control.excluded, [])
    assert.equal(body.control.skipped, 0)
    assert.equal(body.control.persisted, false)
    const pack = await (await fetch(`${base}/api/context?sessionId=cn`)).json()
    assert.deepEqual(pack.context.pinned.map((item) => item.rel), [target])
    assert.equal(pack.context.pinned[0].provenance, 'manual', '固定项的来源是「用户固定」')
    const tiers = ['primary', 'supporting', 'related'].flatMap((tier) => pack.context[tier])
    assert.equal(tiers.some((item) => item.rel === target), false, '固定项不许同时留在三层里')
    for (const item of tiers) assert.equal(item.provenance, 'retrieval', '没被固定的行来源不变')

    r = await post({ action: 'exclude', rel: other })
    assert.equal(r.status, 200)
    body = await r.json()
    assert.deepEqual(body.control.pinned.map((row) => row.rel), [target],
      '互斥只发生在同一篇上：排除别的文件不许顺手取消固定')
    assert.deepEqual(body.control.excluded.map((row) => row.rel), [other])
    const after = await (await fetch(`${base}/api/recent?sessionId=cn&sort=relevance&kind=doc`)).json()
    assert.equal(after.control.skipped, 1)
    assert.equal(after.docs.some((d) => d.rel === other), false)
    assert.equal(after.total, before.total - 1)

    r = await post({ action: 'restore', rel: other })
    assert.equal(r.status, 200)
    assert.deepEqual((await r.json()).control.excluded, [])
    const back = await (await fetch(`${base}/api/recent?sessionId=cn&sort=relevance&kind=doc`)).json()
    assert.equal(back.control.skipped, 0)
    assert.equal(back.docs.some((d) => d.rel === other), true)
  } finally {
    await close()
  }
})
