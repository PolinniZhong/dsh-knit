/**
 * Knit · **关系投影**（v0.21）
 *
 * 回答「这一篇为什么在这个包里」的第二种答案：不是检索命中，而是**与包内某篇有证据级关系**。
 *
 * ## 只做四类，每一类都必须有可核验的证据
 *
 * | type | 边 | 证据怎么来 |
 * |---|---|---|
 * | `references` | md → md | 路径提及（复用 v0.12 的抽取器） |
 * | `documents` | md → 代码 | 同一条抽取，目标**显式**放开到代码 |
 * | `imports` | 代码 → 代码 | 逐行正则 + 相对路径解析 |
 * | `tests` | 测试 ↔ 被测 | 文件名约定，**歧义一律不算** |
 *
 * **不做** `calls`（没有 AST / 符号分析就是猜，且直接撞 v0.19 的禁区）、不建 import 图、
 * 不解析符号、不做 Git provenance（推迟）、不参与排序（需求 §6.3）。
 *
 * ## 这是投影，不是第二个排序阶段
 *
 * 关系在 Context Pack **装配完成之后**才对**包内条目**投影：不改名次、不改分层、
 * 不把任何一篇「拉进」包里。它的唯一用途是**解释**。
 *
 * ## 零 I/O
 *
 * 用的是排序器手里**已经有**的那份文本（md 的 `head` = 16 KB、代码的 `head` = 8 KB）。
 * 本模块不读盘、不 spawn 子进程、不发网络请求。
 *
 * ## `line` 的语义
 *
 * `{ type, dir, other, line }` 里 `line` 是**提及所在文件的真实行号**：
 * `dir:'out'` 时在本项文件里，`dir:'in'` 时在 `other` 文件里。
 * `tests` 是**唯一没有 `line`** 的一类 —— 它的证据是文件名约定（一条可核验的路径事实），
 * 不是某一行的文字，所以如实不给行号，而不是编一个出来。
 */

import { createIndex, extractRefsWithLines, resolveRef } from './links.js'

const dirOf = (rel) => {
  const i = String(rel).lastIndexOf('/')
  return i < 0 ? '' : String(rel).slice(0, i)
}
const baseOf = (rel) => {
  const i = String(rel).lastIndexOf('/')
  return i < 0 ? String(rel) : String(rel).slice(i + 1)
}

export const MAX_RELATIONS_PER_ITEM = 3

export const MAX_TOOL_RELATIONS_PER_ITEM = 2

export const RELATION_TYPES = ['references', 'imports', 'tests', 'documents']

const TYPE_RANK = new Map(RELATION_TYPES.map((t, i) => [t, i]))

const EXTS = ['mjs', 'js', 'cjs', 'ts', 'tsx', 'jsx', 'md']

const IMPORT_RE = /^[^\S\n]*(?:import\s[^\n]*?from\s*|import\s*|(?:const|let|var)\s[^\n]*?=\s*require\s*\()\s*['"]([^'"]+)['"]/gm

const isMd = (rel) => /\.md$/i.test(String(rel))
const isTestRel = (rel) => /\.(?:test|spec)\.[A-Za-z0-9]+$/.test(String(rel))

export function importsOf(text) {
  if (typeof text !== 'string' || text === '') return []
  const out = []
  const seen = new Set()
  let line = 1
  let from = 0
  for (const m of text.matchAll(IMPORT_RE)) {
    for (let i = from; i < m.index; i++) if (text.charCodeAt(i) === 10) line += 1
    from = m.index
    const spec = m[1]
    if (seen.has(spec)) continue
    seen.add(spec)
    out.push({ spec, line })
  }
  return out
}

function joinRel(fromRel, spec) {
  const dir = dirOf(fromRel)
  const parts = (dir ? dir.split('/') : []).concat(String(spec).split('/'))
  const stack = []
  for (const p of parts) {
    if (p === '' || p === '.') continue
    if (p === '..') {
      if (stack.length === 0) return null
      stack.pop()
      continue
    }
    stack.push(p)
  }
  return stack.length > 0 ? stack.join('/') : null
}

export function resolveSpec(spec, fromRel, relIndex) {
  const raw = String(spec || '').trim()
  if (!raw || !relIndex || !(relIndex.relSet instanceof Set)) return null
  if (!raw.startsWith('./') && !raw.startsWith('../')) return null
  const base = joinRel(fromRel, raw)
  if (!base) return null
  if (relIndex.relSet.has(base)) return base
  for (const ext of EXTS) {
    const hit = `${base}.${ext}`
    if (relIndex.relSet.has(hit)) return hit
  }
  for (const ext of EXTS) {
    const hit = `${base}/index.${ext}`
    if (relIndex.relSet.has(hit)) return hit
  }
  return null
}

export function testsOf(rel, relIndex) {
  const r = String(rel || '')
  if (!r || !relIndex || !Array.isArray(relIndex.rels)) return null
  const stem = (x) => baseOf(x).replace(/\.[A-Za-z0-9]+$/, '')
  if (isTestRel(r)) {
    const name = stem(r).replace(/\.(?:test|spec)$/, '')
    const hits = relIndex.rels.filter((x) => x !== r && !isTestRel(x) && stem(x) === name)
    return hits.length === 1 ? hits[0] : null
  }
  const dir = dirOf(r)
  const name = stem(r)
  const hits = new Set()
  for (const ext of EXTS) {
    for (const mid of ['test', 'spec']) {
      for (const d of dir === 'test' ? ['test'] : [dir, 'test']) {
        const cand = `${d}/${name}.${mid}.${ext}`
        if (relIndex.relSet.has(cand)) hits.add(cand)
      }
    }
  }
  return hits.size === 1 ? [...hits][0] : null
}

function compareFacts(a, b) {
  const ta = TYPE_RANK.has(a.type) ? TYPE_RANK.get(a.type) : 99
  const tb = TYPE_RANK.has(b.type) ? TYPE_RANK.get(b.type) : 99
  if (ta !== tb) return ta - tb
  const da = a.dir === 'in' ? 0 : 1
  const db = b.dir === 'in' ? 0 : 1
  if (da !== db) return da - db
  const la = a.line === undefined ? Number.MAX_SAFE_INTEGER : a.line
  const lb = b.line === undefined ? Number.MAX_SAFE_INTEGER : b.line
  if (la !== lb) return la - lb
  return a.other < b.other ? -1 : a.other > b.other ? 1 : 0
}

const CACHE = new Map()

function signatureOf(list) {
  const parts = list.map((d) => `${d.rel}\u0000${d.mtimeMs}`)
  parts.sort()
  return parts.join('\n')
}

export function buildRelationFacts(candidates, options = {}) {
  const root = typeof options.root === 'string' ? options.root : ''
  const list = Array.isArray(candidates)
    ? candidates
    : [...(candidates instanceof Map ? candidates.values() : [])]
  const signature = signatureOf(list)
  const hit = CACHE.get(root)
  if (hit && hit.signature === signature) return hit.facts

  const rels = list.map((d) => String(d.rel))
  const index = createIndex(rels)
  const incident = new Map(rels.map((r) => [r, []]))

  const add = (rel, fact) => {
    const arr = incident.get(rel)
    if (!arr) return
    const prev = arr.find((f) => f.type === fact.type && f.other === fact.other && f.dir === fact.dir)
    if (prev) {
      if (prev.line !== undefined && fact.line !== undefined && fact.line < prev.line) prev.line = fact.line
      return
    }
    arr.push(fact)
  }
  const edge = (from, type, other, line) => {
    add(from, line === undefined ? { type, dir: 'out', other } : { type, dir: 'out', other, line })
    add(other, line === undefined ? { type, dir: 'in', other: from } : { type, dir: 'in', other: from, line })
  }

  for (const doc of list) {
    const rel = String(doc.rel)
    const text = typeof doc.head === 'string' ? doc.head : ''
    if (isMd(rel)) {
      const refs = doc.refs && Array.isArray(doc.refs.any)
        ? doc.refs.any
        : extractRefsWithLines(text, { anyExt: true })
      for (const ref of refs) {
        const other = resolveRef(ref.raw, index, rel, { anyExt: true })
        if (!other || other === rel) continue
        edge(rel, isMd(other) ? 'references' : 'documents', other, ref.line)
      }
    } else {
      const imports = doc.refs && Array.isArray(doc.refs.imports)
        ? doc.refs.imports
        : importsOf(text)
      for (const imp of imports) {
        const other = resolveSpec(imp.spec, rel, index)
        if (!other || other === rel) continue
        edge(rel, 'imports', other, imp.line)
      }
    }
    const pair = testsOf(rel, index)
    if (pair && pair !== rel) {
      if (isTestRel(rel)) edge(rel, 'tests', pair)
      else edge(pair, 'tests', rel)
    }
  }

  const facts = { signature, incident }
  CACHE.set(root, { signature, facts })
  return facts
}

export function relationsOf(facts, rel, limit = MAX_RELATIONS_PER_ITEM) {
  const table = facts instanceof Map ? facts : (facts && facts.incident)
  const all = (table && table.get(rel)) || []
  const cap = Number.isFinite(limit) && limit > 0 ? Math.trunc(limit) : MAX_RELATIONS_PER_ITEM
  const sorted = [...all].sort(compareFacts)
  return { relations: sorted.slice(0, cap), total: sorted.length }
}

export function resetRelationCache() {
  CACHE.clear()
}
