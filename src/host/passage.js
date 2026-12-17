/**
 * Knit · 内容片段层（v0.20 Deep Context Retrieval）
 *
 * 这一层只回答一个问题：**一篇文件的正文里，哪几段与当前任务有关？**
 *
 * 三条边界（需求 §6 / §24）：
 *   - 零模型、零网络、零依赖：全部是字符串操作
 *   - **不引入 AST / LSP / Tree-sitter**：切段靠行级正则、空行与大括号，不靠语法树
 *   - **不新建第二套检索器**：片段排序复用 `relevance.js` 的 `rankByRelevance()`
 *
 * 最要紧的设计是「片段是**投影**，不是第二个排序阶段」（实现说明 D3）：
 * 文件名次仍完全由现有的文件级 BM25 决定（正文不再截断，于是 `avgdl[body]`
 * 是真实长度，长文件被 `b = 0.75` 直接惩罚），片段只在**已经排好序的文件内部**
 * 挑最好的 1–2 段。于是「20 个低价值片段堆出一个高分文件」在结构上不可能发生
 * （需求 §8 / §9），`test/eval.test.mjs` 那套质量基线也逐字不受影响。
 *
 * 行号与偏移量的口径（§11）：
 *   - `startLine` / `endLine` 是 **1 起算、两端都含**的行号
 *   - `startOffset` / `endOffset` 是**原文**（不是小写 haystack）上的字符偏移，
 *     且恒有 `body.slice(startOffset, endOffset) === 片段文本`
 *   - 片段文本**不含**结尾换行 —— 于是上面那条恒等式逐字成立，可以被测试直接断言
 */

import { rankByRelevance } from './relevance.js'
import { KIND_CODE } from './classification.js'

export const PASSAGE_MAX_CHARS = 1200
export const PASSAGE_MIN_CHARS = 300
export const PASSAGE_MAX_PER_FILE = 2
export const PASSAGE_WINDOW = 24
export const PASSAGE_LINES_MAX = 200
export const SNIPPET_CHARS = 200

const HARD_SPLIT_OVERLAP = 64
const CODE_WINDOW_LINES = 40

const MD_HEADING = /^#{1,6}\s/
const CODE_ANCHOR = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum|import|export|def|from)\b/

export function chunkText(text, options = {}) {
  const src = typeof text === 'string' ? text : ''
  if (src.trim() === '') return { passages: [], truncated: false }
  const kind = options.kind === KIND_CODE ? 'code' : 'doc'

  const lines = src.split('\n')
  const offsets = new Array(lines.length)
  let at = 0
  for (let i = 0; i < lines.length; i++) {
    offsets[i] = at
    at += lines[i].length + 1
  }

  const bounds = [0]
  for (const c of cutsOf(lines, kind)) {
    if (c > 0 && c < lines.length && c > bounds[bounds.length - 1]) bounds.push(c)
  }
  bounds.push(lines.length)

  const raw = []
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = bounds[i]
    const z = bounds[i + 1] - 1
    if (z < a) continue
    pushRanges(raw, lines, offsets, a, z, PASSAGE_MAX_CHARS, PASSAGE_MIN_CHARS)
  }

  const merged = mergeRanges(raw, PASSAGE_MIN_CHARS, PASSAGE_MAX_CHARS)
  const truncated = merged.length > PASSAGE_LINES_MAX
  const kept = truncated ? merged.slice(0, PASSAGE_LINES_MAX) : merged
  return { passages: kept.map((r) => toPassage(src, r)), truncated }
}

export function passageMatchesFor(entry, keywords, now = Date.now()) {
  if (!entry || typeof entry.body !== 'string' || entry.body === '') return []
  if (!Array.isArray(keywords) || keywords.length === 0) return []

  const { passages } = chunkText(entry.body, { kind: entry.kind })
  if (passages.length === 0) return []

  const rel = typeof entry.rel === 'string' ? entry.rel : ''
  const docs = passages.map((p, i) => ({
    rel: `${rel}#${i}`,
    name: entry.name || '',
    title: '',
    summary: '',
    mtimeMs: entry.mtimeMs || 0,
    kind: entry.kind,
    haystack: { title: '', summary: '', body: p.body },
    passage: p,
  }))

  const ranked = rankByRelevance(docs, keywords, now)
  const hit = ranked.docs.filter((d) => d.raw > 0)
  hit.sort((a, b) =>
    b.raw - a.raw
    || a.passage.startLine - b.passage.startLine
    || a.passage.startOffset - b.passage.startOffset
    || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))

  const picked = hit.slice(0, PASSAGE_MAX_PER_FILE)
  picked.sort((a, b) =>
    a.passage.startLine - b.passage.startLine
    || a.passage.startOffset - b.passage.startOffset
    || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))

  return picked.map((d) => ({
    startLine: d.passage.startLine,
    endLine: d.passage.endLine,
    startOffset: d.passage.startOffset,
    endOffset: d.passage.endOffset,
    terms: d.matchedTerms.map((t) => t.term),
    snippet: snippetOf(d.passage.text, d.matchedTerms),
  }))
}

export function snippetOf(text, matchedTerms) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  if (flat === '') return ''
  const lower = flat.toLowerCase()

  let centre = -1
  for (const t of matchedTerms || []) {
    const term = String(t && t.term ? t.term : '').toLowerCase()
    if (term === '') continue
    const pos = lower.indexOf(term)
    if (pos >= 0 && (centre < 0 || pos < centre)) centre = pos
  }
  if (centre < 0) centre = 0

  const start = Math.max(0, centre - 40)
  let out = flat.slice(start, start + SNIPPET_CHARS)
  if (start > 0) out = `…${out}`
  if (start + SNIPPET_CHARS < flat.length) out = `${out}…`
  return out
}

export function windowTf(text, term, window = PASSAGE_MAX_CHARS, cap = 32) {
  if (typeof text !== 'string' || text === '') return 0
  if (typeof term !== 'string' || term === '') return 0
  if (!Number.isFinite(window) || window <= 0) return 0

  const at = []
  let from = 0
  for (;;) {
    const i = text.indexOf(term, from)
    if (i < 0) break
    at.push(i)
    if (at.length >= cap) break
    from = i + term.length
  }
  if (at.length === 0) return 0

  let best = 0
  let left = 0
  for (let right = 0; right < at.length; right++) {
    while (at[right] - at[left] + term.length > window) left += 1
    const span = right - left + 1
    if (span > best) best = span
  }
  return best
}

export function passageTfOf(doc, window = PASSAGE_MAX_CHARS) {
  const hay = doc && doc.haystack ? doc.haystack : null
  const body = hay && typeof hay.body === 'string' ? hay.body : ''
  if (body === '') return null
  const terms = Array.isArray(doc.matchedTerms) ? doc.matchedTerms : []
  const out = {}
  let any = false
  for (const entry of terms) {
    if (!entry || !entry.fields || !entry.fields.body) continue
    const term = typeof entry.term === 'string' ? entry.term : ''
    if (term === '') continue
    out[term] = windowTf(body, term, window)
    any = true
  }
  return any ? out : null
}


function cutsOf(lines, kind) {
  const out = []
  if (kind === 'doc') {
    for (let i = 1; i < lines.length; i++) {
      if (MD_HEADING.test(lines[i])) out.push(i)
    }
    return out
  }

  for (let i = 1; i < lines.length; i++) {
    if (CODE_ANCHOR.test(lines[i])) out.push(i)
  }
  if (out.length < 2 && lines.length > CODE_WINDOW_LINES) {
    out.length = 0
    for (let i = CODE_WINDOW_LINES; i < lines.length; i += CODE_WINDOW_LINES) out.push(i)
  }
  return out
}

function makeRange(lines, offsets, a, z) {
  while (a < z && lines[a].length === 0) a += 1
  while (z > a && lines[z].length === 0) z -= 1
  return {
    start: a,
    end: z,
    startOffset: offsets[a],
    endOffset: offsets[z] + lines[z].length,
  }
}

function pushRanges(out, lines, offsets, a, z, maxChars, minChars) {
  let start = a
  let size = 0
  let lastBlank = -1

  const flush = (end) => {
    if (end < start) return
    out.push(makeRange(lines, offsets, start, end))
    start = end + 1
    size = 0
    lastBlank = -1
  }

  for (let i = a; i <= z; i++) {
    const lineLen = lines[i].length

    if (lineLen > maxChars) {
      if (i > start) flush(i - 1)
      pushHardSplit(out, lines, offsets, i, maxChars)
      start = i + 1
      size = 0
      lastBlank = -1
      continue
    }

    const add = lineLen + 1
    if (size > 0 && size + add > maxChars) {
      const usable = lastBlank > start && offsets[lastBlank] - offsets[start] >= minChars
      const at = usable ? lastBlank : i - 1
      flush(at)
      for (let j = start; j < i; j++) {
        size += lines[j].length + 1
        if (lines[j].length === 0) lastBlank = j
      }
    }
    size += add
    if (lineLen === 0) lastBlank = i
  }
  if (start <= z) flush(z)
}

function pushHardSplit(out, lines, offsets, i, maxChars) {
  const line = lines[i]
  const step = Math.max(1, maxChars - HARD_SPLIT_OVERLAP)
  let at = 0
  while (at < line.length) {
    const take = Math.min(maxChars, line.length - at)
    out.push({
      start: i,
      end: i,
      startOffset: offsets[i] + at,
      endOffset: offsets[i] + at + take,
    })
    if (at + take >= line.length) break
    at += step
  }
}

function mergeRanges(ranges, minChars, maxChars) {
  const out = []
  for (const r of ranges) {
    const prev = out[out.length - 1]
    const len = r.endOffset - r.startOffset
    const prevLen = prev ? prev.endOffset - prev.startOffset : 0
    if (prev && prevLen < minChars && prevLen + len + 1 <= maxChars) {
      prev.end = r.end
      prev.endOffset = r.endOffset
      continue
    }
    out.push({ start: r.start, end: r.end, startOffset: r.startOffset, endOffset: r.endOffset })
  }
  return out
}

function toPassage(src, r) {
  const text = src.slice(r.startOffset, r.endOffset)
  return {
    startLine: r.start + 1,
    endLine: r.end + 1,
    startOffset: r.startOffset,
    endOffset: r.endOffset,
    text,
    body: text.toLowerCase(),
  }
}
