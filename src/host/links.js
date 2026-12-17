/**
 * Knit · **引用关系**（v0.12）
 *
 * 从工作区的 Markdown 里解析出「谁引用了谁」，供反向链接面板使用。
 *
 * ## 为什么是「宁可少，不可错」
 *
 * 设计依据是拿真实语料量出来的（`01_ Knit PRD/Knit_SDD-v0.12-链接解析与反向链接面板.md` §一）：
 *
 * - `[[wikilink]]` 在真实语料里出现 **0 次** —— 所以**不解析 Obsidian 语法**，
 *   真正要认的是 `` `path/x.md` ``（出现 946 次）
 * - **歧义 basename 是最大误报源**：`SKILL.md` 有 20 个、`01_公众号正文.md` 有 12 个。
 *   一条只写了 basename 的提及**无法确定是哪一篇** —— 而那些提及多半在讲
 *   「文件名约定」而不是某一篇具体文档（实测 13% 的边是这么来的）
 *
 * 所以本模块**猜的一律不算**：解析不出来就是没有链接。
 * 少显示一条真链接，比显示一条假链接轻。
 *
 * ## 这是纯解析，不碰排序
 *
 * 链接图当排序信号**实测补不上**词面错配那个缺口（目标文档 BM25 第 45 名 →
 * 融合后 16~24 名，RRF 最好第 8，从未进 top-5）。所以这里只产出「关系」，不参与打分。
 *
 * ## 依赖是注入的，不 import `index.js`
 *
 * `index.js` 要 import 本模块来挂路由；如果本模块反过来 import 它的
 * `collectDocs` / `readDocument`，就成环了。所以照 `tool.js` 的先例
 * （`knitDocsDefinition(scan, read)`）**由调用方把两个函数传进来**。
 * 好处不止是避环：纯函数可以拿假数据直接测，不用起文件系统。
 *
 * ⚠️ **已知边界**（都写在 SDD §八）：不做模糊匹配、不处理 `../` 上跳、
 * 不区分代码块内的「示例路径」、正文按 `readDocument` 的 512KB 上限截断。
 */

const MAX_REFS_PER_DOC = 500

function startsOf(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1)
  return starts
}
function lineAt(starts, idx) {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= idx) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

export function extractRefsWithLines(text, options = {}) {
  if (typeof text !== 'string' || text === '') return []
  const anyExt = !!(options && options.anyExt === true)
  const starts = startsOf(text)
  const out = []
  const seen = new Set()
  const push = (whole, raw, at) => {
    const v = String(raw || '').trim()
    if (!v || seen.has(v)) return
    if (out.length >= MAX_REFS_PER_DOC) return
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return
    if (anyExt ? !/\.[A-Za-z0-9]+$/.test(v) : !/\.md$/i.test(v)) return
    seen.add(v)
    const off = Math.max(0, whole.indexOf(String(raw)))
    out.push({ raw: v, line: lineAt(starts, at + off) })
  }

  for (const m of text.matchAll(/`([^`\n]+?)`/g)) push(m[0], m[1], m.index)
  for (const m of text.matchAll(/\]\(\s*([^)\s]+?)(?:#[^)\s]*)?\s*\)/g)) push(m[0], m[1], m.index)
  const masked = text
    .replace(/`[^`\n]*`/g, (s) => ' '.repeat(s.length))
    .replace(/\]\([^)\n]*\)/g, (s) => ' '.repeat(s.length))
  const BARE = anyExt
    ? /(?:^|[\s(（])((?:[\w\u4e00-\u9fa5.@+-]+\/)*[\w\u4e00-\u9fa5.@+-]+\.[A-Za-z0-9]+)(?![\w.])/gm
    : /(?:^|[\s(（])((?:[\w\u4e00-\u9fa5.@+-]+\/)*[\w\u4e00-\u9fa5.@+-]+\.md)(?![\w.])/gm
  for (const m of masked.matchAll(BARE)) push(m[0], m[1], m.index)

  return out
}

export function extractRefs(text, options = {}) {
  return extractRefsWithLines(text, options).map((hit) => hit.raw)
}

const dirOf = (rel) => {
  const i = String(rel).lastIndexOf('/')
  return i === -1 ? '' : String(rel).slice(0, i)
}
const baseOf = (rel) => {
  const s = String(rel)
  const i = s.lastIndexOf('/')
  return i === -1 ? s : s.slice(i + 1)
}

export function createIndex(rels) {
  const relSet = new Set(rels)
  const byBase = new Map()
  for (const rel of rels) {
    const b = baseOf(rel)
    if (!byBase.has(b)) byBase.set(b, [])
    byBase.get(b).push(rel)
  }
  return { relSet, rels, byBase }
}

export function resolveRef(raw, index, referrerRel, options = {}) {
  const anyExt = !!(options && options.anyExt === true)
  const v = String(raw || '').trim()
  if (!v || !index || !(index.relSet instanceof Set)) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null
  if (anyExt ? !/\.[A-Za-z0-9]+$/.test(v) : !/\.md$/i.test(v)) return null

  const clean = v.replace(/^\.\//, '')

  if (referrerRel) {
    const dir = dirOf(referrerRel)
    if (dir) {
      const sibling = `${dir}/${clean}`
      if (index.relSet.has(sibling)) return sibling
    }
  }

  if (index.relSet.has(clean)) return clean

  if (clean.startsWith('-')) {
    const tail = clean.slice(1)
    const hits = index.rels.filter((r) => r.endsWith(tail))
    if (hits.length === 1) return hits[0]
    return null
  }

  const same = index.byBase.get(baseOf(clean))
  if (same && same.length === 1) return same[0]

  return null
}

const CACHE = new Map()
const INFLIGHT = new Map()

function signatureOf(listed) {
  const docs = (listed && listed.docs) || []
  const parts = docs.map((d) => `${d.rel}\u0000${d.mtimeMs}`)
  parts.sort()
  return `${parts.join('\n')}\u0000${listed && listed.truncated ? 1 : 0}`
}

export async function buildLinkGraph(root, io) {
  const listed = await io.list(root)
  const signature = signatureOf(listed)
  const hit = CACHE.get(root)
  if (hit && hit.signature === signature) return hit.graph

  const pending = INFLIGHT.get(root)
  if (pending) return pending

  const work = (async () => {
    const docs = (listed && listed.docs) || []
    const titles = new Map(docs.map((d) => [d.rel, d.title || baseOf(d.rel)]))
    const index = createIndex(docs.map((d) => d.rel))
    const out = new Map()
    let parsed = 0
    let skipped = 0

    for (const doc of docs) {
      const cachedRefs = doc.refs && Array.isArray(doc.refs.md) ? doc.refs.md : null
      let text = ''
      if (!cachedRefs) {
        try {
          const r = await io.read(root, doc.rel)
          if (!r || r.ok !== true) {
            skipped += 1
            continue
          }
          text = r.text || ''
        } catch {
          skipped += 1
          continue
        }
      }
      parsed += 1
      const targets = new Set()
      if (cachedRefs) {
        for (const hit of cachedRefs) {
          const rel = resolveRef(hit.raw, index, doc.rel)
          if (rel && rel !== doc.rel) targets.add(rel)
        }
      } else {
        for (const raw of extractRefs(text)) {
          const rel = resolveRef(raw, index, doc.rel)
          if (rel && rel !== doc.rel) targets.add(rel)
        }
      }
      out.set(doc.rel, targets)
    }

    const incoming = new Map(docs.map((d) => [d.rel, new Set()]))
    for (const [from, targets] of out) {
      for (const to of targets) {
        if (incoming.has(to)) incoming.get(to).add(from)
      }
    }

    const graph = {
      signature,
      titles,
      out,
      in: incoming,
      limited: !!(listed && listed.truncated),
      parsed,
      skipped,
    }
    CACHE.set(root, { signature, graph })
    INFLIGHT.delete(root)
    return graph
  })()

  INFLIGHT.set(root, work)
  try {
    return await work
  } catch (err) {
    INFLIGHT.delete(root)
    throw err
  }
}

export function resetLinkCache() {
  CACHE.clear()
  INFLIGHT.clear()
}

function orderBy(rels, graph) {
  return [...rels].sort((a, b) => {
    const da = (graph.in.get(a) || new Set()).size
    const db = (graph.in.get(b) || new Set()).size
    if (da !== db) return db - da
    return a < b ? -1 : a > b ? 1 : 0
  })
}

export function linksOf(graph, rel, limit = 50) {
  if (!graph || !graph.titles || !graph.titles.has(rel)) {
    return { ok: false, code: 'knit/not-found' }
  }
  const cap = Number.isFinite(limit) && limit > 0 ? Math.trunc(limit) : 50
  const map = (set) => orderBy(set || new Set(), graph)
    .map((r) => ({ rel: r, title: graph.titles.get(r) || baseOf(r) }))

  const incoming = map(graph.in.get(rel))
  const outgoing = map(graph.out.get(rel))
  return {
    ok: true,
    rel,
    incoming: incoming.slice(0, cap),
    outgoing: outgoing.slice(0, cap),
    incomingTotal: incoming.length,
    outgoingTotal: outgoing.length,
    limited: !!graph.limited,
  }
}
