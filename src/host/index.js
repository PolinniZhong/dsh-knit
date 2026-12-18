import { createHash } from 'node:crypto'
import { readFile, readdir, stat } from 'node:fs/promises'
import { createReadStream, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { homedir } from 'node:os'
import { extractKeywords, rankByRelevance, topicLabel } from './relevance.js'
import { registerKnitDocsTool } from './tool.js'
import { buildLinkGraph, extractRefsWithLines, linksOf } from './links.js'
import { buildRelationFacts, importsOf } from './relations.js'
import {
  createAttachmentStore, isAttachmentId, objectPath, attachmentsRoot, dropSaved, MAX_ATTACHMENT_BYTES,
} from './attachments.js'
import {
  createDeliverableStore, MAX_DELIVERABLE_SESSIONS, MAX_DELIVERABLES_PER_SESSION,
} from './deliverables.js'
import {
  createControlRegistry, applyPinOverride, excludedSet, sharedControlRegistry,
  CONTROL_ACTIONS,
} from './control.js'
import { sharedIndexStore, headHashOf, refsShapeOk } from './index-store.js'
import {
  createSemanticEngine, sharedSemanticStore, normalizeProviderConfig,
} from './semantic.js'
import { createGitReader, MAX_REPORTED_FILES, parseUnifiedDiff, MAX_DIFF_LINES } from './git.js'
import { splitSeeds, ghostCandidates, projectChangeRelated, MAX_CHANGE_RELATED } from './changes.js'
import { buildContext, sourceTypeOf } from './context.js'
import { passageMatchesFor, passageTfOf, PASSAGE_WINDOW } from './passage.js'
import {
  classifyFile, isContextKind, isPreviewKind,
  KIND_DOCUMENT, KIND_CODE, KIND_IMAGE, KIND_VIDEO, KIND_GENERATED, KIND_IGNORED,
  IMAGE_TYPES, VIDEO_TYPES,
} from './classification.js'
import {
  createStore, activateAudit, isAudited, ingestEvents, noteSnapshot, usageFor, getAuditSummary,
  markBackfilled, isBackfilled,
} from './feedback.js'

export const name = 'dsh-knit'

export const ROUTE_PREFIX = '/knit'

const MAX_DEPTH = 6
const MAX_DIRS = 500
const MAX_DOCS = 400
const MAX_MEDIA = 400
const MAX_CODE = 300
const SCAN_BUDGET_MS = 4000
const HEAD_BYTES = 16 * 1024
const CODE_HEAD_BYTES = 8 * 1024
const DOC_MAX_BYTES = 512 * 1024
const MAX_BODY_BYTES = 256 * 1024
const MAX_CACHE_ENTRIES = 1200
const MAX_CACHE_BYTES = 24 * 1024 * 1024

const CONV_MAX_MESSAGES = 6
const CONV_MAX_CHARS = 6000
const CONV_MESSAGE_CHARS = 2000

const TASK_MAX_CHARS = 80

const TASK_ACK = new Set([
  '继续', '好的', '好', '嗯', '嗯嗯', '收到', '谢谢', '可以', '行', '对',
  '是的', '没问题', '辛苦了', '麻烦了',
  'ok', 'okay', 'yes', 'yep', 'y', 'thanks', 'thx', 'gotit', 'continue', 'goon', 'next', 'done',
])


const MAX_IMAGE_BYTES = 12 * 1024 * 1024
const MAX_VIDEO_BYTES = 256 * 1024 * 1024

const KIND_DOC = KIND_DOCUMENT

export const ERROR_CODES = {
  outsideWorkspace: 'knit/outside-workspace',
  notPreviewable: 'knit/not-previewable',
  notFound: 'knit/not-found',
  notAFile: 'knit/not-a-file',
  imageOnly: 'knit/image-only',
  imageTooLarge: 'knit/image-too-large',
  mediaOnly: 'knit/media-only',
  mediaTooLarge: 'knit/media-too-large',
  readFailed: 'knit/read-failed',
  missingRel: 'knit/missing-rel',
  notFoundRoute: 'knit/not-found-route',
  loopbackOnly: 'knit/loopback-only',
  methodNotAllowed: 'knit/method-not-allowed',
  badRequest: 'knit/bad-request',
  internal: 'knit/internal',
}

export const SUMMARY_CHARS = 60

const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', '.DSH', '.dsh',
  'dist', 'build', 'out', '.next', '.nuxt', '.cache', '.turbo',
  '__pycache__', '.venv', 'venv', 'env', 'target', 'coverage',
  '.idea', '.vscode', '.gradle', 'Pods', 'DerivedData',
])

const cache = new Map()

let cacheBodyBytes = 0


let indexRegistry = null

const INDEX_VERIFY_PER_PASS = 8

let indexVerifyBudget = INDEX_VERIFY_PER_PASS

const dirMemo = new Map()

const indexRels = new Map()

const indexVerified = new Set()

const indexVerifyCursor = new Map()

const indexStats = new Map()


function cacheSet(key, entry) {
  const prev = cache.get(key)
  if (prev) {
    cacheBodyBytes -= prev.bodyBytes || 0
    cache.delete(key)
  }
  cache.set(key, entry)
  cacheBodyBytes += entry.bodyBytes || 0
  while (cache.size > MAX_CACHE_ENTRIES || (cacheBodyBytes > MAX_CACHE_BYTES && cache.size > 1)) {
    const oldest = cache.keys().next()
    if (oldest.done) break
    const dropped = cache.get(oldest.value)
    cacheBodyBytes -= (dropped && dropped.bodyBytes) || 0
    cache.delete(oldest.value)
  }
}

const convCache = new Map()

const NO_KEYWORDS = []

function stripInline(line) {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')       // 图片
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')    // 链接 → 文字
    .replace(/`([^`]*)`/g, '$1')                // 行内代码
    .replace(/[*_~]/g, '')                      // 强调
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseMarkdown(head, fileName) {
  const fallbackTitle = fileName.replace(/\.md$/i, '')
  const lines = head.split(/\r?\n/)

  let title = ''
  let summary = ''
  let inFence = false
  let i = 0

  if (lines[0] !== undefined && lines[0].trim() === '---') {
    for (i = 1; i < lines.length; i += 1) {
      if (lines[i].trim() === '---') { i += 1; break }
    }
  }

  for (; i < lines.length; i += 1) {
    const line = lines[i].trim()

    if (/^(```|~~~)/.test(line)) { inFence = !inFence; continue }
    if (inFence) continue

    if (!title) {
      const m = /^#\s+(.+)$/.exec(line)
      if (m) { title = stripInline(m[1]); continue }
    }
    if (summary) continue
    if (!line) continue
    if (/^#{1,6}\s/.test(line)) continue          // 其它级标题
    if (/^([-*+]|\d+\.)\s/.test(line)) continue   // 列表
    if (/^>/.test(line)) continue                 // 引用
    if (/^\|/.test(line)) continue                // 表格
    if (/^([-*_]\s*){3,}$/.test(line)) continue   // 分隔线
    if (/^</.test(line)) continue                 // HTML 块

    const cleaned = stripInline(line)
    if (cleaned) summary = cleaned
  }

  if (!title) title = fallbackTitle
  if (summary.length > SUMMARY_CHARS) summary = `${summary.slice(0, SUMMARY_CHARS)}…`

  return { title, summary }
}

function refsForHead(head, isCode) {
  const text = typeof head === 'string' ? head : ''
  if (isCode) return { imports: importsOf(text) }
  return {
    md: extractRefsWithLines(text),
    any: extractRefsWithLines(text, { anyExt: true }),
  }
}

function restoreFromIndex(record) {
  return {
    mtimeMs: record.mtimeMs,
    size: record.size,
    headHash: record.headHash,
    title: record.title,
    summary: record.summary,
    head: '',
    refs: record.refs,
    body: '',
    bodyBytes: 0,
    bodyTruncated: false,
    bodyReady: false,
    hayTitle: String(record.title).toLowerCase(),
    haySummary: String(record.summary).toLowerCase(),
    hayBody: '',
  }
}

async function readDocFromDisk(absPath, st, options = {}) {
  const wantRefs = options.refs !== false
  let head = ''
  let body = ''
  let bodyBytes = 0
  let bodyTruncated = false
  try {
    const buf = await readFile(absPath)
    head = buf.subarray(0, HEAD_BYTES).toString('utf8')
    bodyBytes = Math.min(buf.length, MAX_BODY_BYTES)
    body = buf.toString('utf8', 0, bodyBytes)
    bodyTruncated = buf.length > MAX_BODY_BYTES
  } catch {
    return null
  }

  const fileName = absPath.split(sep).pop() || absPath
  const { title, summary } = parseMarkdown(head, fileName)
  const entry = {
    mtimeMs: st.mtimeMs,
    size: st.size,
    title,
    summary,
    headHash: headHashOf(head),
    bodyReady: true,
    ...(wantRefs ? { refs: refsForHead(head, false) } : {}),
    head,
    body,
    bodyBytes,
    bodyTruncated,
    hayTitle: title.toLowerCase(),
    haySummary: summary.toLowerCase(),
    hayBody: body.toLowerCase(),
  }
  cacheSet(absPath, entry)
  return entry
}

/**
 * 读一个**代码文件**参与检索所需的头部（v0.19）。
 *
 * 与 `readDocFromDisk()` 共用同一套 `haystack` 形状 —— 这正是「不给代码建第二套检索」
 * 在数据层面的落实：`relevance.js` 一个字节都不用改，它看到的仍是它一直在看的
 * `{title, summary, body}`。
 *
 * haystack 的字段语义在这里被**重新指派**（需求 §13：代码不复用 Markdown 的语义）：
 *
 *   - `title`   ← 文件名（权重 4，最高价值字段：`plugin-loader.js` 本身就带任务语义）
 *   - `summary` ← 工作区相对路径的目录部分（权重 2）
 *   - `body`    ← **整篇正文**（权重 1；v0.20 起不再截前 2500 字）
 *
 * 于是 `FIELD_WEIGHTS` 现成的 4 / 2 / 1 恰好等于
 * 「filename × 4 / path × 2 / content × 1」，排序器零改动。
 *
 * ⚠️ v0.22：这就是**唯一**的代码读取路径（原因同 `readDocFromDisk()`）。
 * 它**必须**知道 `rel` —— haystack 的 `summary` 槽放的正是相对路径的目录部分。
 *
 * @param {string} absPath - 绝对路径
 * @param {string} root - 工作区根
 * @param {object} st - 已取得的 stat 结果
 * @returns {Promise<object|null>} 解析结果，读失败返回 null
 */
async function readCodeFromDisk(absPath, root, st, options = {}) {
  const wantRefs = options.refs !== false
  let head = ''
  let body = ''
  let bodyBytes = 0
  let bodyTruncated = false
  try {
    const buf = await readFile(absPath)
    head = buf.subarray(0, CODE_HEAD_BYTES).toString('utf8')
    bodyBytes = Math.min(buf.length, MAX_BODY_BYTES)
    body = buf.toString('utf8', 0, bodyBytes)
    bodyTruncated = buf.length > MAX_BODY_BYTES
  } catch {
    return null
  }

  const name = absPath.split(sep).pop() || absPath
  const rel = relative(root, absPath).split(sep).join('/')
  const cut = rel.lastIndexOf('/')
  const dir = cut >= 0 ? rel.slice(0, cut + 1) : ''

  const entry = {
    mtimeMs: st.mtimeMs,
    size: st.size,
    headHash: headHashOf(head),
    bodyReady: true,
    ...(wantRefs ? { refs: refsForHead(head, true) } : {}),
    head,
    body,
    bodyBytes,
    bodyTruncated,
    title: name,
    summary: dir,
    hayTitle: name.toLowerCase(),
    haySummary: dir.toLowerCase(),
    hayBody: body.toLowerCase(),
  }
  cacheSet(absPath, entry)
  return entry
}

async function statOrNull(path) {
  try {
    return await stat(path)
  } catch {
    return null
  }
}

async function collectEntries(root) {
  const startedAt = Date.now()
  const md = []
  const code = []
  const media = []
  const mdSeen = new Set()
  const codeSeen = new Set()
  const mediaSeen = new Set()
  const deadline = startedAt + SCAN_BUDGET_MS
  const queue = [{ dir: root, depth: 0 }]
  let visited = 0
  const stats = {
    mdSeen: 0, mdAdmitted: 0,
    codeSeen: 0, codeAdmitted: 0, codeExcluded: 0,
    mediaSeen: 0, mediaAdmitted: 0,
    generated: 0, ignored: 0,
  }

  while (queue.length > 0) {
    if (visited >= MAX_DIRS
      || (md.length >= MAX_DOCS && media.length >= MAX_MEDIA && code.length >= MAX_CODE)
      || Date.now() > deadline) break
    const { dir, depth } = queue.shift()
    visited += 1

    const snapshot = await statOrNull(dir)
    if (snapshot) {
      const memo = dirMemo.get(dir)
      if (memo && memo.mtimeMs === snapshot.mtimeMs) {
        for (const key of Object.keys(stats)) stats[key] += memo.stats[key] || 0
        for (const abs of memo.md) {
          if (md.length >= MAX_DOCS) break
          if (mdSeen.has(abs)) continue
          mdSeen.add(abs)
          md.push(abs)
        }
        for (const abs of memo.allCode) {
          if (code.length >= MAX_CODE) break
          if (codeSeen.has(abs)) continue
          codeSeen.add(abs)
          code.push(abs)
        }
        for (const item of memo.allMedia) {
          if (media.length >= MAX_MEDIA) break
          if (mediaSeen.has(item.abs)) continue
          mediaSeen.add(item.abs)
          media.push({ abs: item.abs, kind: item.kind })
        }
        if (depth < MAX_DEPTH) {
          for (const sub of memo.dirs) queue.push({ dir: sub, depth: depth + 1 })
        }
        continue
      }
    }
    const mtimeMs = snapshot ? snapshot.mtimeMs : null
    const local = {
      dirs: [], md: [], allCode: [], allMedia: [],
      stats: {
        mdSeen: 0, mdAdmitted: 0,
        codeSeen: 0, codeAdmitted: 0, codeExcluded: 0,
        mediaSeen: 0, mediaAdmitted: 0,
        generated: 0, ignored: 0,
      },
    }

    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      continue
    }

    for (const entry of entries) {
      const abs = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (depth >= MAX_DEPTH) continue
        if (SKIP_DIRS.has(entry.name)) continue
        if (entry.name.startsWith('.')) continue
        if (mtimeMs !== null) local.dirs.push(abs)
        queue.push({ dir: abs, depth: depth + 1 })
      } else if (entry.isFile()) {
        const info = classifyFile(entry.name)
        if (isContextKind(info.kind)) {
          if (info.kind === KIND_DOC) {
            stats.mdSeen += 1
            local.stats.mdSeen += 1
            if (mtimeMs !== null) local.md.push(abs)
            if (md.length < MAX_DOCS && !mdSeen.has(abs)) {
              mdSeen.add(abs)
              md.push(abs)
              stats.mdAdmitted += 1
              local.stats.mdAdmitted += 1
            }
          } else {
            stats.codeSeen += 1
            local.stats.codeSeen += 1
            if (mtimeMs !== null) local.allCode.push(abs)
            if (code.length < MAX_CODE && !codeSeen.has(abs)) {
              codeSeen.add(abs)
              code.push(abs)
              stats.codeAdmitted += 1
              local.stats.codeAdmitted += 1
            } else {
              stats.codeExcluded += 1
              local.stats.codeExcluded += 1
            }
          }
        } else if (info.kind === KIND_IMAGE || info.kind === KIND_VIDEO) {
          stats.mediaSeen += 1
          local.stats.mediaSeen += 1
          if (mtimeMs !== null) local.allMedia.push({ abs, kind: info.kind })
          if (media.length < MAX_MEDIA && !mediaSeen.has(abs)) {
            mediaSeen.add(abs)
            media.push({ abs, kind: info.kind })
            stats.mediaAdmitted += 1
            local.stats.mediaAdmitted += 1
          }
        } else if (info.kind === KIND_GENERATED) {
          stats.generated += 1
          local.stats.generated += 1
        } else {
          stats.ignored += 1
          local.stats.ignored += 1
        }
      }
    }

    if (mtimeMs !== null) {
      dirMemo.set(dir, {
        mtimeMs, dirs: local.dirs, md: local.md,
        allCode: local.allCode, allMedia: local.allMedia, stats: local.stats,
      })
      while (dirMemo.size > MAX_CACHE_ENTRIES) {
        const oldest = dirMemo.keys().next()
        if (oldest.done) break
        dirMemo.delete(oldest.value)
      }
    }
  }

  return {
    md,
    code,
    media,
    mdTruncated: md.length >= MAX_DOCS,
    codeTruncated: code.length >= MAX_CODE,
    mediaTruncated: media.length >= MAX_MEDIA,
    stats,
    scanMs: Date.now() - startedAt,
  }
}

async function readMediaMeta(root, { abs, kind }) {
  let st
  try {
    st = await stat(abs)
  } catch {
    return null
  }
  if (!st.isFile()) return null

  const name = abs.split(sep).pop() || abs
  return {
    kind,
    path: abs,
    rel: relative(root, abs).split(sep).join('/'),
    name,
    title: name.replace(/\.[^.]+$/, ''),
    summary: '',
    size: st.size,
    mtimeMs: st.mtimeMs,
    haystack: { title: name.toLowerCase(), summary: '', body: '' },
  }
}

export function resetIndexMemory() {
  cache.clear()
  cacheBodyBytes = 0
  dirMemo.clear()
  indexRels.clear()
  indexVerified.clear()
  indexVerifyCursor.clear()
  indexStats.clear()
  indexRegistry = null
  indexVerifyBudget = INDEX_VERIFY_PER_PASS
}

export function setIndexRegistry(store) {
  indexRegistry = store || null
}

export function setSemanticEngine(engine) {
  semanticEngine = engine || createSemanticEngine({ store: null })
}

export function indexStatsFor(rawRoot) {
  const held = indexStats.get(hostPathOf(rawRoot))
  return held ? { ...held } : null
}

export function indexStorageStatus() {
  return indexRegistry
    ? { persisted: indexRegistry.persisted, reason: indexRegistry.reason }
    : { persisted: false, reason: 'no-storage' }
}

export function setIndexVerifyBudget(budget) {
  const n = Number(budget)
  indexVerifyBudget = Number.isFinite(n) && n >= 0 ? Math.trunc(n) : INDEX_VERIFY_PER_PASS
  return indexVerifyBudget
}

const verifyKey = (root, rel) => `${root}\u0000${rel}`

async function ensureIndexRels(root) {
  const held = indexRels.get(root)
  if (held) return held
  const map = indexRegistry ? await indexRegistry.read(root) : new Map()
  indexRels.set(root, map)
  return map
}

function sampleForVerify(root, reused) {
  if (reused.length === 0) return []
  const take = Math.min(indexVerifyBudget, reused.length)
  const cursorKey = `verify\u0000${root}`
  const cursor = (indexVerifyCursor.get(cursorKey) || 0) % reused.length
  const out = []
  for (let i = 0; i < reused.length && out.length < take; i += 1) {
    const item = reused[(cursor + i) % reused.length]
    if (indexVerified.has(verifyKey(root, item.rel))) continue
    out.push(item)
  }
  if (out.length === 0) {
    for (let i = 0; i < take; i += 1) out.push(reused[(cursor + i) % reused.length])
  }
  indexVerifyCursor.set(cursorKey, (cursor + take) % reused.length)
  return out
}

function recordFor(entry, rel) {
  return {
    rel,
    mtimeMs: entry.mtimeMs,
    size: entry.size,
    headHash: entry.headHash,
    title: entry.title,
    summary: entry.summary,
    refs: entry.refs,
  }
}

function indexDiff(root, next, before) {
  const put = []
  const del = []
  for (const [rel, record] of next) {
    const old = before.get(rel)
    if (old && old.headHash === record.headHash
      && old.mtimeMs === record.mtimeMs && old.size === record.size) continue
    put.push(record)
  }
  const stale = []
  for (const rel of before.keys()) {
    if (!next.has(rel)) stale.push(rel)
  }
  if (stale.length > 0) {
    let cursor = indexVerifyCursor.get(root) || 0
    if (cursor >= stale.length) cursor = 0
    const take = Math.min(INDEX_VERIFY_PER_PASS, stale.length)
    for (let i = 0; i < take; i += 1) {
      del.push(stale[(cursor + i) % stale.length])
    }
    indexVerifyCursor.set(root, (cursor + take) % stale.length)
  }
  return { put, del }
}

async function hydrateBodies(list, root) {
  let hydrated = 0
  for (const doc of list) {
    if (doc.bodyReady) continue
    const wantRefs = !(doc.refs && typeof doc.refs === 'object')
    const meta = doc.kind === KIND_CODE
      ? await readCodeFromDisk(doc.path, root, { mtimeMs: doc.mtimeMs, size: doc.size }, { refs: wantRefs })
      : await readDocFromDisk(doc.path, { mtimeMs: doc.mtimeMs, size: doc.size }, { refs: wantRefs })
    if (!meta) continue
    doc.head = meta.head
    if (meta.refs) doc.refs = meta.refs
    doc.body = meta.body
    doc.bodyBytes = meta.bodyBytes
    doc.bodyTruncated = meta.bodyTruncated
    doc.haystack = { title: meta.hayTitle, summary: meta.haySummary, body: meta.hayBody }
    doc.bodyReady = true
    cacheSet(doc.path, meta)
    hydrated += 1
  }
  return hydrated
}

export async function collectDocs(rawRoot, options = {}) {
  const root = hostPathOf(rawRoot)
  const useIndex = options.index !== false
  const found = await collectEntries(root)
  const docs = []
  let bodyTruncated = 0

  const index = useIndex ? await ensureIndexRels(root) : new Map()
  const nextIndex = new Map()
  let readFiles = 0

  let cached = 0

  const resolve = async (abs, rel, st, isCode) => {
    const key = verifyKey(root, rel)
    const hit = cache.get(abs)
    if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) {
      indexVerified.add(key)
      cached += 1
      return hit
    }
    const stored = index.get(rel)
    const plausible = !!stored
      && typeof stored.headHash === 'string' && stored.headHash.length > 0
      && refsShapeOk(stored.refs)
      && stored.mtimeMs === st.mtimeMs && stored.size === st.size
    if (plausible) {
      indexVerified.add(key)
      reused.push({ abs, rel, isCode, record: stored })
      return restoreFromIndex(stored)
    }
    indexVerified.add(key)
    const meta = isCode
      ? await readCodeFromDisk(abs, root, st)
      : await readDocFromDisk(abs, st)
    if (!meta) return null
    readFiles += 1
    return meta
  }

  const reused = []

  for (const abs of found.md) {
    const st = await statOrNull(abs)
    if (!st || !st.isFile()) continue
    const rel = relative(root, abs).split(sep).join('/')
    const meta = await resolve(abs, rel, st, false)
    if (!meta) continue
    if (meta.bodyTruncated) bodyTruncated += 1
    docs.push({
      kind: KIND_DOC,
      path: abs,
      rel,
      name: abs.split(sep).pop(),
      title: meta.title,
      summary: meta.summary,
      size: meta.size,
      mtimeMs: meta.mtimeMs,
      headHash: meta.headHash,
      refs: meta.refs,
      head: meta.head,
      body: meta.body,
      bodyReady: !!meta.bodyReady,
      bodyBytes: meta.bodyBytes,
      bodyTruncated: meta.bodyTruncated,
      haystack: { title: meta.hayTitle, summary: meta.haySummary, body: meta.hayBody },
    })
  }
  docs.sort((a, b) => b.mtimeMs - a.mtimeMs)

  const code = []
  for (const abs of found.code) {
    const st = await statOrNull(abs)
    if (!st || !st.isFile()) continue
    const rel = relative(root, abs).split(sep).join('/')
    const meta = await resolve(abs, rel, st, true)
    if (!meta) continue
    if (meta.bodyTruncated) bodyTruncated += 1
    code.push({
      kind: KIND_CODE,
      path: abs,
      rel,
      name: abs.split(sep).pop(),
      title: meta.title,
      summary: meta.summary,
      size: meta.size,
      mtimeMs: meta.mtimeMs,
      headHash: meta.headHash,
      refs: meta.refs,
      head: meta.head,
      body: meta.body,
      bodyReady: !!meta.bodyReady,
      bodyBytes: meta.bodyBytes,
      bodyTruncated: meta.bodyTruncated,
      haystack: { title: meta.hayTitle, summary: meta.haySummary, body: meta.hayBody },
    })
  }
  code.sort((a, b) => b.mtimeMs - a.mtimeMs)

  const byRel = new Map()
  for (const doc of docs) byRel.set(doc.rel, doc)
  for (const doc of code) byRel.set(doc.rel, doc)
  const sampled = sampleForVerify(root, reused)
  let verified = 0
  let repaired = 0
  for (const item of sampled) {
    if (!item) continue
    let head = null
    try {
      const buf = await readFile(item.abs)
      head = buf.subarray(0, item.isCode ? CODE_HEAD_BYTES : HEAD_BYTES).toString('utf8')
    } catch {
      continue
    }
    readFiles += 1
    verified += 1
    if (headHashOf(head) === item.record.headHash) continue
    const fresh = await statOrNull(item.abs)
    if (!fresh || !fresh.isFile()) continue
    const meta = item.isCode
      ? await readCodeFromDisk(item.abs, root, fresh)
      : await readDocFromDisk(item.abs, fresh)
    if (!meta) continue
    readFiles += 1
    repaired += 1
    const doc = byRel.get(item.rel)
    if (!doc) continue
    doc.head = meta.head
    doc.refs = meta.refs
    doc.title = meta.title
    doc.summary = meta.summary
    doc.size = meta.size
    doc.mtimeMs = meta.mtimeMs
    doc.headHash = meta.headHash
    if (meta.refs) doc.refs = meta.refs
    doc.body = meta.body
    doc.bodyReady = true
    doc.bodyBytes = meta.bodyBytes
    doc.bodyTruncated = meta.bodyTruncated
    doc.haystack = { title: meta.hayTitle, summary: meta.haySummary, body: meta.hayBody }
    cacheSet(item.abs, meta)
  }

  const media = []
  for (const item of found.media) {
    const meta = await readMediaMeta(root, item)
    if (meta) media.push(meta)
  }
  media.sort((a, b) => b.mtimeMs - a.mtimeMs)

  for (const doc of docs) nextIndex.set(doc.rel, recordFor(doc, doc.rel))
  for (const doc of code) nextIndex.set(doc.rel, recordFor(doc, doc.rel))

  if (useIndex && indexRegistry) {
    const diff = indexDiff(root, nextIndex, index)
    indexRels.set(root, nextIndex)
    indexStats.set(root, {
      candidates: nextIndex.size,
      readFiles,
      cached,
      reused: reused.length,
      verified,
      repaired,
      put: diff.put.length,
      del: diff.del.length,
      skipped: false,
      persisted: indexRegistry.persisted,
      reason: indexRegistry.reason,
    })
    if (diff.put.length > 0 || diff.del.length > 0) {
      indexRegistry.write(root, diff)
    }
  } else {
    indexStats.set(root, {
      candidates: nextIndex.size,
      readFiles,
      cached,
      reused: reused.length,
      verified,
      repaired,
      put: 0,
      del: 0,
      skipped: !useIndex,
      persisted: false,
      reason: useIndex ? 'no-storage' : 'index-skipped',
    })
  }

  return {
    docs,
    code,
    media,
    truncated: found.mdTruncated,
    codeTruncated: found.codeTruncated,
    mediaTruncated: found.mediaTruncated,
    stats: { ...found.stats, bodyTruncated },
    scanMs: found.scanMs,
  }
}


function messageText(message) {
  if (!message || !Array.isArray(message.content)) return ''
  let out = ''
  for (const block of message.content) {
    if (block && block.type === 'text' && typeof block.text === 'string') out += `${block.text}\n`
  }
  return out
}

function tidyText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

function isAcknowledgementOnly(tidy) {
  const parts = tidy.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (parts.length === 0) return false
  return parts.every((part) => TASK_ACK.has(part.toLowerCase()))
}

function isSubstantiveTask(text) {
  const tidy = tidyText(text)
  if (tidy.length < 2) return false
  if (!/\p{L}/u.test(tidy)) return false
  return !isAcknowledgementOnly(tidy)
}

function taskText(text) {
  const tidy = tidyText(text)
  if (tidy.length <= TASK_MAX_CHARS) return tidy
  return `${tidy.slice(0, TASK_MAX_CHARS - 1)}…`
}

function recentConversation(session) {
  let events
  try {
    events = session && typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : null
  } catch {
    return { texts: [], seq: -1, task: '' }
  }
  if (!Array.isArray(events) || events.length === 0) return { texts: [], seq: -1, task: '' }

  const texts = []
  let seq = -1
  let chars = 0
  let task = ''

  for (let i = events.length - 1; i >= 0 && texts.length < CONV_MAX_MESSAGES; i -= 1) {
    const event = events[i]
    if (!event || typeof event.type !== 'string') continue

    let text = ''
    if (event.type === 'user/message') {
      const source = event.data && event.data.source
      if (source && source.kind && source.kind !== 'user') continue
      text = messageText(event.data)
      if (!task && isSubstantiveTask(text)) task = taskText(text)
    } else if (event.type === 'assistant/message') {
      text = messageText(event.data && event.data.message)
    } else {
      continue
    }

    if (!text.trim()) continue
    if (seq < 0) seq = event.seq

    const sliced = text.slice(0, CONV_MESSAGE_CHARS)
    texts.push(sliced)
    chars += sliced.length
    if (chars >= CONV_MAX_CHARS) break
  }

  return { texts, seq, task }
}

function conversationFor(session, sessionId) {
  const { texts, seq, task } = recentConversation(session)
  const hit = convCache.get(sessionId)
  if (hit && hit.seq === seq) return hit

  const keywords = extractKeywords(texts, 30)
  const entry = { seq, keywords, task }
  convCache.set(sessionId, entry)
  return entry
}


function publicDoc(doc) {
  const out = {
    kind: doc.kind || KIND_DOC,
    path: doc.path,
    rel: doc.rel,
    name: doc.name,
    title: doc.title,
    summary: doc.summary,
    size: typeof doc.size === 'number' ? doc.size : null,
    mtimeMs: doc.mtimeMs,
    score: typeof doc.score === 'number' ? doc.score : null,
  }
  if (Array.isArray(doc.matches) && doc.matches.length > 0) out.matches = doc.matches
  return out
}

let controlRegistry = createControlRegistry(null)

let semanticEngine = createSemanticEngine({ store: null })

const gitReader = createGitReader()

async function semanticPassFor(root, input) {
  const status = await semanticEngine.ready()
  const requested = input.retrieval === 'hybrid' ? 'hybrid' : 'lexical'
  if (requested === 'hybrid' && input.applies !== true) {
    return {
      mode: 'lexical', requested, configured: status.configured, available: null,
      reason: 'not-applicable', candidates: 0, provider: status.provider, rels: [],
    }
  }
  if (requested !== 'hybrid') {
    return {
      mode: 'lexical', requested, configured: status.configured, available: null,
      reason: null, candidates: 0, provider: status.provider, rels: [],
    }
  }
  const query = (input.queryText && String(input.queryText).trim())
    || (input.task && String(input.task).trim())
    || (Array.isArray(input.keywords) ? input.keywords.join(' ') : '')
  try {
    const result = await semanticEngine.pass({ root, query, docs: input.docs })
    const ok = result.available === true
    return {
      mode: ok ? 'hybrid' : 'lexical',
      requested,
      configured: !!result.provider,
      available: ok,
      reason: ok ? null : (result.reason || 'unavailable'),
      candidates: ok ? result.candidates : 0,
      provider: result.provider,
      rels: ok ? result.rels : [],
    }
  } catch {
    return {
      mode: 'lexical', requested, configured: true, available: false,
      reason: 'bad-response', candidates: 0, provider: status.provider, rels: [],
    }
  }
}

function publicSemantic(row) {
  return {
    mode: row.mode,
    requested: row.requested,
    configured: !!row.configured,
    available: row.available === null ? null : !!row.available,
    reason: row.reason || null,
    candidates: Number(row.candidates) || 0,
    provider: row.provider || null,
  }
}

export async function scan(root, limit, options = {}) {
  const hostRoot = hostPathOf(root)

  const wantRelevance = options.sort === 'relevance'
  const sessionId = options.sessionId || ''
  let keywords = NO_KEYWORDS
  let mode = 'time'
  let matched = []
  let task = ''
  let queryText = ''

  if (wantRelevance) {
    const explicitQuery = typeof options.query === 'string' ? options.query.trim() : ''
    if (explicitQuery) {
      keywords = extractKeywords([explicitQuery], 30)
      queryText = explicitQuery
    } else {
      const conv = conversationFor(options.session, sessionId)
      keywords = conv.keywords
      task = conv.task
      queryText = conv.task
    }
    mode = keywords.length > 0 ? 'relevance' : 'time'
  }


  const collected = await collectDocs(hostRoot, { index: mode !== 'relevance' })

  const kind = options.kind === 'all' || options.kind === 'media'
    || options.kind === 'code' || options.kind === 'context'
    ? options.kind
    : 'doc'
  let pool
  let truncated
  if (kind === 'media') {
    pool = collected.media
    truncated = collected.mediaTruncated
  } else if (kind === 'code') {
    pool = collected.code
    truncated = collected.codeTruncated
  } else if (kind === 'context') {
    pool = collected.docs.concat(collected.code).sort((a, b) => b.mtimeMs - a.mtimeMs)
    truncated = collected.truncated || collected.codeTruncated
  } else if (kind === 'all') {
    pool = collected.docs.concat(collected.code, collected.media)
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
    truncated = collected.truncated || collected.codeTruncated || collected.mediaTruncated
  } else {
    pool = collected.docs
    truncated = collected.truncated
  }

  const excluded = options.excluded instanceof Set
    ? options.excluded
    : excludedSet(controlRegistry.controlOf(root))
  let controlSkipped = 0
  let controlAlive = null
  if (excluded.size > 0) {
    const before = pool.length
    pool = pool.filter((doc) => !excluded.has(doc.rel))
    controlSkipped = before - pool.length
    controlAlive = new Set()
    for (const doc of collected.docs.concat(collected.code, collected.media)) {
      if (excluded.has(doc.rel)) controlAlive.add(doc.rel)
    }
  }

  const semantic = await semanticPassFor(root, {
    retrieval: options.retrieval === 'hybrid' ? 'hybrid' : 'lexical',
    applies: mode === 'relevance',
    queryText,
    keywords,
    task,
    docs: pool,
  })

  if (semantic.mode === 'hybrid' && semantic.rels.length > 0) {
    const semanticRels = new Set(semantic.rels)
    for (const doc of pool) if (semanticRels.has(doc.rel)) doc.semantic = true
  }

  let ordered
  let topic = ''
  if (mode === 'relevance') {
    await hydrateBodies(pool, hostRoot)
    const now = Date.now()
    const ranked = rankByRelevance(pool, keywords, now)
    ordered = ranked.docs
    for (const doc of ordered) {
      const tf = passageTfOf(doc)
      if (tf) doc.passageTf = tf
    }
    const stop = Math.min(ordered.length, PASSAGE_WINDOW)
    for (let i = 0; i < stop; i++) {
      const matches = passageMatchesFor(ordered[i], keywords, now)
      if (matches.length > 0) ordered[i].matches = matches
    }
    topic = topicLabel(ranked.label)
    matched = ranked.matched
  } else {
    ordered = pool.map((doc) => ({ ...doc, score: null }))
  }

  const out = {
    ok: true,
    root,
    hostRoot,
    kind,
    total: ordered.length,
    truncated,
    sessionId,
    mode,
    topic,
    keywords: mode === 'relevance' ? matched.slice(0, 8) : [],
    ranked: mode === 'relevance' ? ordered : [],
    task: mode === 'relevance' ? task : '',
    semantic: publicSemantic(semantic),
    docs: ordered.slice(0, limit).map(publicDoc),
    allDocs: ordered,
    contextCorpus: collected.docs.concat(collected.code),
    stats: {
      ...collected.stats, scanMs: collected.scanMs, corpusSize: ordered.length, controlSkipped, controlAlive,
      semantic,
    },
  }
  scanMemoState = { root, at: Date.now(), payload: out }
  return out
}

const SCAN_MEMO_TTL_MS = 8000
let scanMemoState = null

export function scanMemo() {
  if (!scanMemoState) return null
  if (Date.now() - scanMemoState.at > SCAN_MEMO_TTL_MS) return null
  return { root: scanMemoState.root, at: scanMemoState.at }
}

export function resetScanMemo() {
  scanMemoState = null
}

export function resetGitReaderCache() {
  gitReader.reset()
}

export async function corpusForChanges(root, fallback) {
  const memo = scanMemoState
  if (memo && memo.root === root && Date.now() - memo.at <= SCAN_MEMO_TTL_MS) return memo.payload
  return scan(root, fallback.limit, fallback.options)
}

export function publicScanPayload(payload) {
  if (!payload || typeof payload !== 'object') return payload
  const { ranked, task, allDocs, contextCorpus, stats, ...rest } = payload
  void ranked
  void task
  void allDocs
  void contextCorpus
  void stats
  return rest
}

/**
 * 按需建引用图。
 *
 * `withLinks` 为假时**连图都不建** —— 媒体档 / 时间序 / 悬停浮层的条数不需要分层，
 * 不该为它们读全库（这是 §二十「不要为了 Context Pack 再扫描一次整个 Workspace」
 * 那条要求的一半；另一半是复用 `rankByRelevance` 已经算好的名次与命中词）。
 *
 * `read` 用文档记录上现成的 `head`（`collectDocs` 解析 title / summary 时已经读过
 * 同样的 16KB）—— **零额外 I/O**。代价是只看头部 16KB，长文档尾部的引用会漏，
 * 但那只影响「哪些邻居进 Supporting」，不影响任何一篇的名次。
 *
 * v0.19：**入图的一律只看 Markdown**（`buildLinkGraph` 自己也只认 `.md` 目标）。
 * 代码不进图有两个理由，都不是洁癖：
 *   1. 引用图是 `.md` 与 `.md` 之间的关系（`links.js` 的解析规则就是为中文文档语料
 *      量出来的）。把代码的正文塞进这个索引没有语义，只会让 basename 歧义变多。
 *   2. 更重要的是**不能给代码开一条新的入围路径**。代码进 Supporting 的唯一正当理由
 *      应当是「任务检索命中了它」；如果它还能靠「正文里恰好写了一句 `docs/X.md`」
 *      进 Supporting，那就成了「因为它是代码所以特别」的反面 —— 一条不打分的后门。
 *
 * @param {string} root - 工作区根
 * @param {boolean} withLinks - 是否要引用关系
 * @param {Map<string, object>} byRel - 本次扫描到的产物（按 rel）
 * @returns {Promise<object|null>} 图或 null
 */
async function linkGraphFor(root, withLinks, byRel) {
  if (!withLinks) return null
  try {
    return await buildLinkGraph(root, {
      list: async () => ({
        docs: [...byRel.values()].filter((doc) => doc.kind === KIND_DOC),
        truncated: false,
      }),
      read: async (_root, rel) => {
        const entry = byRel.get(rel)
        if (!entry) return { ok: false }
        if (typeof entry.head !== 'string') return { ok: false }
        return { ok: true, text: entry.head }
      },
    })
  } catch {
    return null
  }
}

export async function buildContextFor(root, options = {}) {
  const ranked = Array.isArray(options.ranked) ? options.ranked : []
  const total = Number.isInteger(options.total) ? options.total : ranked.length
  const task = typeof options.task === 'string' ? options.task : ''
  const empty = () => buildContext({ ranked: [], topic: options.topic || '', task, total })
  if (ranked.length === 0) return empty()

  const byRel = new Map()
  for (const doc of ranked) {
    if (doc && doc.rel) byRel.set(String(doc.rel), doc)
  }

  const graph = await linkGraphFor(root, options.withLinks !== false, byRel)
  const facts = options.withRelations === false ? null : buildRelationFacts(byRel, { root })
  const pack = buildContext({
    ranked, topic: options.topic || '', task, total, graph,
    relations: facts ? facts.incident : null,
  })
  const withPin = applyPinOverride(pack, options.control || controlRegistry.controlOf(root))
  return withPin
}

export async function diffPayload(root, rel, input = {}) {
  const clean = String(rel || '')
  if (!clean) return { ok: false, code: 'knit/missing-rel' }
  const rootAbs = resolve(root)
  const abs = resolve(root, clean)
  if (abs !== rootAbs && !abs.startsWith(`${rootAbs}${sep}`)) {
    return { ok: false, code: 'knit/not-found' }
  }
  const reader = input.gitReader && typeof input.gitReader.readDiff === 'function'
    ? input.gitReader : gitReader
  const repos = await repositoryRoots(root)
  let repo = null
  let subRel = clean
  for (const candidate of repos) {
    if (!candidate.rel) { repo = candidate; subRel = clean; break }
    if (clean.startsWith(`${candidate.rel}/`)) {
      repo = candidate
      subRel = clean.slice(candidate.rel.length + 1)
      break
    }
  }
  if (!repo) repo = { root: rootAbs, rel: '' }
  const kind = classifyFile(clean).kind
  const status = typeof reader.readDetailed === 'function'
    ? await reader.readDetailed(repo.root).catch(() => null) : null
  const file = status && Array.isArray(status.files)
    ? status.files.find((item) => item && item.rel === subRel) : null
  const untracked = Boolean(file && Array.isArray(file.kinds) && file.kinds.includes('untracked'))
  if (untracked) {
    let buf = null
    try { buf = await readFile(abs) } catch { /* 读不到按失败 */ }
    if (!buf) return { ok: false, code: 'knit/diff-failed' }
    if (buf.includes(0)) return { ok: true, rel: clean, kind, added: 0, removed: 0, binary: true, truncated: false, lines: [] }
    const parts = buf.toString('utf8').split('\n')
    if (parts.length && parts[parts.length - 1] === '') parts.pop()
    const truncated = parts.length > MAX_DIFF_LINES
    const shown = truncated ? parts.slice(0, MAX_DIFF_LINES) : parts
    return {
      ok: true, rel: clean, kind, added: shown.length, removed: 0, binary: false, truncated,
      lines: shown.map((text, i) => ({ type: 'add', oldNo: null, newNo: i + 1, text })),
    }
  }
  if (typeof reader.readDiff !== 'function') return { ok: false, code: 'knit/diff-failed' }
  const diff = await reader.readDiff(repo.root, subRel)
  if (!diff.available) return { ok: false, code: 'knit/diff-failed' }
  const binary = /^Binary files /m.test(diff.stdout)
  if (binary) {
    return { ok: true, rel: clean, kind, added: 0, removed: 0, binary: true, truncated: false, lines: [] }
  }
  const parsed = parseUnifiedDiff(diff.stdout, { maxLines: MAX_DIFF_LINES })
  return {
    ok: true, rel: clean, kind,
    added: parsed.added, removed: parsed.removed,
    binary: false, truncated: parsed.truncated,
    lines: parsed.lines,
  }
}

async function repositoryRoots(root) {
  const abs = resolve(root)
  const hasGit = async (dir) => {
    try {
      const info = await stat(join(dir, '.git'))
      return info.isDirectory() || info.isFile()
    } catch { return false }
  }
  if (await hasGit(abs)) return [{ root: abs, rel: '' }]
  let entries = []
  try { entries = await readdir(abs, { withFileTypes: true }) } catch { return [] }
  const out = []
  for (const entry of entries.slice().sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const child = join(abs, entry.name)
    if (await hasGit(child)) out.push({ root: child, rel: entry.name })
    if (out.length >= 8) break
  }
  return out
}

export async function statusPayload(root, input = {}) {
  const reader = input.gitReader && typeof input.gitReader.readDetailed === 'function'
    ? input.gitReader
    : gitReader
  const rootAbs = resolve(root)
  const repos = await repositoryRoots(root)
  if (repos.length === 0) repos.push({ root: rootAbs, rel: '' })

  const MAX_STATUS_FILES = 100
  const rows = []
  let available = false
  let reason = null
  let filesTotal = 0
  let truncated = false
  let statsAvailable = true
  for (const repo of repos) {
    const changeSet = typeof reader.readDetailed === 'function'
      ? await reader.readDetailed(repo.root)
      : await reader.read(repo.root)
    if (!changeSet || changeSet.available !== true) {
      if (!reason && changeSet && changeSet.reason) reason = changeSet.reason
      continue
    }
    available = true
    filesTotal += Number(changeSet.filesTotal) || 0
    truncated = truncated || changeSet.truncated === true
    statsAvailable = statsAvailable && changeSet.statsAvailable === true
    const rawFiles = Array.isArray(changeSet.files) ? changeSet.files : []
    for (const file of rawFiles) {
      if (!file || file.isDir === true) continue
      const subRel = String(file.rel || '')
      if (!subRel) continue
      const rel = repo.rel ? `${repo.rel}/${subRel}` : subRel
      const abs = resolve(root, rel)
      if (abs !== rootAbs && !abs.startsWith(`${rootAbs}${sep}`)) continue
      const kinds = Array.isArray(file.kinds) ? file.kinds.slice() : []
      const untracked = kinds.includes('untracked')
      const deleted = kinds.includes('deleted')
      const classified = classifyFile(rel)
      const kind = classified.kind
      const previewable = !deleted && classified.previewable === true
      let mtimeMs = 0
      let bytes = 0
      if (!deleted) {
        const info = await stat(abs).catch(() => null)
        if (info && info.isFile()) { mtimeMs = info.mtimeMs || 0; bytes = info.size || 0 }
      }
      let added = Number.isFinite(file.added) ? file.added : null
      let removed = Number.isFinite(file.deleted) ? file.deleted : null
      let binary = file.binary === true
      if (untracked && !deleted) {
        try {
          const buf = await readFile(abs)
          if (buf.length <= 512 * 1024 && !buf.includes(0)) {
            const text = buf.toString('utf8')
            added = text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
            removed = 0
            binary = false
          } else {
            binary = true
          }
        } catch { /* 读不到就只给状态，不给行数 */ }
      }
      rows.push({
        rel,
        repo: repo.rel,
        ...(file.origRel ? { origRel: repo.rel ? `${repo.rel}/${file.origRel}` : file.origRel } : {}),
        kinds,
        kind,
        previewable,
        untracked,
        deleted,
        added,
        removed,
        binary,
        mtimeMs,
        bytes,
      })
    }
  }
  if (!available) {
    return {
      ok: true,
      mode: 'status',
      git: { available: false, reason: reason || 'not-a-repo', filesTotal: 0, truncated: false, statsAvailable: false, files: [] },
    }
  }
  rows.sort((a, b) => {
    if (a.mtimeMs !== b.mtimeMs) return b.mtimeMs - a.mtimeMs
    return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0
  })
  const limited = rows.slice(0, MAX_STATUS_FILES)
  return {
    ok: true,
    mode: 'status',
    git: {
      available: true,
      reason: null,
      filesTotal,
      truncated: truncated || rows.length > MAX_STATUS_FILES,
      statsAvailable,
      files: limited,
    },
  }
}

/**
 * v0.25 · **Git 变更关联**：独立接口 `/knit/api/changes` 的载荷构造函数。
 *
 * 它**不碰** Context Pack：不改三层、不改固定区、不改编号、不改排序 —— 那份包由
 * `buildContextFor()` 原样产出，两条路径唯一的交汇点是「同一个工作区扫描结果」与
 * 「同一张关系事实表」。
 *
 * **数据结构是专用的**（不是 Context Pack 条目，也不复用 `provenance` / `reason` 那套词汇）：
 *
 * ```
 * { ok, root, hostRoot, mode: 'changes',
 *   git:   { available, reason, filesTotal, truncated, files: [{rel, kinds[], origRel?}] },
 *   links: [ { target,            // 关联目标（工作区相对路径）
 *              kind, source,       // 目标自身的分类（宿主给，客户端不看扩展名）
 *              title, summary, mtimeMs,
 *              evidence: [ { origin,   // **变更起点**：牵出这条关联的那个被改过的文件
 *                            type,     // 关系类型：references | imports | tests | documents
 *                            dir,      // 方向（见下）：相对**目标**而言
 *                            line } ], // **真实存在时**才给行号；`tests` 是文件名约定 ⇒ null
 *              evidenceTotal, types } ],
 *   linksTotal, unresolved: [rel], outOfScope: [rel] }
 * ```
 *
 * ⚠️ `dir` 是必需的第五个字段，不是冗余：没有它，「`src/foo.ts` 与 `docs/guide.md` 之间的
 * `documents` 边」读起来会分不清**谁提到谁**（`dir='in'` = 起点指向目标；`dir='out'` = 目标
 * 指向起点）。它与 v0.21 行级证据里的 `dir` 逐字同源，所以客户端**不需要第二条渲染路径**。
 *
 * @param {string} root - 工作区根
 * @param {{corpus: Array<object>, changeSet?: object, gitReader?: object}} input
 *   `corpus` = `scan()` 给的**不分档**候选集（文档 + 代码）；`changeSet` 只在测试里注入
 * @returns {Promise<object>} 这个接口的完整载荷（**任何情况下都不抛**）
 */
export async function changesPayload(root, input = {}) {
  const corpus = Array.isArray(input.corpus) ? input.corpus : []
  const reader = input.gitReader && typeof input.gitReader.read === 'function' ? input.gitReader : gitReader
  const changeSet = input.changeSet && typeof input.changeSet === 'object'
    ? input.changeSet
    : await reader.read(root)
  const git = {
    available: changeSet.available === true,
    reason: changeSet.reason || null,
    filesTotal: Number(changeSet.filesTotal) || 0,
    truncated: changeSet.truncated === true,
    files: (Array.isArray(changeSet.files) ? changeSet.files : []).slice(0, MAX_REPORTED_FILES)
      .map((f) => ({ rel: f.rel, kinds: Array.isArray(f.kinds) ? f.kinds : [], ...(f.origRel ? { origRel: f.origRel } : {}) })),
  }
  const shell = { ok: true, mode: 'changes', git, links: [], linksTotal: 0, unresolved: [], outOfScope: [] }
  if (!git.available) return shell

  const corpusRels = new Set(corpus.map((d) => String(d.rel)))
  const docOf = new Map(corpus.map((d) => [String(d.rel), d]))
  const { seeds, gone, outside, seedRels } = splitSeeds(changeSet, corpusRels)
  if (seedRels.length === 0) return { ...shell, outOfScope: outside }

  const exclude = new Set(seeds)

  const candidates = gone.length > 0 ? [...corpus, ...ghostCandidates(gone)] : corpus
  const facts = buildRelationFacts(candidates, { root })
  const projected = projectChangeRelated({
    seeds: seedRels, incident: facts.incident, itemRels: corpusRels, exclude, limit: MAX_CHANGE_RELATED,
  })
  const links = projected.related.map((row) => {
    const doc = docOf.get(row.rel)
    if (!doc) return null
    const evidence = row.evidence.map((e) => ({
      origin: e.other,
      type: e.type,
      dir: e.dir,
      line: Number.isInteger(e.line) ? e.line : null,
    }))
    return {
      target: row.rel,
      kind: doc.kind || KIND_DOCUMENT,
      source: sourceTypeOf(row.rel),
      title: doc.title || row.rel,
      summary: doc.summary == null ? '' : String(doc.summary),
      mtimeMs: Number.isFinite(doc.mtimeMs) ? doc.mtimeMs : 0,
      evidence,
      evidenceTotal: row.evidenceTotal,
      types: row.types,
    }
  }).filter(Boolean)
  return {
    ...shell,
    links,
    linksTotal: projected.relatedTotal,
    unresolved: projected.unresolved.filter((rel) => corpusRels.has(rel)),
    outOfScope: outside,
  }
}

function withStats(pack) {
  const primary = Array.isArray(pack.primary) ? pack.primary : []
  const supporting = Array.isArray(pack.supporting) ? pack.supporting : []
  const related = Array.isArray(pack.related) ? pack.related : []
  return {
    ...pack,
    summary: {
      primary: primary.length,
      supporting: supporting.length,
      related: related.length,
      shown: primary.length + supporting.length + related.length,
      matched: pack.totals ? pack.totals.matched : 0,
      total: pack.totals ? pack.totals.total : 0,
    },
  }
}

async function contextPayload(root, payload, sort, kind) {
  const contextKind = kind === 'doc' || kind === 'code' || kind === 'context' || kind === 'all'
  if (!payload || payload.mode !== 'relevance' || sort !== 'relevance' || !contextKind) return null
  const ranked = (Array.isArray(payload.ranked) ? payload.ranked : [])
    .filter((doc) => doc && doc.kind !== KIND_IMAGE && doc.kind !== KIND_VIDEO)
  if (ranked.length === 0) return null
  try {
    const pack = await buildContextFor(root, {
      ranked,
      topic: payload.topic,
      task: payload.task,
      total: payload.total,
      withLinks: (kind === 'doc' || kind === 'all') && ranked.some((doc) => Number(doc.raw) > 0),
    })
    return withStats(pack)
  } catch {
    return null
  }
}

export async function readDocument(root, rel) {
  const base = resolve(root)
  const abs = resolve(base, rel)
  if (abs !== base && !abs.startsWith(base + sep)) {
    return { ok: false, code: ERROR_CODES.outsideWorkspace }
  }
  const name = abs.split(sep).pop() || abs
  const info = classifyFile(name)
  if (!isPreviewKind(info.kind)) return { ok: false, code: ERROR_CODES.notPreviewable }

  let st
  try {
    st = await stat(abs)
  } catch {
    return { ok: false, code: ERROR_CODES.notFound }
  }
  if (!st.isFile()) return { ok: false, code: ERROR_CODES.notAFile }

  const buf = await readFile(abs)
  const truncated = buf.length > DOC_MAX_BYTES
  const text = buf.subarray(0, DOC_MAX_BYTES).toString('utf8')

  const relPath = relative(base, abs).split(sep).join('/')
  const payload = {
    ok: true,
    rel: relPath,
    path: hostPathOf(abs),
    kind: info.kind,
    language: info.language,
    title: info.kind === KIND_DOC ? parseMarkdown(text, name).title : name,
    bytes: buf.length,
    truncated,
    text,
  }
  if (info.kind === KIND_CODE && !info.sourceMap) {
    try {
      const mapStat = await stat(`${abs}.map`)
      if (mapStat.isFile()) payload.mapRel = `${relPath}.map`
    } catch {
    }
  }
  return payload
}

export async function mediaInfo(root, rel) {
  const base = resolve(root)
  const abs = resolve(base, rel)
  if (abs !== base && !abs.startsWith(base + sep)) {
    return { ok: false, code: ERROR_CODES.outsideWorkspace }
  }

  const ext = (abs.split('.').pop() || '').toLowerCase()
  let kind = KIND_IMAGE
  let type = IMAGE_TYPES.get(ext)
  if (!type) {
    kind = KIND_VIDEO
    type = VIDEO_TYPES.get(ext)
  }
  if (!type) return { ok: false, code: ERROR_CODES.mediaOnly }

  let st
  try {
    st = await stat(abs)
  } catch {
    return { ok: false, code: ERROR_CODES.notFound }
  }
  if (!st.isFile()) return { ok: false, code: ERROR_CODES.notAFile }
  if (kind === KIND_IMAGE && st.size > MAX_IMAGE_BYTES) {
    return { ok: false, code: ERROR_CODES.imageTooLarge }
  }
  if (kind === KIND_VIDEO && st.size > MAX_VIDEO_BYTES) {
    return { ok: false, code: ERROR_CODES.mediaTooLarge }
  }

  return { ok: true, abs, kind, type, size: st.size }
}

export function parseRange(header, size) {
  if (!header || size <= 0) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim())
  if (!m) return null
  const startRaw = m[1]
  const endRaw = m[2]
  if (startRaw === '' && endRaw === '') return null

  if (startRaw === '') {
    const suffix = Number(endRaw)
    if (!Number.isInteger(suffix) || suffix <= 0) return null
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }

  const start = Number(startRaw)
  if (!Number.isInteger(start) || start < 0 || start >= size) return null
  let end = endRaw === '' ? size - 1 : Number(endRaw)
  if (!Number.isInteger(end) || end < start) end = size - 1
  end = Math.min(end, size - 1)
  return { start, end }
}

function rootOfSession(session) {
  let root = ''
  try {
    if (session && session.header && typeof session.header.cwd === 'string') root = session.header.cwd
  } catch { /* 取不到 cwd 就走兜底根 */ }
  if (!root) root = process.cwd()
  if (root.startsWith('~')) root = join(homedir(), root.slice(1))
  return resolve(root)
}

/**
 * 交给宿主去「打开 / 定位」的路径必须**展开所有符号链接**。
 *
 * 判据在 DSH 自己那里：`dsh-api-session-controller` 的 `verifyDesktopPath()` 把路径送进
 * `ctx.fs`，要求
 * `fs.processPath(await fs.resolve(fs.processPathFromHostPath(p))) === p`；
 * 而 `dsh-fs-local` 的 `resolve()` 落的是 `realpath()`。也就是说 ——
 * **路径里只要有一个符号链接没展开，宿主就回
 * `gateway/bad-request / Path has no verified Host path`**，
 * 客户端把它显示成「打开失败：Path has no verified Host path」。
 *
 * 会话的工作区根完全可能是符号链接（实测：`DSH_Skill_Trace -> 10_DSH_Skill_Trace`），
 * 于是「打开」这条路必须另外给一份 canonical 路径。
 * **显示与检索仍用会话原本那个 root** —— 用户看到的是自己选的那条路径，
 * 只有交给宿主打开的路径要展开。
 *
 * 文件不存在时 `realpathSync` 会抛；调用点都在 `stat` 成功之后，兜底返回原路径，
 * 免得把一次「打不开」升级成接口 500。
 *
 * @param {string} path - 绝对路径
 * @returns {string} 展开符号链接后的绝对路径
 */
function hostPathOf(path) {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

function workspaceRootOf(webCtx, sessionId) {
  let session
  try {
    session = sessionId && typeof webCtx.sessions.get === 'function'
      ? webCtx.sessions.get(sessionId)
      : undefined
  } catch { /* 会话查不到就走兜底根 */ }
  return rootOfSession(session)
}

function sessionOf(webCtx, sessionId) {
  try {
    return sessionId && typeof webCtx.sessions.get === 'function' ? webCtx.sessions.get(sessionId) : undefined
  } catch {
    return undefined
  }
}

function isLoopback(address) {
  if (!address) return false
  return address === '::1' || address === '127.0.0.1' || address.startsWith('::ffff:127.')
}

function readJsonBody(req, limit = 8192) {
  return new Promise((resolve) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        resolve(null)
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (size === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        resolve(null)
      }
    })
    req.on('error', () => resolve(null))
  })
}

function relInside(root, rel) {
  if (typeof rel !== 'string' || rel.length === 0 || rel.length > 1024) return false
  if (rel.startsWith('/') || rel.includes('\0')) return false
  const base = resolve(root)
  const abs = resolve(base, rel)
  return abs !== base && abs.startsWith(base + sep)
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(text)
}

function sendMedia(req, res, info) {
  const part = parseRange(req.headers.range, info.size)
  const headers = {
    'content-type': info.type,
    'accept-ranges': 'bytes',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; sandbox",
  }

  let stream
  if (part) {
    headers['content-range'] = `bytes ${part.start}-${part.end}/${info.size}`
    headers['content-length'] = part.end - part.start + 1
    res.writeHead(206, headers)
    stream = createReadStream(info.abs, { start: part.start, end: part.end })
  } else {
    headers['content-length'] = info.size
    res.writeHead(200, headers)
    stream = createReadStream(info.abs)
  }

  stream.on('error', () => {
    try { stream.destroy() } catch { /* 已关闭 */ }
    try { res.destroy() } catch { /* 已关闭 */ }
  })
  req.on('close', () => { try { stream.destroy() } catch { /* 已关闭 */ } })
  stream.pipe(res)
}


const feedbackStore = createStore()

const attachmentStore = createAttachmentStore()

const deliverableStore = createDeliverableStore()

const deliverablesBackfilled = new Set()

function backfillDeliverables(session, sessionId) {
  if (!sessionId || deliverablesBackfilled.has(sessionId)) return
  if (!session || session.id !== sessionId) return
  deliverablesBackfilled.add(sessionId)
  while (deliverablesBackfilled.size > MAX_DELIVERABLE_SESSIONS) {
    deliverablesBackfilled.delete(deliverablesBackfilled.values().next().value)
  }
  try {
    if (typeof session.snapshotEvents !== 'function') return
    const rawRoot = rootOfSession(session)
    const root = hostPathOf(rawRoot)
    for (const event of (session.snapshotEvents() || [])) deliverableStore.note(sessionId, event, root, rawRoot)
  } catch { /* 回填失败 = Local 少列几条历史交付，不影响 Global / 面板 */ }
}

export function resetDeliverables() {
  deliverableStore.reset()
  deliverablesBackfilled.clear()
}

/**
 * Local scope: list only files THIS session explicitly delivered via present.
 * Metadata comes from the session's deliverable events; disk is touched only
 * to drop missing files and obtain current stat facts. No directory scan.
 */
export async function localDeliverablesPayload(root, session, sessionId, limit = MAX_DELIVERABLES_PER_SESSION) {
  const hostRoot = hostPathOf(root)
  backfillDeliverables(session, sessionId)
  const sorted = deliverableStore.list(sessionId).slice().sort((a, b) => (b.time - a.time) || (b.seq - a.seq) || a.rel.localeCompare(b.rel))
  const docs = []
  for (const item of sorted) {
    try {
      const abs = resolve(hostRoot, item.rel)
      const st = await stat(abs)
      if (!st.isFile()) continue
      const info = classifyFile(item.rel)
      const name = item.rel.split('/').pop() || item.rel
      docs.push({
        rel: item.rel,
        path: abs,
        name,
        title: name,
        kind: info.kind === KIND_IGNORED ? KIND_DOCUMENT : info.kind,
        language: info.language,
        previewableByKnit: info.previewable,
        summary: item.description || '',
        description: item.description || '',
        size: st.size,
        mtimeMs: Number.isFinite(st.mtimeMs) ? st.mtimeMs : item.time,
        presentedAt: item.time,
        turn: item.turn,
        score: null,
      })
    } catch { /* 已删除 / 不可访问的交付不列出 */ }
  }
  const max = Math.min(Math.max(Number(limit) || MAX_DELIVERABLES_PER_SESSION, 1), MAX_DELIVERABLES_PER_SESSION)
  return {
    ok: true,
    scope: 'local',
    root,
    hostRoot,
    sessionId,
    mode: 'deliverables',
    total: docs.length,
    truncated: docs.length > max,
    docs: docs.slice(0, max),
  }
}

const attachmentBackfilled = new Set()

function backfillAttachments(session, sessionId) {
  if (!sessionId || attachmentBackfilled.has(sessionId)) return
  if (!session || session.id !== sessionId) return
  attachmentBackfilled.add(sessionId)
  try {
    if (typeof session.snapshotEvents !== 'function') return
    const events = session.snapshotEvents() || []
    for (const event of events) attachmentStore.note(sessionId, event)
  } catch { /* 回填失败 = 少几张历史图，绝不影响面板 */ }
}

export function resetAttachments() {
  attachmentStore.reset()
  attachmentBackfilled.clear()
}

async function sha256OfRel(root, rel) {
  try {
    const base = resolve(root)
    const abs = resolve(base, rel)
    if (abs !== base && !abs.startsWith(base + sep)) return ''
    const st = await stat(abs)
    if (!st.isFile() || !(st.size > 0) || st.size > MAX_IMAGE_BYTES) return ''
    const hash = createHash('sha256')
    const stream = createReadStream(abs)
    for await (const chunk of stream) hash.update(chunk)
    return hash.digest('hex')
  } catch {
    return ''
  }
}

let sessionsRef = null

function sessionFor(sessionId) {
  try {
    if (!sessionId || !sessionsRef || typeof sessionsRef.get !== 'function') return undefined
    return sessionsRef.get(sessionId)
  } catch {
    return undefined
  }
}

function mtimeOf(root, rel) {
  try {
    if (typeof root !== 'string' || !root) return null
    if (typeof rel !== 'string' || !rel) return null
    const st = statSync(resolve(root, rel))
    return Number.isFinite(st.mtimeMs) ? st.mtimeMs : null
  } catch {
    return null
  }
}

function onSessionEvent(session, event) {
  try {
    const sessionId = session && typeof session.id === 'string' ? session.id : ''
    if (!sessionId || !event) return
    attachmentStore.note(sessionId, event)
    {
      const rawRoot = rootOfSession(session)
      deliverableStore.note(sessionId, event, hostPathOf(rawRoot), rawRoot)
    }
    if (!isAudited(feedbackStore, sessionId)) return
    const root = rootOfSession(session)
    ingestEvents(feedbackStore, sessionId, [event], {
      root,
      stat: (rel) => mtimeOf(root, rel),
    })
  } catch { /* 记账坏了不许影响宿主 */ }
}

/**
 * 把会话**已经发生**的事件补进 store（v0.17 修订，用户拍板）。
 *
 * 为什么需要：记账闸门只在面板带 `usage=1`（或 `knit_docs` 传 `audit: true`）那一刻才开，
 * 而真实用法是**读完才想起来看面板**。那些读发生在闸门外，Knit 手上零证据，面板只能把它们
 * 显示成「未读」—— 那是**假话**（规格 §3：只讲事实，不讲推断）。所以开闸时把会话已有的历史
 * 一次性补进 store：宁可补记，不可诬告。
 *
 * ⚠️ 顺序是这个函数的一部分：**先记下手上这份包，再喂事件**。`recordRead()` 在事件入库那一刻
 * 就把归因（`tier` / `inside` / `epochId`）结算并**冻结**，之后不再重算。若先喂事件，那些读会在
 * 「一份快照都还没有」的状态下被冻成包外，而「它当时不在 Context Pack 里」正是我们**不知道**的事。
 * 先记包则快照 seq 自然是 `-1`（此刻 `state.seq` 也是 `-1`），补记的读归到「我们已知最早的那份包」。
 *
 * 代价与边界（都写在这里，免得日后被误解成「全量扫描」）：
 *   - 只在**开闸那一刻**读一次 `snapshotEvents()`，一个会话只做一次（`isBackfilled`）；
 *   - 仍然**零 I/O、零网络、零模型**：事件来自宿主内存，版本标记来自一次 `statSync`；
 *   - 仍然只在内存里（重启即丢），也仍然只在有人看的时候才发生；
 *   - `ingestEvents` 自己按 `seq` 水位去重，所以回填过的事件稍后再从订阅派发一次
 *     也不会重复计数（规格 §18 Case 12 的幂等性照旧）。
 *
 * @param {string} sessionId - 会话 id
 * @param {object} session - 宿主会话（要有 `snapshotEvents()`）
 * @param {object|null} [pack] - 此刻手上这份 Context Pack；给了就先记成第一份快照
 * @returns {number} 补进来的读条数（拿不到 / 已回填过 → 0）
 */
function backfillFeedback(sessionId, session, pack = null) {
  try {
    if (!sessionId || !session) return 0
    if (typeof session.snapshotEvents !== 'function') return 0
    if (isBackfilled(feedbackStore, sessionId)) return 0
    const events = session.snapshotEvents()
    if (!Array.isArray(events) || events.length === 0) return 0
    const root = rootOfSession(session)
    if (pack) noteSnapshot(feedbackStore, sessionId, pack)
    const result = ingestEvents(feedbackStore, sessionId, events, {
      root,
      stat: (rel) => mtimeOf(root, rel),
    })
    if (!result.ok) return 0
    markBackfilled(feedbackStore, sessionId)
    return result.reads
  } catch {
    return 0
  }
}

export function activateFeedback(sessionId, session = null, pack = null) {
  const ok = activateAudit(feedbackStore, sessionId)
  if (ok) backfillFeedback(sessionId, session, pack)
  return ok
}

export function feedbackActive(sessionId) {
  return isAudited(feedbackStore, sessionId)
}

export function publicUsage(usage, limit = 20, rels = null) {
  if (!usage || !usage.stats) return null
  const delta = usage.delta ? {
    appeared: usage.delta.appeared.slice(0, limit),
    disappeared: usage.delta.disappeared.slice(0, limit),
    moved: usage.delta.moved.slice(0, limit),
    taskChanged: !!usage.delta.taskChanged,
  } : null

  const source = usage.lifecycle && typeof usage.lifecycle === 'object' ? usage.lifecycle : {}
  const lifecycle = {}
  for (const rel of Object.keys(source)) {
    if (rels && !rels.has(rel)) continue
    const row = source[rel]
    if (!row) continue
    lifecycle[rel] = { status: row.status, count: row.count, lastReadAt: row.lastReadAt }
  }

  return {
    at: usage.at,
    epochId: usage.epochId,
    stats: { ...usage.stats, outsideReads: usage.stats.outsideReads.slice(0, limit) },
    delta,
    latestDelta: delta,
    recentRead: usage.recentRead ? { ...usage.recentRead } : null,
    outsideDocs: (Array.isArray(usage.outsideDocs) ? usage.outsideDocs : [])
      .slice(0, limit)
      .map((row) => ({ ...row })),
    lifecycle,
  }
}

const auditBridge = {
  usage(sessionId, mtimes) {
    try {
      if (!sessionId) return null
      return usageFor(feedbackStore, sessionId, { mtimes })
    } catch {
      return null
    }
  },
  summary(sessionId) {
    try {
      if (!sessionId) return ''
      return getAuditSummary(usageFor(feedbackStore, sessionId))
    } catch {
      return ''
    }
  },
  note(sessionId, pack) {
    try {
      if (!sessionId || !pack) return null
      activateAudit(feedbackStore, sessionId)
      backfillFeedback(sessionId, sessionFor(sessionId), pack)
      return noteSnapshot(feedbackStore, sessionId, pack, { at: Date.now() })
    } catch {
      return null
    }
  },
}

function controlBackendOf(storage) {
  try {
    const registry = storage && storage.backend
    if (!registry || typeof registry.get !== 'function') return null
    const named = typeof registry.names === 'function' ? registry.names() : []
    for (const candidate of ['json', ...named]) {
      try {
        const backend = registry.get(candidate)
        if (backend && backend.kv && typeof backend.kv.open === 'function') return backend
      } catch {
      }
    }
    return null
  } catch {
    return null
  }
}

export function apply(ctx) {
  ctx.on('session/event', onSessionEvent, { global: true })

  ctx.inject(['webServer', 'sessions'], (webCtx) => {
    sessionsRef = webCtx.sessions
    const handler = async (req, res) => {
      if (!isLoopback(req.socket?.remoteAddress)) {
        sendJson(res, 403, { ok: false, code: ERROR_CODES.loopbackOnly })
        return
      }
      const path = (req.url || '/').split('?')[0]
      const isControl = path === `${ROUTE_PREFIX}/api/control`
      const isSemantic = path === `${ROUTE_PREFIX}/api/semantic`
      const isWrite = isControl || isSemantic
      if (req.method !== (isWrite ? 'POST' : 'GET')) {
        sendJson(res, 405, { ok: false, code: ERROR_CODES.methodNotAllowed })
        return
      }

      const url = new URL(req.url || '/', 'http://localhost')
      const sessionId = url.searchParams.get('sessionId') || ''
      const root = workspaceRootOf(webCtx, sessionId)

      try {
        if (isSemantic) {
          const body = await readJsonBody(req)
          const raw = body && typeof body === 'object' ? body : {}
          const empty = !raw.kind && !raw.base && !raw.model
          const config = empty ? null : normalizeProviderConfig(raw)
          if (!empty && !config) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.badRequest })
            return
          }
          await semanticEngine.configure(config)
          const checked = config ? await semanticEngine.check() : { available: false, reason: 'no-provider' }
          sendJson(res, 200, {
            ok: true,
            configured: !!config,
            available: !!checked.available,
            reason: checked.available ? null : (checked.reason || 'probe-failed'),
          })
          return
        }
        if (isControl) {
          const body = await readJsonBody(req)
          const action = body && typeof body.action === 'string' ? body.action : ''
          const rel = body && typeof body.rel === 'string' ? body.rel : ''
          if (!CONTROL_ACTIONS.includes(action)) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.badRequest })
            return
          }
          if (!relInside(root, rel)) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.missingRel })
            return
          }
          const result = await controlRegistry.act(root, action, rel)
          sendJson(res, 200, {
            ok: true,
            action,
            rel,
            changed: result.changed,
            persisted: result.persisted,
            control: result.control,
          })
          return
        }
        if (url.pathname === `${ROUTE_PREFIX}/api/local`) {
          const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || MAX_DELIVERABLES_PER_SESSION, 1), MAX_DELIVERABLES_PER_SESSION)
          const payload = await localDeliverablesPayload(root, sessionOf(webCtx, sessionId), sessionId, limit)
          sendJson(res, 200, payload)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/recent`) {
          const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 20, 1), 100)
          const sort = url.searchParams.get('sort') === 'relevance' ? 'relevance' : 'time'
          const kindParam = url.searchParams.get('kind')
          const kind = kindParam === 'all' || kindParam === 'media' || kindParam === 'code'
            ? kindParam
            : 'doc'
          const payload = await scan(root, limit, {
            session: sessionOf(webCtx, sessionId), sessionId, sort, kind,
            retrieval: url.searchParams.get('retrieval') === 'hybrid' ? 'hybrid' : 'lexical',
          })
          const body = publicScanPayload(payload)
          body.context = await contextPayload(root, payload, sort, kind)
          {
            await controlRegistry.ready(root)
            const state = controlRegistry.controlOf(root)
            const alive = payload.stats && payload.stats.controlAlive
            body.control = {
              pinned: state.pinned,
              excluded: state.excluded.map((item) => ({
                rel: item.rel, at: item.at, exists: alive ? alive.has(item.rel) : false,
              })),
              skipped: Number(payload.stats && payload.stats.controlSkipped) || 0,
              persisted: controlRegistry.persisted,
            }
          }
          if (sessionId && url.searchParams.get('usage') === '1') {
            activateFeedback(sessionId, sessionOf(webCtx, sessionId), body.context)
          }
          if (sessionId && feedbackActive(sessionId)) {
            const full = Array.isArray(payload.allDocs) && payload.allDocs.length > 0
              ? payload.allDocs
              : payload.docs
            const mtimes = new Map(full.map((doc) => [doc.rel, doc.mtimeMs]))
            const usage = auditBridge.usage(sessionId, mtimes)
            const rels = new Set([
              ...body.docs.map((doc) => doc.rel),
              ...((usage && Array.isArray(usage.outsideDocs) ? usage.outsideDocs : [])
                .map((row) => row.rel)),
            ])
            body.usage = publicUsage(usage, 20, rels)
            if (body.context) auditBridge.note(sessionId, body.context)
          }
          sendJson(res, 200, body)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/diff`) {
          const rel = url.searchParams.get('rel') || ''
          const payload = await diffPayload(root, rel)
          sendJson(res, payload.ok ? 200 : 404, payload)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/status`) {
          sendJson(res, 200, await statusPayload(root))
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/changes`) {
          const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 40, 1), 100)
          const sort = url.searchParams.get('sort') === 'time' ? 'time' : 'relevance'
          if (sort !== 'relevance') {
            sendJson(res, 200, {
              ok: true, mode: 'changes', sort,
              git: { available: false, reason: 'not-relevance-order', filesTotal: 0, truncated: false, files: [] },
              links: [], linksTotal: 0, unresolved: [], outOfScope: [],
            })
            return
          }
          const payload = await corpusForChanges(root, {
            limit,
            options: { session: sessionOf(webCtx, sessionId), sessionId, sort, kind: 'context' },
          })
          sendJson(res, 200, await changesPayload(root, { corpus: payload.contextCorpus }))
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/context`) {
          const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || MAX_DOCS, 1), MAX_DOCS)
          const sort = url.searchParams.get('sort') === 'time' ? 'time' : 'relevance'
          const kindParam = url.searchParams.get('kind')
          const kind = kindParam === 'all' || kindParam === 'media' || kindParam === 'code'
            ? kindParam
            : 'doc'
          const payload = await scan(root, limit, {
            session: sessionOf(webCtx, sessionId), sessionId, sort, kind,
          })
          const context = withStats(await buildContextFor(root, {
            ranked: Array.isArray(payload.ranked) ? payload.ranked : [],
            topic: payload.topic,
            task: payload.task,
            total: payload.total,
            withLinks: payload.mode === 'relevance' && kind === 'doc',
          }))
          if (sessionId && feedbackActive(sessionId)) {
            auditBridge.note(sessionId, context)
          }
          sendJson(res, 200, { ok: true, root, hostRoot: hostPathOf(root), mode: payload.mode, topic: payload.topic, context })
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/doc`) {
          const rel = url.searchParams.get('rel') || ''
          if (!rel) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.missingRel })
            return
          }
          const payload = await readDocument(root, rel)
          sendJson(res, payload.ok ? 200 : 404, payload)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/raw`) {
          const rel = url.searchParams.get('rel') || ''
          if (!rel) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.missingRel })
            return
          }
          const media = await mediaInfo(root, rel)
          if (!media.ok) {
            sendJson(res, 404, { ok: false, code: media.code })
            return
          }
          sendMedia(req, res, media)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/links`) {
          const rel = url.searchParams.get('rel') || ''
          if (!rel) {
            sendJson(res, 400, { ok: false, code: ERROR_CODES.missingRel })
            return
          }
          const graph = await buildLinkGraph(root, { list: collectDocs, read: readDocument })
          const payload = linksOf(graph, rel)
          sendJson(res, payload.ok ? 200 : 404, payload)
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/attachments`) {
          const sessionId = url.searchParams.get('sessionId') || ''
          backfillAttachments(sessionOf(webCtx, sessionId), sessionId)
          const items = sessionId ? attachmentStore.list(sessionId) : []
          if (!items.length) {
            sendJson(res, 200, { ok: true, items: [] })
            return
          }
          const mediaPayload = await scan(root, 40, {
            session: sessionOf(webCtx, sessionId), sessionId, sort: 'relevance', kind: 'media',
          })
          const scanDocs = (mediaPayload && mediaPayload.allDocs) || []
          const candidates = scanDocs
            .filter((doc) => doc && (doc.kind === KIND_IMAGE || doc.kind === KIND_VIDEO))
            .map((doc) => ({ rel: doc.rel, bytes: Number.isFinite(doc.size) ? doc.size : -1 }))
          const kept = await dropSaved(items, { candidates, sha256Of: (rel) => sha256OfRel(root, rel) })
          sendJson(res, 200, { ok: true, items: kept })
          return
        }

        if (url.pathname === `${ROUTE_PREFIX}/api/attachment`) {
          const sessionId = url.searchParams.get('sessionId') || ''
          const id = url.searchParams.get('id') || ''
          backfillAttachments(sessionOf(webCtx, sessionId), sessionId)
          const meta = sessionId && isAttachmentId(id) ? attachmentStore.get(sessionId, id) : undefined
          if (!meta) {
            sendJson(res, 404, { ok: false, code: ERROR_CODES.notFound })
            return
          }
          const abs = objectPath(attachmentsRoot(), id)
          const info = abs ? await stat(abs).catch(() => null) : null
          if (!info || !info.isFile() || !(info.size > 0) || info.size > MAX_ATTACHMENT_BYTES) {
            sendJson(res, 404, { ok: false, code: ERROR_CODES.notFound })
            return
          }
          sendMedia(req, res, { abs, type: meta.mediaType, size: info.size })
          return
        }

        sendJson(res, 404, { ok: false, code: ERROR_CODES.notFoundRoute })
      } catch (error) {
        sendJson(res, 500, { ok: false, code: ERROR_CODES.internal, detail: String((error && error.message) || error) })
      }
    }

    webCtx.effect(() => {
      const unregister = webCtx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler })
      console.log(`[${name}] route ready: ${ROUTE_PREFIX}/api/recent, ${ROUTE_PREFIX}/api/local, ${ROUTE_PREFIX}/api/doc, ${ROUTE_PREFIX}/api/raw, ${ROUTE_PREFIX}/api/links, ${ROUTE_PREFIX}/api/context, ${ROUTE_PREFIX}/api/status, ${ROUTE_PREFIX}/api/diff, ${ROUTE_PREFIX}/api/changes, ${ROUTE_PREFIX}/api/attachments, ${ROUTE_PREFIX}/api/attachment, ${ROUTE_PREFIX}/api/control (POST)`)
      return () => unregister()
    }, 'dsh-knit: host route')
  })

  ctx.inject(['storage'], (storageCtx) => {
    const backend = controlBackendOf(storageCtx.storage)
    const shared = sharedControlRegistry(backend)
    if (shared) controlRegistry = shared
    console.log(`[${name}] control storage: ${shared ? 'json backend attached' : 'memory-only'}`)

    const store = sharedIndexStore(backend)
    if (store) setIndexRegistry(store)
    console.log(`[${name}] index storage: ${store ? 'attached' : 'memory-only'}`)

    const semanticStore = sharedSemanticStore(backend)
    if (semanticStore) semanticEngine = createSemanticEngine({ store: semanticStore })
    console.log(`[${name}] semantic storage: ${semanticStore ? 'attached' : 'memory-only'}`)
  })

  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(
      () => registerKnitDocsTool(toolCtx, scan, readDocument, buildContextFor, auditBridge),
      'dsh-knit: knit_docs tool',
    )
    console.log(`[${name}] agent tool ready: knit_docs`)
  })
}
