import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createStore, activateAudit, ingestEvents, noteSnapshot, usageFor, snapshotOf,
  snapshotAt, attributeRead, attributeReadFacts, MAX_SNAPSHOTS_PER_SESSION,
} from '../src/host/feedback.js'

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
    totals: { matched: 0, total: Number.isInteger(options.total) ? options.total : 10 },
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

function audited(id) {
  const store = createStore()
  activateAudit(store, id)
  return store
}


test('历史归因：换成新 Context 之后再看，旧读的层与 Epoch 一个字节都不许变', () => {
  const store = audited('s1')
  noteSnapshot(store, 's1', pack({ primary: ['a.md'], supporting: ['b.md'] }), { seq: 10, at: 1000 })
  ingestEvents(store, 's1', readAt('a.md', 20), { root: ROOT })
  noteSnapshot(store, 's1', pack({ topic: 'other', primary: ['c.md'] }), { seq: 40, at: 2000 })

  const usage = usageFor(store, 's1')
  const row = usage.reads.find((r) => r.rel === 'a.md')

  assert.equal(row.firstRead.seq, 21)
  assert.equal(row.firstRead.snapshotSeq, 10)
  assert.equal(row.firstRead.epochId, 1)
  assert.equal(row.firstRead.tier, 'primary')
  assert.equal(row.firstRead.rank, 1)
  assert.equal(row.firstRead.inside, true)

  assert.equal(usage.epochId, 2)
  assert.equal(usage.items.some((item) => item.rel === 'a.md'), false)
  assert.equal(usage.stats.firstReadTier, 'primary')
  assert.equal(usage.stats.firstReadEpoch, 1)
  assert.equal(row.tier, 'primary')
  assert.equal(row.outside, false)
  assert.equal(usage.epochs[0].primary.read, true)
  assert.equal(usage.epochs[1].primary.read, false)
  assert.equal(usage.stats.primaryFollowThrough, false)
  assert.equal(usage.stats.byTier.primary.read, 0)
})

test('当前视图可变、历史视图不可变：换回来也不重算', () => {
  const store = audited('s2')
  noteSnapshot(store, 's2', pack({ primary: ['a.md'] }), { seq: 10, at: 1 })
  ingestEvents(store, 's2', readAt('a.md', 20), { root: ROOT })
  noteSnapshot(store, 's2', pack({ primary: ['b.md'] }), { seq: 40, at: 2 })
  noteSnapshot(store, 's2', pack({ primary: ['a.md'] }), { seq: 60, at: 3 })

  const usage = usageFor(store, 's2')
  const row = usage.reads.find((r) => r.rel === 'a.md')
  assert.equal(row.firstRead.epochId, 1)
  assert.equal(row.firstRead.tier, 'primary')
  assert.equal(usage.epochId, 3)
})


test('持续读：离开上下文之后还读那篇 ⇒ 只记事实，不加解释', () => {
  const store = audited('s3')
  noteSnapshot(store, 's3', pack({ primary: ['a.md'], supporting: ['b.md'] }), { seq: 10, at: 1 })
  noteSnapshot(store, 's3', pack({ supporting: ['b.md'] }), { seq: 20, at: 2 })
  ingestEvents(store, 's3', readAt('a.md', 30), { root: ROOT })

  const usage = usageFor(store, 's3')
  const row = usage.reads.find((r) => r.rel === 'a.md')
  assert.equal(row.firstRead.epochId, 2)
  assert.equal(row.firstRead.inside, false)
  assert.equal(row.firstRead.tier, null)
  assert.equal(row.continuedReadAfterExit, true)
  assert.equal(row.reEntry, false)
  assert.equal(usage.stats.continuedReadsAfterExit, 1)
  assert.equal(usage.stats.reEntries, 0)
  assert.equal(usage.stats.firstReadTier, 'outside')
  assert.equal(usage.epochs[1].continuedReadsAfterExit, 1)
  assert.equal(/不认可|不信任|confidence|score/i.test(JSON.stringify(usage.epochs)), false)
})


test('重新进入：离开 → 又回到包里 → 再读 ⇒ reEntry 与 tierAtRead 都是事实', () => {
  const store = audited('s4')
  noteSnapshot(store, 's4', pack({ primary: ['a.md'] }), { seq: 10, at: 1 })
  noteSnapshot(store, 's4', pack({ primary: ['c.md'] }), { seq: 20, at: 2 })
  noteSnapshot(store, 's4', pack({ primary: ['c.md'], supporting: ['a.md'] }), { seq: 30, at: 3 })
  ingestEvents(store, 's4', readAt('a.md', 40), { root: ROOT })

  const usage = usageFor(store, 's4')
  const row = usage.reads.find((r) => r.rel === 'a.md')
  assert.equal(row.firstRead.epochId, 3)
  assert.equal(row.firstRead.tier, 'supporting')
  assert.equal(row.firstRead.inside, true)
  assert.equal(row.reEntry, true)
  assert.equal(row.continuedReadAfterExit, false)
  assert.equal(usage.stats.reEntries, 1)
  assert.equal(usage.epochs[2].reEntries, 1)
})


test('事实判据：更早的窗口里从来没有过这篇 ⇒ 两个都是 false', () => {
  const snapshots = [
    { ...snapshotOf(pack({ primary: ['a.md'] }), { seq: 10, at: 1 }), epochId: 1 },
    { ...snapshotOf(pack({ primary: ['b.md'] }), { seq: 20, at: 2 }), epochId: 2 },
  ]
  assert.deepEqual(attributeReadFacts(snapshots, 'z.md', 30), { continuedReadAfterExit: false, reEntry: false })
  assert.deepEqual(attributeReadFacts(snapshots, 'a.md', 15), { continuedReadAfterExit: false, reEntry: false })
  assert.deepEqual(attributeReadFacts(snapshots, 'a.md', 5), { continuedReadAfterExit: false, reEntry: false })
  assert.deepEqual(attributeReadFacts(null, 'a.md', 30), { continuedReadAfterExit: false, reEntry: false })
})

test('事实判据：出包那一读算持续读，回到包里那一读算重新进入', () => {
  const snapshots = [
    { ...snapshotOf(pack({ primary: ['a.md'] }), { seq: 10, at: 1 }), epochId: 1 },
    { ...snapshotOf(pack({ primary: ['b.md'] }), { seq: 20, at: 2 }), epochId: 2 },
    { ...snapshotOf(pack({ primary: ['b.md'], related: ['a.md'] }), { seq: 30, at: 3 }), epochId: 3 },
  ]
  assert.deepEqual(attributeReadFacts(snapshots, 'a.md', 25), { continuedReadAfterExit: true, reEntry: false })
  assert.deepEqual(attributeReadFacts(snapshots, 'a.md', 35), { continuedReadAfterExit: false, reEntry: true })
})

test('attributeRead：不在包里也照样给出「当时那份快照」的身份', () => {
  const snapshot = { ...snapshotOf(pack({ primary: ['a.md'] }), { seq: 10, at: 1 }), epochId: 4 }
  assert.deepEqual(attributeRead(snapshot, 'a.md'), {
    snapshotSeq: 10, epochId: 4, tierAtRead: 'primary', rankAtRead: 1, insideAtRead: true,
  })
  assert.deepEqual(attributeRead(snapshot, 'z.md'), {
    snapshotSeq: 10, epochId: 4, tierAtRead: null, rankAtRead: null, insideAtRead: false,
  })
  assert.deepEqual(attributeRead(null, 'a.md'), {
    snapshotSeq: null, epochId: null, tierAtRead: null, rankAtRead: null, insideAtRead: false,
  })
})


test('规则一致：runtime 记下的归因，逐字段等于 snapshotAt() + attributeRead() 现算的结果', () => {
  const store = audited('s5')
  noteSnapshot(store, 's5', pack({ primary: ['a.md'], supporting: ['b.md', 'c.md'] }), { seq: 10, at: 1 })
  noteSnapshot(store, 's5', pack({ supporting: ['b.md'], related: ['a.md'] }), { seq: 30, at: 2 })
  ingestEvents(store, 's5', readAt('a.md', 20), { root: ROOT })
  ingestEvents(store, 's5', readAt('z.md', 40), { root: ROOT })

  const state = store.sessions.get('s5')
  const usage = usageFor(store, 's5')
  assert.equal(usage.reads.length, 2)
  for (const row of usage.reads) {
    const attributed = attributeRead(snapshotAt(state.snapshots, row.firstRead.seq), row.rel)
    assert.deepEqual(
      {
        snapshotSeq: row.firstRead.snapshotSeq,
        epochId: row.firstRead.epochId,
        tierAtRead: row.firstRead.tier,
        rankAtRead: row.firstRead.rank,
        insideAtRead: row.firstRead.inside,
      },
      {
        snapshotSeq: attributed.snapshotSeq,
        epochId: attributed.epochId,
        tierAtRead: attributed.tierAtRead,
        rankAtRead: attributed.rankAtRead,
        insideAtRead: attributed.insideAtRead,
      },
      `${row.rel} 的归因必须是那两个纯函数算出来的`,
    )
  }
})

test('规则一致：同样的输入喂两个 store，逐字段 deepEqual（没有隐藏的当前时刻依赖）', () => {
  const build = (id) => {
    const store = audited(id)
    noteSnapshot(store, id, pack({ primary: ['a.md'] }), { seq: 10, at: 1 })
    ingestEvents(store, id, readAt('a.md', 20), { root: ROOT })
    noteSnapshot(store, id, pack({ primary: ['b.md'] }), { seq: 30, at: 2 })
    ingestEvents(store, id, readAt('a.md', 40), { root: ROOT })
    return usageFor(store, id)
  }
  assert.deepEqual(build('left'), build('right'))
})


test('Epoch 与快照同生共死：同签名不新建，换了内容才 +1，Delta 带 fromEpoch/toEpoch', () => {
  const store = audited('s6')
  noteSnapshot(store, 's6', pack({ primary: ['a.md'] }), { seq: 10, at: 1 })
  noteSnapshot(store, 's6', pack({ primary: ['a.md'] }), { seq: 20, at: 2 })
  let usage = usageFor(store, 's6')
  assert.equal(usage.stats.churn.epochs, 1)
  assert.equal(usage.stats.churn.changes, 0)
  assert.equal(usage.epochs.length, 1)

  noteSnapshot(store, 's6', pack({ primary: ['b.md'] }), { seq: 30, at: 3 })
  usage = usageFor(store, 's6')
  assert.equal(usage.epochId, 2)
  assert.equal(usage.epochs.length, 2)
  assert.equal(usage.stats.churn.epochs, 2)
  assert.equal(usage.stats.churn.changes, 1)
  assert.equal(usage.delta.fromEpoch, 1)
  assert.equal(usage.delta.toEpoch, 2)
})

test('上限：Epoch 明细只留最近 20 份，「换过几次」仍是累计事实', () => {
  const store = audited('s7')
  const total = MAX_SNAPSHOTS_PER_SESSION + 3
  for (let i = 0; i < total; i += 1) {
    noteSnapshot(store, 's7', pack({ primary: [`p${i}.md`] }), { seq: 10 + i, at: 100 + i })
  }
  const usage = usageFor(store, 's7')
  assert.equal(usage.epochs.length, MAX_SNAPSHOTS_PER_SESSION)
  assert.equal(usage.stats.churn.epochs, total)
  assert.equal(usage.stats.churn.changes, total - 1)
  assert.equal(usage.stats.churn.snapshots, total - 1)
  assert.equal(usage.stats.churn.deltas, total - 1)
  assert.equal(usage.epochs[usage.epochs.length - 1].epochId, total)
})

test('还没交过任何包：Epoch 编号为 0，没有快照可配', () => {
  const store = audited('s8')
  ingestEvents(store, 's8', readAt('a.md', 20), { root: ROOT })
  const usage = usageFor(store, 's8')
  const row = usage.reads[0]
  assert.equal(usage.epochId, null)
  assert.equal(usage.epochs.length, 0)
  assert.equal(usage.stats.churn.epochs, 0)
  assert.equal(row.firstRead.snapshotSeq, null)
  assert.equal(row.firstRead.epochId, null)
  assert.equal(row.firstRead.inside, false)
  assert.equal(usage.stats.firstReadTier, 'outside')
})
