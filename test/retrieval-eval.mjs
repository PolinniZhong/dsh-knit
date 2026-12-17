
import { scan, setSemanticEngine, publicScanPayload } from '../src/host/index.js'
import { buildContext } from '../src/host/context.js'
import { clearVectors, SEM_EMBED_PER_PASS } from '../src/host/semantic.js'
import { DOCS, QUERIES, fakeSession } from './retrieval-corpus.mjs'

export const WARMUP_PASSES = Math.ceil(DOCS.length / SEM_EMBED_PER_PASS)


export function recallAt(packRels, expected, k = 5) {
  const want = Array.isArray(expected) ? expected : []
  if (want.length === 0) return 0
  const top = packRels.slice(0, k)
  let hit = 0
  for (const rel of want) if (top.includes(rel)) hit += 1
  return hit / want.length
}

export function mrr(packRels, expected) {
  const want = new Set(Array.isArray(expected) ? expected : [])
  if (want.size === 0) return 0
  for (let i = 0; i < packRels.length; i += 1) {
    if (want.has(packRels[i])) return 1 / (i + 1)
  }
  return 0
}

export function unrelatedRateAt(packRels, expected, k = 5) {
  const top = packRels.slice(0, k)
  if (top.length === 0) return 0
  const want = new Set(Array.isArray(expected) ? expected : [])
  return top.filter((rel) => !want.has(rel)).length / top.length
}

export function packRels(pack) {
  return [...pack.primary, ...pack.supporting, ...pack.related].map((item) => item.rel)
}

export function tierOf(pack, rel) {
  if (pack.primary.some((i) => i.rel === rel)) return 'primary'
  if (pack.supporting.some((i) => i.rel === rel)) return 'supporting'
  if (pack.related.some((i) => i.rel === rel)) return 'related'
  return null
}


export const assemble = (payload) => buildContext({
  ranked: payload.ranked,
  topic: payload.topic,
  task: payload.task,
  total: payload.total,
  graph: null,
})

export function countingFetch(inner) {
  const fn = async (url, init) => {
    fn.count += 1
    return inner(url, init)
  }
  fn.count = 0
  return fn
}

export async function runPath(options) {
  const { root, retrieval, engine, label, counter } = options
  clearVectors()
  if (engine) setSemanticEngine(engine)
  else setSemanticEngine(null)

  const rows = []
  const started = Date.now()
  for (const q of QUERIES) {
    const session = fakeSession(q.query, root)
    const args = {
      session, sessionId: `corpus-${label}-${q.id}`,
      sort: 'relevance', kind: 'context', retrieval,
    }
    let last = null
    let lastCalls = 0
    const passes = engine ? WARMUP_PASSES + 1 : 1
    for (let pass = 0; pass < passes; pass += 1) {
      const before = counter ? counter.count : 0
      last = await scan(root, 40, args)
      lastCalls = (counter ? counter.count : 0) - before
    }
    const pack = assemble(last)
    const rels = packRels(pack)
    const semantic = last.semantic || {}
    const lexicalRels = (last.ranked || []).filter((d) => (Number(d.raw) || 0) > 0).map((d) => d.rel)
    const zeroHit = (last.ranked || []).filter((d) => (Number(d.raw) || 0) === 0).map((d) => d.rel)
    rows.push({
      id: q.id, case: q.case, query: q.query,
      expected: q.expected, rescue: q.rescue,
      rels,
      tiers: {
        primary: pack.primary.map((i) => i.rel),
        supporting: pack.supporting.map((i) => i.rel),
        related: pack.related.map((i) => i.rel),
      },
      publicPayload: publicScanPayload(last),
      tier: q.expected.map((rel) => `${rel}=${tierOf(pack, rel) || '缺'}`).join(' '),
      lexicalRels, zeroHit,
      appended: rels.slice(0, 0), // 由调用方与 L 对比后填
      semantic: {
        mode: semantic.mode, reason: semantic.reason,
        candidates: semantic.candidates,
        configured: semantic.configured,
      },
      passCalls: lastCalls,
    })
  }
  setSemanticEngine(null)
  return { rows, wallMs: Date.now() - started, calls: counter ? counter.count : 0 }
}

export function table(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)))
  const line = (cells) => cells.map((c, i) => String(c ?? '').padEnd(widths[i])).join('  ')
  return [line(headers), widths.map((w) => '-'.repeat(w)).join('  '), ...rows.map(line)].join('\n')
}

export function summarize(rows) {
  const n = rows.length
  const avg = (fn) => rows.reduce((sum, r) => sum + fn(r), 0) / (n || 1)
  return {
    queries: n,
    recall5: avg((r) => recallAt(r.rels, r.expected, 5)),
    recall10: avg((r) => recallAt(r.rels, r.expected, 10)),
    mrr: avg((r) => mrr(r.rels, r.expected)),
    unrelated5: avg((r) => unrelatedRateAt(r.rels, r.expected, 5)),
    avgPack: avg((r) => r.rels.length),
  }
}

export async function probeProvider(config) {
  const url = config.kind === 'ollama'
    ? `${config.base}/api/tags`
    : `${config.base}/v1/models`
  try {
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), 1500) : null
    const res = await fetch(url, controller ? { signal: controller.signal } : {})
    if (timer) clearTimeout(timer)
    return res.status >= 200 && res.status < 300
  } catch {
    return false
  }
}

export function providerFromEnv(env = process.env) {
  const raw = env.KNIT_EVAL_PROVIDER
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.kind && parsed.base && parsed.model) return parsed
    } catch { /* 落回默认值 */ }
  }
  return {
    kind: 'ollama',
    base: env.KNIT_EVAL_BASE || 'http://127.0.0.1:11434',
    model: env.KNIT_EVAL_MODEL || 'nomic-embed-text',
  }
}

