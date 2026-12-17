import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createStore, activateAudit, ingestEvents, noteSnapshot, usageFor, usageFrom,
  lifecycleOf, latestReadOf, outsideDocsOf, markBackfilled, isBackfilled,
} from '../src/host/feedback.js'
import { publicUsage } from '../src/host/index.js'

const ROOT = '/w'

function pack(options = {}) {
  const rows = (list) => (list || []).map((rel) => ({ rel }))
  return {
    mode: 'relevance',
    topic: options.topic || 'knit',
    task: options.task || '',
    primary: rows(options.primary),
    supporting: rows(options.supporting),
    related: rows(options.related),
    totals: { total: 10 },
  }
}

function readAt(rel, seq) {
  const callId = `c${seq}`
  return [
    {
      type: 'tool/call',
      seq,
      time: seq,
      data: { turn: 1, step: 1, callId, name: 'read', arguments: JSON.stringify({ file_path: rel }) },
    },
    {
      type: 'tool/result',
      seq: seq + 1,
      time: seq + 1,
      data: { message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError: false } },
    },
  ]
}

function failedRead(rel, seq) {
  const events = readAt(rel, seq)
  events[1].data.message.isError = true
  return events
}

function searchCall(name, seq) {
  const callId = `x${seq}`
  return [
    {
      type: 'tool/call',
      seq,
      time: seq,
      data: {
        turn: 1,
        step: 1,
        callId,
        name,
        arguments: JSON.stringify({ pattern: 'a', file_path: 'a.md', command: 'ls' }),
      },
    },
    {
      type: 'tool/result',
      seq: seq + 1,
      time: seq + 1,
      data: { message: { role: 'tool', toolCallId: callId, source: { kind: 'tool', callId }, isError: false } },
    },
  ]
}

function audited(id) {
  const store = createStore()
  activateAudit(store, id)
  return store
}

function readWith(store, id, rel, seq, mtimeMs, counter) {
  return ingestEvents(store, id, readAt(rel, seq), {
    root: ROOT,
    stat: () => {
      if (counter) counter.statCalls += 1
      return mtimeMs
    },
  })
}

const stateOf = (store, id) => store.sessions.get(id)
const statusOf = (usage, rel) => (usage.lifecycle[rel] || {}).status


test('未读：Context 里有它、但一次成功读都没有 → lifecycle 里根本不出现这篇', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 2000 } })

  assert.equal(usage.lifecycle['a.md'], undefined, '没有读证据就不出现在 lifecycle 里（UI 自行落回未读）')
  assert.deepEqual(usage.lifecycle, {})
  assert.equal(usage.recentRead, null)
})

test('已读：一次成功读 → read、count=1；拿不到当前版本标记也不会多加状态', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)

  const usage = usageFor(store, 's1')
  assert.equal(statusOf(usage, 'a.md'), 'read')
  assert.equal(usage.lifecycle['a.md'].count, 1)
  assert.equal(usage.lifecycle['a.md'].lastReadMtimeMs, 1000)
  assert.equal(usage.lifecycle['a.md'].changedAfterLastRead, false)
  assert.equal(usage.lifecycle['a.md'].rereadAfterChange, false)
  assert.equal(usage.lifecycle['a.md'].lastReadAt, 11, 'lastReadAt 是结果那件事的墙钟')
})

test('读后已更新：读之后当前版本标记变了 → updated_after_read', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 2000 } })
  assert.equal(statusOf(usage, 'a.md'), 'updated_after_read')
  assert.equal(usage.lifecycle['a.md'].changedAfterLastRead, true)
  assert.equal(usage.lifecycle['a.md'].lastReadMtimeMs, 1000, '冻结的是读那一刻看到的标记')
  assert.equal(usage.lifecycle['a.md'].count, 1)
})

test('修改后已重新读取：变化之后又成功读了一次 → reread_after_update、count=2', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  assert.equal(statusOf(usageFor(store, 's1', { mtimes: { 'a.md': 2000 } }), 'a.md'), 'updated_after_read')
  readWith(store, 's1', 'a.md', 20, 2000)

  const usage = usageFor(store, 's1')
  assert.equal(statusOf(usage, 'a.md'), 'reread_after_update')
  assert.equal(usage.lifecycle['a.md'].count, 2)
  assert.equal(usage.lifecycle['a.md'].lastReadMtimeMs, 2000)
  assert.equal(usage.lifecycle['a.md'].rereadAfterChange, true)
})

test('再次变化 → 回到读后已更新（判定优先级是硬顺序）', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  readWith(store, 's1', 'a.md', 20, 2000)

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 3000 } })
  assert.equal(statusOf(usage, 'a.md'), 'updated_after_read', 'changedAfterLastRead 先于 rereadAfterChange')
  assert.equal(usage.lifecycle['a.md'].rereadAfterChange, true, '旧事实仍然留着，只是不再是当前状态')
  assert.equal(usage.lifecycle['a.md'].count, 2)
})

test('同一版本重复读：count +1，不会变成「修改后已重新读取」', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  readWith(store, 's1', 'a.md', 20, 1000)

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 1000 } })
  assert.equal(statusOf(usage, 'a.md'), 'read')
  assert.equal(usage.lifecycle['a.md'].count, 2)
  assert.equal(usage.lifecycle['a.md'].rereadAfterChange, false)
})


test('失败的读不记账，也不影响已有的 lifecycle', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md', 'b.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  ingestEvents(store, 's1', failedRead('b.md', 20), { root: ROOT, stat: () => 5000 })

  const usage = usageFor(store, 's1')
  assert.equal(usage.reads.length, 1, '失败读不产生 entry')
  assert.equal(usage.stats.reads, 1)
  assert.equal(statusOf(usage, 'b.md'), undefined)
  assert.equal(usage.lifecycle['a.md'].lastReadMtimeMs, 1000, '失败读连取样都不该发生')
})

test('grep / glob / bash 都不算读', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  ingestEvents(store, 's1', searchCall('grep', 10), { root: ROOT, stat: () => 1000 })
  ingestEvents(store, 's1', searchCall('glob', 20), { root: ROOT, stat: () => 1000 })
  ingestEvents(store, 's1', searchCall('bash', 30), { root: ROOT, stat: () => 1000 })

  const usage = usageFor(store, 's1')
  assert.equal(usage.reads.length, 0)
  assert.deepEqual(usage.lifecycle, {})
  assert.equal(usage.recentRead, null)
  assert.equal(usage.stats.reads, 0)
})


test('最近读取：按事件 seq 认最近一次，墙钟只用来显示相对时间', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md', 'b.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  readWith(store, 's1', 'b.md', 20, 1000)

  const usage = usageFor(store, 's1')
  assert.equal(usage.recentRead.rel, 'b.md')
  assert.equal(usage.recentRead.seq, 21)
  assert.equal(usage.recentRead.tier, 'primary', '层的归因也是读那一刻冻结的')
  assert.equal(usage.recentRead.rank, 2)
  assert.equal(usage.recentRead.inside, true)

  readWith(store, 's1', 'a.md', 30, 1000)
  const next = usageFor(store, 's1')
  assert.equal(next.recentRead.rel, 'a.md', 'seq 更大者才是最近一次')
  assert.equal(next.recentRead.seq, 31)
})

test('最近读取照实返回包外文档（inside: false），不做任何解释', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'docs/old-plan.md', 10, 1000)

  const usage = usageFor(store, 's1')
  assert.equal(usage.recentRead.rel, 'docs/old-plan.md')
  assert.equal(usage.recentRead.inside, false)
  assert.equal(usage.recentRead.tier, null)
})


test('包外明细：当前包外、且真实成功读取过的文档，按首次读顺序排列', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'docs/old-plan.md', 10, 1000)
  readWith(store, 's1', 'docs/test-case.md', 20, 1000)
  readWith(store, 's1', 'docs/old-plan.md', 30, 1000)
  readWith(store, 's1', 'a.md', 40, 1000)

  const usage = usageFor(store, 's1')
  assert.deepEqual(usage.outsideDocs.map((row) => row.rel), ['docs/old-plan.md', 'docs/test-case.md'])
  assert.equal(usage.outsideDocs[0].count, 2, '明细行要能显示「已读 ×N」')
  assert.equal(usage.outsideDocs[1].count, 1)
  assert.equal(usage.outsideDocs[0].seq, 11, 'seq 是首次读那件事的 seq（排序依据）')
  assert.equal(usage.outsideDocs[0].lastReadAt, 31)
  assert.ok(!usage.outsideDocs.some((row) => row.rel === 'a.md'), '包内的读不算包外')
})

test('两个「包外」口径必须都留着：历史层不漂移，当前层随包变', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'] }), { seq: 10, at: 1000 })
  readWith(store, 's1', 'a.md', 20, 1000)
  noteSnapshot(store, 's1', pack({ topic: 'other', primary: ['c.md'] }), { seq: 40, at: 2000 })

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 1000 } })
  const row = usage.reads.find((item) => item.rel === 'a.md')
  assert.equal(row.firstRead.epochId, 1, '历史归因冻结在 Epoch 1')
  assert.equal(row.firstRead.tier, 'primary')
  assert.equal(row.firstRead.rank, 1)
  assert.equal(row.firstRead.inside, true)
  assert.equal(row.tier, 'primary', '兼容别名也是首次读的层')
  assert.equal(usage.stats.firstReadTier, 'primary')

  assert.equal(usage.stats.outside, 0, 'v0.16 口径：读发生在当时的包内 → 不算包外')
  assert.deepEqual(usage.stats.outsideReads, [])
  assert.deepEqual(usage.outsideDocs.map((item) => item.rel), ['a.md'], 'v0.17 口径：当前包外、被读过')
})


test('最近一次 Delta 只取最后一条，且与 delta 同引用（不新建 Delta Store）', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'], related: ['c.md'] }), { seq: 1, at: 1 })
  noteSnapshot(store, 's1', pack({ primary: ['b.md'], supporting: ['c.md'] }), { seq: 2, at: 2 })
  noteSnapshot(store, 's1', pack({ primary: ['b.md'], related: ['d.md'] }), { seq: 3, at: 3 })

  const state = stateOf(store, 's1')
  const usage = usageFor(store, 's1')
  assert.equal(usage.latestDelta, usage.delta, '同一个对象的两个引用')
  assert.equal(usage.latestDelta, state.deltas[state.deltas.length - 1])
  assert.deepEqual(usage.latestDelta.appeared.map((item) => item.rel), ['d.md'])
  assert.deepEqual(usage.latestDelta.disappeared.map((item) => item.rel), ['c.md'])
  assert.deepEqual(usage.latestDelta.moved, [])
  assert.equal(usage.latestDelta.fromEpoch, 2)
  assert.equal(usage.latestDelta.toEpoch, 3)
  assert.equal(usage.stats.churn.changes, 2, '三份包 = 两次变化')
  assert.equal(usageFrom(state).latestDelta, state.deltas[state.deltas.length - 1], '纯投影：再算一次还是同一条')
})

test('没有交过第二份包时 latestDelta 是 null（不编造变化）', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  const usage = usageFor(store, 's1')
  assert.equal(usage.delta, null)
  assert.equal(usage.latestDelta, null)
})


test('同一事件重复派发：count 只 +1，版本标记也只取一次样', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  const counter = { statCalls: 0 }
  const events = readAt('a.md', 10)
  ingestEvents(store, 's1', events, { root: ROOT, stat: () => { counter.statCalls += 1; return 1000 } })
  ingestEvents(store, 's1', events, { root: ROOT, stat: () => { counter.statCalls += 1; return 9999 } })

  const usage = usageFor(store, 's1')
  assert.equal(usage.reads.length, 1)
  assert.equal(usage.reads[0].count, 1)
  assert.equal(usage.stats.reads, 1)
  assert.equal(counter.statCalls, 1, '重复派发不重复取样')
  assert.equal(usage.lifecycle['a.md'].lastReadMtimeMs, 1000, '第二次投喂不许改写冻结的标记')
})

test('不传 mtimes 时永远不出现 updated_after_read（拿不到证据就不说）', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)

  const usage = usageFor(store, 's1')
  assert.equal(statusOf(usage, 'a.md'), 'read')
  assert.equal(usage.lifecycle['a.md'].changedAfterLastRead, false)
  assert.ok(!JSON.stringify(usage.lifecycle).includes('updated_after_read'))
  const empty = usageFrom(stateOf(store, 's1'))
  assert.deepEqual(empty.outsideDocs, [])
  assert.equal(empty.latestDelta, null)
  assert.equal(Object.keys(empty.lifecycle).length, 1)
})

test('stats 键集冻结（v0.16 的 15 个，一个不多一个不少）', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'], related: ['c.md'] }), { seq: 1, at: 1 })
  const usage = usageFrom(stateOf(store, 's1'))
  assert.deepEqual(Object.keys(usage.stats).sort(), [
    'byTier', 'churn', 'continuedReadsAfterExit', 'distinct', 'firstReadAt', 'firstReadEpoch',
    'firstReadRel', 'firstReadTier', 'outside', 'outsideReads', 'primaryFollowThrough',
    'primaryRel', 'reEntries', 'reads', 'supportingCoverage',
  ])
  assert.deepEqual(
    Object.keys(usage).filter((key) => ['lifecycle', 'recentRead', 'outsideDocs', 'latestDelta'].includes(key)).sort(),
    ['latestDelta', 'lifecycle', 'outsideDocs', 'recentRead'],
  )
})

test('确定性：同样的输入喂两个 store，逐字段 deepEqual', () => {
  const build = () => {
    const store = audited('s1')
    noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'] }), { seq: 1, at: 1 })
    readWith(store, 's1', 'a.md', 10, 1000)
    readWith(store, 's1', 'docs/outside.md', 20, 1000)
    return usageFor(store, 's1', { mtimes: { 'a.md': 2000, 'docs/outside.md': 1000 } })
  }
  assert.deepEqual(build(), build())
})


test('畸形输入不抛：lifecycleOf / latestReadOf / outsideDocsOf 的兜底', () => {
  assert.equal(lifecycleOf(null).status, 'unread')
  assert.equal(lifecycleOf(undefined, 100).status, 'unread')
  assert.equal(lifecycleOf({ count: 'x' }, 100).status, 'unread')
  assert.equal(lifecycleOf({ count: 2, lastReadMtimeMs: null, rereadAfterChange: true }, 500).status,
    'reread_after_update', '没有「上次读到的标记」就不做变化判断')
  assert.equal(lifecycleOf({ count: 2, lastReadMtimeMs: 1000, rereadAfterChange: false }, Number.NaN).status,
    'read', '当前标记缺失/非有限 → 不做变化判断')
  assert.equal(latestReadOf(null), null)
  assert.equal(latestReadOf([]), null)
  assert.deepEqual(outsideDocsOf(null, null), [])
  assert.deepEqual(outsideDocsOf([{ rel: 'a.md', count: 0, firstRead: { seq: 1 }, lastRead: { at: 1 } }], []), [],
    'count 为 0 的 entry 不算读过')
})

test('publicUsage：lifecycle 按 rels 裁剪、outsideDocs 按 limit 截断，四个新键都在', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md', 'b.md'] }), { seq: 1, at: 1 })
  readWith(store, 's1', 'a.md', 10, 1000)
  readWith(store, 's1', 'c.md', 20, 1000)

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 2000, 'c.md': 1000 } })
  const wire = publicUsage(usage, 20, new Set(['a.md']))
  assert.deepEqual(Object.keys(wire.lifecycle), ['a.md'], '只发真正会渲染的那些行')
  assert.equal(wire.lifecycle['a.md'].status, 'updated_after_read')
  assert.deepEqual(Object.keys(wire.lifecycle['a.md']).sort(), ['count', 'lastReadAt', 'status'],
    '线路上的每条只带 UI 要的三个字段（中文文案不进数据层）')
  assert.deepEqual(wire.outsideDocs.map((row) => row.rel), ['c.md'])
  assert.equal(wire.recentRead.rel, 'c.md')
  assert.equal(wire.latestDelta, wire.delta)
  assert.deepEqual(Object.keys(wire.stats).sort(), Object.keys(usage.stats).sort(), 'stats 键集一个字不动')

  const full = publicUsage(usage, 20, null)
  assert.deepEqual(Object.keys(full.lifecycle).sort(), ['a.md', 'c.md'], 'rels 省略时不裁剪')
  assert.equal(publicUsage(usage, 1).outsideDocs.length, 1, 'outsideDocs 按 limit 截断')
  assert.equal(publicUsage(null), null)
})


test('回填：补记的读归到「我们已知最早的那份包」，不是包外', () => {
  const store = audited('s1')
  assert.equal(isBackfilled(store, 's1'), false)
  assert.equal(markBackfilled(store, 's1'), true)
  assert.equal(isBackfilled(store, 's1'), true)
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { at: 5000 })
  assert.equal(stateOf(store, 's1').snapshots[0].seq, -1, '第一份快照必须在会话开头')
  ingestEvents(store, 's1', readAt('a.md', 10), { root: ROOT, stat: () => 1000 })

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 1000 } })
  assert.equal(usage.stats.reads, 1)
  assert.equal(usage.lifecycle['a.md'].status, 'read')
  assert.equal(usage.stats.firstReadTier, 'primary', '补记的读按第一份包归因')
  assert.equal(usage.stats.firstReadEpoch, 1)
  assert.equal(usage.stats.outside, 0, '说它是包外就是假话')
  assert.deepEqual(usage.outsideDocs, [])
  assert.equal(usage.recentRead.rel, 'a.md')
  assert.equal(usage.recentRead.inside, true)
})

test('没有回填的会话照旧：第一份包之前的读算包外（v0.16 行为一字不动）', () => {
  const store = audited('s1')
  ingestEvents(store, 's1', readAt('a.md', 10), { root: ROOT, stat: () => 1000 })
  noteSnapshot(store, 's1', pack({ primary: ['a.md'] }), { at: 5000 })

  const usage = usageFor(store, 's1', { mtimes: { 'a.md': 1000 } })
  assert.equal(usage.stats.reads, 1, '读照样记下来')
  assert.equal(usage.stats.outside, 1, '只是口径不同：没有它当时在包里的证据')
  assert.equal(usage.stats.firstReadTier, 'outside', '没有回填就没有可归的包，宁可说包外')
  assert.deepEqual(usage.outsideDocs, [], '历史归因是包外，但当前包里有它 ⇒ 不算缺口')
})

test('回填只影响第一份快照：第二份起照旧按事件水位归因（历史归因不漂移）', () => {
  const store = audited('s2')
  markBackfilled(store, 's2')
  noteSnapshot(store, 's2', pack({ primary: ['a.md'] }), { at: 1 })   // 第一份：seq = -1（会话开头）
  ingestEvents(store, 's2', readAt('a.md', 10), { root: ROOT, stat: () => 1000 })
  noteSnapshot(store, 's2', pack({ related: ['a.md'] }), { at: 2 })   // 第二份：seq = 当时的水位
  ingestEvents(store, 's2', readAt('a.md', 30), { root: ROOT, stat: () => 1000 })

  const state = stateOf(store, 's2')
  assert.equal(state.reads.get('a.md').count, 2)
  assert.equal(state.reads.get('a.md').firstRead.tier, 'primary', '补记那次按第一份包')
  assert.equal(state.reads.get('a.md').lastRead.tier, 'related', '后来那次按第二份包')
  assert.equal(state.reads.get('a.md').lastRead.epochId, 2, '归因钉在读的那一刻的 Epoch')

  const usage = usageFor(store, 's2', { mtimes: { 'a.md': 1000 } })
  assert.equal(usage.lifecycle['a.md'].status, 'read')
  assert.equal(usage.stats.firstReadTier, 'primary', '冻结的归因不因后来的上下文变化而重算')
})

test('回填与订阅幂等：同一个事件先被回填、再从订阅派发一次，count 只 +1', () => {
  const store = audited('s3')
  const events = readAt('a.md', 10)
  ingestEvents(store, 's3', events, { root: ROOT, stat: () => 1000 })   // 回填
  markBackfilled(store, 's3')
  noteSnapshot(store, 's3', pack({ primary: ['a.md'] }), { at: 1 })
  for (const event of events) {
    ingestEvents(store, 's3', [event], { root: ROOT, stat: () => 1000 })
  }

  const state = stateOf(store, 's3')
  assert.equal(state.reads.get('a.md').count, 1, '同一次读只算一次')
  assert.equal(usageFor(store, 's3', { mtimes: { 'a.md': 1000 } }).stats.reads, 1)
})
