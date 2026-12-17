
import test from 'node:test'
import assert from 'node:assert/strict'

import { makeWorkspace } from './fixture.mjs'
import { createSemanticEngine, SEM_EMBED_PER_PASS } from '../src/host/semantic.js'
import {
  WARMUP_PASSES, recallAt, mrr, unrelatedRateAt,
  runPath, countingFetch, probeProvider, providerFromEnv,
} from './retrieval-eval.mjs'
import { FAKE_PROVIDER, QUERIES, corpusFiles, createFakeFetch } from './retrieval-corpus.mjs'

const root = makeWorkspace(corpusFiles())

const stripSemantic = (payload) => {
  const { semantic, sessionId, ...rest } = payload
  void semantic
  void sessionId
  return JSON.stringify(rest)
}

const L = await runPath({ root, retrieval: 'lexical', engine: null, label: 'L' })

const h0Fetch = countingFetch(createFakeFetch())
const h0Engine = createSemanticEngine({ store: null, fetchImpl: h0Fetch })
await h0Engine.configure(FAKE_PROVIDER)
const H0 = await runPath({ root, retrieval: 'hybrid', engine: h0Engine, label: 'H0', counter: h0Fetch })

const h2Fetch = countingFetch(createFakeFetch({ probeStatus: 503 }))
const h2Engine = createSemanticEngine({ store: null, fetchImpl: h2Fetch, probeTtlMs: 1 })
await h2Engine.configure(FAKE_PROVIDER)
const H2 = await runPath({ root, retrieval: 'hybrid', engine: h2Engine, label: 'H2', counter: h2Fetch })

const byId = (run, id) => {
  const row = run.rows.find((r) => r.id === id)
  assert.ok(row, `语料里必须有 ${id} 这条查询`)
  return row
}

test('判据 8a：provider 探测失败时，混合结果与词法**逐字一致**（面板载荷 + 包内 rel）', () => {
  assert.equal(H2.rows.length, L.rows.length)
  for (const row of L.rows) {
    const other = byId(H2, row.id)
    assert.deepEqual(other.rels, row.rels, `${row.id}：包内顺序必须一模一样`)
    assert.equal(
      stripSemantic(other.publicPayload),
      stripSemantic(row.publicPayload),
      `${row.id}：除状态行外的面板载荷必须逐字相同`,
    )
    assert.equal(other.semantic.mode, 'lexical', `${row.id}：实际生效模式必须如实回词法`)
    assert.notEqual(other.semantic.reason, null, `${row.id}：必须写明回退原因`)
  }
})

test('判据 8b：H0 只「追加」在相关层 —— 主要 / 辅助两层与 L 一字不差，相关层以 L 为前缀', () => {
  let appendedTotal = 0
  for (const row of L.rows) {
    const other = byId(H0, row.id)
    assert.deepEqual(other.tiers.primary, row.tiers.primary, `${row.id}：主要层不许变`)
    assert.deepEqual(other.tiers.supporting, row.tiers.supporting, `${row.id}：辅助层不许变`)
    assert.deepEqual(
      other.tiers.related.slice(0, row.tiers.related.length),
      row.tiers.related,
      `${row.id}：相关层的既有条目必须原样在前`,
    )
    appendedTotal += other.rels.length - row.rels.length
  }
  assert.ok(appendedTotal > 0, '这份语料里必须至少有一条真的被语义补进来，否则上面两条断言是空转的')
})

test('判据 8b-2：标注为「词法必漏、语义该救」的样本，H0 真的补回来了', () => {
  const rescued = QUERIES.filter((q) => q.rescue.length > 0)
  assert.ok(rescued.length >= 2, '语料里至少要有两条这样的查询，这条守卫才有意义')
  for (const q of rescued) {
    const l = byId(L, q.id)
    const h = byId(H0, q.id)
    for (const rel of q.rescue) {
      assert.ok(!l.rels.includes(rel), `${q.id}：${rel} 在词法路径上**不该**被找到（否则它不是「漏」）`)
      assert.ok(h.rels.includes(rel), `${q.id}：${rel} 应当被语义候选补回来`)
      assert.ok(h.tiers.related.includes(rel), `${q.id}：${rel} 只许落在「相关」层`)
    }
  }
})

test('判据 8c：有界 —— 每轮 provider 调用 ≤ 3（探测 + 查询 + 一批文档）', async () => {
  const counter = countingFetch(createFakeFetch())
  const engine = createSemanticEngine({ store: null, fetchImpl: counter })
  await engine.configure(FAKE_PROVIDER)
  const cold = await runSingle(engine, counter, 'bounded-cold')
  assert.ok(cold.calls >= 2, `冷启至少要有「探测 + 查询」两次调用，实测 ${cold.calls}`)
  assert.ok(cold.calls <= 3, `冷启不许超过 3 次调用（每轮最多嵌 ${SEM_EMBED_PER_PASS} 篇），实测 ${cold.calls}`)
  const warm = await runSingle(engine, counter, 'bounded-warm')
  assert.ok(warm.calls <= 2, `热身之后每轮只该有查询那一次（±1），实测 ${warm.calls}`)
  assert.ok(warm.embedded <= SEM_EMBED_PER_PASS, `单轮嵌入不许超过 ${SEM_EMBED_PER_PASS} 篇`)
})

async function runSingle(engine, counter, sessionId) {
  const { scan, setSemanticEngine } = await import('../src/host/index.js')
  const { fakeSession } = await import('./retrieval-corpus.mjs')
  setSemanticEngine(engine)
  const before = counter.count
  const payload = await scan(root, 40, {
    session: fakeSession('缓存失效策略', root),
    sessionId,
    sort: 'relevance',
    kind: 'context',
    retrieval: 'hybrid',
  })
  setSemanticEngine(null)
  return { calls: counter.count - before, embedded: payload.semantic.candidates }
}

test('判据 8d：局部指标函数算得对（手算例子）', () => {
  assert.equal(recallAt(['a', 'b', 'c'], ['b', 'z'], 3), 0.5, '2 个答案命中 1 个 ⇒ 0.5')
  assert.equal(recallAt(['a', 'b', 'c'], ['c'], 2), 0, 'K=2 时 c 在第 3 位 ⇒ 0')
  assert.equal(recallAt(['a', 'b', 'c'], ['c'], 3), 1, 'K=3 时命中')
  assert.equal(recallAt([], ['a'], 5), 0, '空包 ⇒ 0')
  assert.equal(recallAt(['a'], [], 5), 0, '没有标注答案 ⇒ 0（不是 1）')
  assert.equal(mrr(['x', 'b'], ['b']), 0.5, '第 2 位命中 ⇒ 1/2')
  assert.equal(mrr(['b', 'x'], ['b']), 1, '第 1 位命中 ⇒ 1')
  assert.equal(mrr(['x', 'y'], ['b']), 0, '一条都没命中 ⇒ 0')
  assert.equal(unrelatedRateAt(['a', 'b', 'x', 'y'], ['a', 'b'], 4), 0.5, '4 条里 2 条无关 ⇒ 0.5')
  assert.equal(unrelatedRateAt([], ['a'], 5), 0, '空包 ⇒ 0')
  const avg = (rows, fn) => rows.reduce((sum, r) => sum + fn(r), 0) / rows.length
  const lRecall = avg(L.rows, (r) => recallAt(r.rels, r.expected, 5))
  const hRecall = avg(H0.rows, (r) => recallAt(r.rels, r.expected, 5))
  assert.ok(
    hRecall >= lRecall,
    `在这份语料上 H0 的 R@5（${hRecall.toFixed(3)}）不该低于 L（${lRecall.toFixed(3)}）——`
    + '「只追加不改既有」意味着它可以相等，但不可能更低',
  )
  assert.ok(WARMUP_PASSES >= 1)
})

test('判据 8e：H1 的配置解析与探测可用（真 provider 的跑动**故意不在测试里**）', async () => {
  assert.deepEqual(providerFromEnv({}), { kind: 'ollama', base: 'http://127.0.0.1:11434', model: 'nomic-embed-text' })
  assert.deepEqual(
    providerFromEnv({ KNIT_EVAL_PROVIDER: '{"kind":"openai-compatible","base":"http://127.0.0.1:9/v1","model":"m"}' }),
    { kind: 'openai-compatible', base: 'http://127.0.0.1:9/v1', model: 'm' },
  )
  assert.equal(providerFromEnv({ KNIT_EVAL_PROVIDER: '{oops' }).kind, 'ollama')
  assert.equal(await probeProvider({ kind: 'ollama', base: 'http://127.0.0.1:9' }), false)
})
