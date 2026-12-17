/**
 * Knit v0.16 · **Context Feedback / Context Effectiveness**
 *
 * Context Pack 给了「应该先读什么」，这个模块回答**它之后真的被用了吗**。
 * 只有三个事实来源，全部是确定性的：
 *
 *   1. **Context Snapshot / Epoch** —— Knit 把一份 Context Pack 交出去的那一刻
 *      （工具调用 / 面板装配），记下当时的三层排序与它的 `epochId`。
 *   2. **Context Delta** —— 两次 Snapshot 之间，哪些文档进 / 出 / 换了层，以及 `fromEpoch → toEpoch`。
 *   3. **Read evidence** —— 会话事件流里**真实发生过的 `read` 工具调用**
 *      （`tool/call` 配对 `tool/result`，且 `message.isError !== true`）。
 *      搜索命中（`grep` / `glob`）**不算读过**。
 *
 * Usage 就是这三者的**连接**，而且连接发生在**读的那一刻**：
 * 每条 read 落库时就按 `snapshotAt(read.seq)` 结算出 `tierAtRead` / `rankAtRead` /
 * `insideAtRead` / `epochId` 并**冻结**。之后上下文再怎么变，历史归因都不许重算 ——
 * 「当前视图」与「历史视图」是两件事。
 *
 * ⚠️ 本模块**不碰 Retrieval**（BM25 / IDF / 关键词抽取 / 长度归一化 / freshness 一行不改），
 * 也**不落盘、不联网、不调模型、不写 memory、不自动干预上下文**。
 * 读证据的唯一来源是宿主派发的 `session/event`（v0.16 起）：本模块**自己**从不调用
 * `session.snapshotEvents()` —— 那个 API 已被 DSH 标记 deprecated
 * （「new production calls are prohibited」），而且它在 fork 会话上会把父会话继承来的
 * 前缀事件也算进来。代价是：订阅之前发生的事件不会自动进来。
 *
 * v0.17 修订：闸门开晚时（真实用法：读完才想起来看面板），宿主可以在**开闸那一刻**
 * 回填一次会话已有的事件（`markBackfilled()` 由宿主在 `ingestEvents()` 之后调用）。
 * 本模块仍然零 I/O、零网络、零模型 —— 事件是宿主喂进来的，它只多知道一件事：
 * 「这批读是补记的」。**顺序是这个机制的组成部分**：`recordRead()` 在事件入库那一刻就把
 * 归因冻结，所以宿主必须**先把手上那份包 `noteSnapshot()` 掉、再喂补记的事件**，
 * 否则那些读会在「一份快照都还没有」的状态下被冻成包外（规格 §6：不知道就不要说）。
 *
 * 这里**没有**：trajectory、span、runtime trace、reasoning、成功率、置信度、归一化评分、
 * quality score、memory 写入。Usage 不是分数，是计数与事实。
 *
 * @module feedback
 */
import { isAbsolute, relative, resolve, sep } from 'node:path'

export const MAX_SESSIONS = 24
export const MAX_READS_PER_SESSION = 200
export const MAX_SNAPSHOTS_PER_SESSION = 20
export const MAX_DELTAS_PER_SESSION = 50
export const MAX_PENDING_CALLS = 64

const TIERS = ['primary', 'supporting', 'related']
const READ_TOOL = 'read'


export function normalizeRel(root, candidate) {
  if (typeof candidate !== 'string') return ''
  const raw = candidate.trim()
  if (!raw || raw.length > 1024) return ''
  if (raw.includes('\0')) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return ''

  let rel = raw
  if (isAbsolute(rel)) {
    if (typeof root !== 'string' || !root) return ''
    const base = resolve(root)
    const abs = resolve(rel)
    if (abs !== base && !abs.startsWith(base + sep)) return ''
    rel = relative(base, abs)
  }

  rel = rel.split(sep).join('/')
  rel = rel.replace(/^\.\/+/, '').replace(/\/{2,}/g, '/')
  if (!rel || rel === '.') return ''
  if (rel === '..' || rel.startsWith('../')) return ''
  return rel
}


export function snapshotOf(pack, meta = {}) {
  const items = []
  for (const tier of TIERS) {
    const list = pack && Array.isArray(pack[tier]) ? pack[tier] : []
    list.forEach((item, index) => {
      const rel = item && typeof item.rel === 'string' ? item.rel : ''
      if (!rel) return
      items.push({ rel, tier, rank: index + 1 })
    })
  }
  const task = pack && typeof pack.task === 'string' ? pack.task : ''
  return {
    seq: Number.isInteger(meta.seq) ? meta.seq : -1,
    at: Number.isFinite(meta.at) ? meta.at : 0,
    topic: (pack && typeof pack.topic === 'string') ? pack.topic : '',
    task,
    total: (pack && pack.totals && Number.isInteger(pack.totals.total)) ? pack.totals.total : 0,
    items,
    sig: signatureOf(items, task),
  }
}

function signatureOf(items, task) {
  return [task, ...items.map((item) => `${item.tier}:${item.rank}:${item.rel}`)].join('\u0000')
}

export function diffContext(prev, next) {
  const before = indexOf(prev)
  const after = indexOf(next)
  const appeared = []
  const disappeared = []
  const moved = []

  for (const [rel, to] of after) {
    const from = before.get(rel)
    if (!from) appeared.push({ rel, tier: to.tier, rank: to.rank })
    else if (from.tier !== to.tier || from.rank !== to.rank) moved.push({ rel, from, to })
  }
  for (const [rel, from] of before) {
    if (!after.has(rel)) disappeared.push({ rel, tier: from.tier, rank: from.rank })
  }

  const taskChanged = ((prev && prev.task) || '') !== ((next && next.task) || '')
  return {
    appeared,
    disappeared,
    moved,
    taskChanged,
    fromEpoch: prev && Number.isInteger(prev.epochId) ? prev.epochId : null,
    toEpoch: next && Number.isInteger(next.epochId) ? next.epochId : null,
    stable: appeared.length === 0 && disappeared.length === 0 && moved.length === 0 && !taskChanged,
  }
}

function indexOf(snapshot) {
  const map = new Map()
  const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
  for (const item of items) map.set(item.rel, { tier: item.tier, rank: item.rank })
  return map
}


export function normalizeReadEvidence(events, options = {}) {
  const root = options.root
  const fromSeq = Number.isInteger(options.fromSeq) ? options.fromSeq : -1
  const pending = options.pending instanceof Map ? options.pending : new Map()
  const reads = []
  let cursor = fromSeq
  if (!Array.isArray(events)) return { reads, cursor, pending }

  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue
    const seq = Number.isInteger(event.seq) ? event.seq : -1
    if (seq < 0 || seq <= fromSeq) continue
    if (seq > cursor) cursor = seq

    if (event.type === 'tool/call') {
      const data = event.data || {}
      if (data.name !== READ_TOOL) continue
      const args = parseArguments(data.arguments)
      const rel = normalizeRel(root, args.file_path || args.path || args.filePath)
      const callId = typeof data.callId === 'string' ? data.callId : ''
      if (!rel || !callId) continue
      pending.set(callId, {
        rel,
        seq,
        time: Number.isFinite(event.time) ? event.time : 0,
      })
      while (pending.size > MAX_PENDING_CALLS) {
        const oldest = pending.keys().next().value
        if (oldest === callId) break
        pending.delete(oldest)
      }
    } else if (event.type === 'tool/result') {
      const message = (event.data && event.data.message) || {}
      const callId = String(
        message.toolCallId || (message.source && message.source.callId) || '',
      )
      if (!callId) continue
      const call = pending.get(callId)
      if (!call) continue
      pending.delete(callId)
      if (message.isError === true) continue
      reads.push({
        rel: call.rel,
        callId,
        callSeq: call.seq,
        seq,
        time: Number.isFinite(event.time) ? event.time : call.time,
      })
    }
  }

  return { reads, cursor, pending }
}

function parseArguments(raw) {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string' || !raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function createStore() {
  return { sessions: new Map(), order: [], audited: new Set() }
}

export function activateAudit(store, sessionId) {
  try {
    if (!store || !sessionId) return false
    stateOf(store, sessionId)
    store.audited.add(sessionId)
    while (store.audited.size > MAX_SESSIONS) {
      const oldest = store.audited.values().next().value
      if (oldest === sessionId) break
      store.audited.delete(oldest)
    }
    return true
  } catch {
    return false
  }
}

export function isAudited(store, sessionId) {
  return !!(store && sessionId && store.audited.has(sessionId))
}

export function markBackfilled(store, sessionId) {
  try {
    if (!store || !sessionId) return false
    stateOf(store, sessionId).backfilled = true
    return true
  } catch {
    return false
  }
}

export function isBackfilled(store, sessionId) {
  try {
    const state = store && sessionId ? store.sessions.get(sessionId) : null
    return !!(state && state.backfilled)
  } catch {
    return false
  }
}

function stateOf(store, sessionId) {
  let state = store.sessions.get(sessionId)
  if (!state) {
    state = {
      seq: -1,          // 已消费到的事件 seq（幂等游标；也是「当前水位」）
      pending: new Map(), // 已调用、还没结果的 read
      snapshots: [],    // 最近 MAX_SNAPSHOTS_PER_SESSION 份 Context Pack（每份 = 一个 Epoch）
      epochs: [],       // 与 snapshots 一一对应的 Epoch 级计数
      deltas: [],       // 最近若干条变化
      reads: new Map(), // rel → 冻结的读归因
      readOrder: [],    // rel 的插入顺序（淘汰用）
      churn: { appeared: 0, disappeared: 0, moved: 0, taskChanged: 0 },
      backfilled: false,
    }
    store.sessions.set(sessionId, state)
  }
  const at = store.order.indexOf(sessionId)
  if (at >= 0) store.order.splice(at, 1)
  store.order.push(sessionId)
  while (store.order.length > MAX_SESSIONS) {
    const gone = store.order.shift()
    store.sessions.delete(gone)
  }
  return state
}


function safeStat(stat, rel) {
  try {
    const value = stat(rel)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

export function ingestEvents(store, sessionId, events, options = {}) {
  try {
    if (!store || !sessionId) return { ok: false, reads: 0, cursor: -1 }
    const state = stateOf(store, sessionId)
    const { reads, cursor, pending } = normalizeReadEvidence(events, {
      root: options.root,
      fromSeq: state.seq,
      pending: state.pending,
    })
    state.pending = pending
    if (cursor > state.seq) state.seq = cursor
    const stat = typeof options.stat === 'function' ? options.stat : null
    for (const read of reads) {
      read.mtimeMs = stat ? safeStat(stat, read.rel) : null
      recordRead(state, read)
    }
    return { ok: true, reads: reads.length, cursor: state.seq }
  } catch {
    return { ok: false, reads: 0, cursor: -1 }
  }
}

export function noteSnapshot(store, sessionId, pack, meta = {}) {
  try {
    if (!store || !sessionId || !pack) return null
    const state = stateOf(store, sessionId)
    const seq = Number.isInteger(meta.seq) ? meta.seq : state.seq
    const next = snapshotOf(pack, { seq, at: meta.at })
    const prev = state.snapshots[state.snapshots.length - 1] || null

    if (prev && prev.sig === next.sig) {
      if (next.at > prev.at) prev.at = next.at
      if (next.seq > prev.seq) prev.seq = next.seq
      const epoch = epochIn(state, prev.epochId)
      if (epoch && prev.seq > epoch.snapshotSeq) epoch.snapshotSeq = prev.seq
      return null
    }

    next.epochId = prev && Number.isInteger(prev.epochId) ? prev.epochId + 1 : 1
    state.snapshots.push(next)
    state.epochs.push(createEpoch(next))
    while (state.snapshots.length > MAX_SNAPSHOTS_PER_SESSION) {
      state.snapshots.shift()
      state.epochs.shift()
    }

    let delta = null
    if (prev) {
      delta = { at: next.at, seq: next.seq, ...diffContext(prev, next) }
      state.deltas.push(delta)
      while (state.deltas.length > MAX_DELTAS_PER_SESSION) state.deltas.shift()
      state.churn.appeared += delta.appeared.length
      state.churn.disappeared += delta.disappeared.length
      state.churn.moved += delta.moved.length
      if (delta.taskChanged) state.churn.taskChanged += 1
    }
    return { snapshot: next, delta }
  } catch {
    return null
  }
}

function createEpoch(snapshot) {
  const counts = {
    primary: { total: 0, read: 0 },
    supporting: { total: 0, read: 0 },
    related: { total: 0, read: 0 },
  }
  for (const item of snapshot.items) {
    const bucket = counts[item.tier]
    if (bucket) bucket.total += 1
  }
  const primary = snapshot.items.find((item) => item.tier === 'primary' && item.rank === 1)
  return {
    epochId: snapshot.epochId,
    snapshotSeq: snapshot.seq,
    topic: snapshot.topic,
    task: snapshot.task,
    primary: { rel: primary ? primary.rel : '', read: false },
    supporting: counts.supporting,
    related: counts.related,
    outsideReads: 0,
    continuedReadsAfterExit: 0,
    reEntries: 0,
    seen: new Set(), // 本 Epoch 里已经计过「读」的 `层:rel`（导出前会剥掉）
  }
}

function epochIn(state, epochId) {
  const list = state && Array.isArray(state.epochs) ? state.epochs : []
  if (!Number.isInteger(epochId)) return null
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i].epochId === epochId) return list[i]
  }
  return null
}

function recordRead(state, read) {
  const at = snapshotAt(state.snapshots, read.seq)
  const attribution = attributeRead(at, read.rel)
  const facts = attributeReadFacts(state.snapshots, read.rel, read.seq)
  const point = {
    seq: read.seq,
    at: read.time,
    snapshotSeq: attribution.snapshotSeq,
    epochId: attribution.epochId,
    tier: attribution.tierAtRead,
    rank: attribution.rankAtRead,
    inside: attribution.insideAtRead,
  }

  let entry = state.reads.get(read.rel)
  if (!entry) {
    entry = {
      rel: read.rel,
      count: 0,
      firstRead: { ...point },
      lastRead: { ...point },
      insideReads: 0,
      outsideReads: 0,
      primaryReads: 0,
      supportingReads: 0,
      relatedReads: 0,
      reEntry: false,
      continuedReadAfterExit: false,
      lastReadMtimeMs: null,
      prevReadMtimeMs: null,
      rereadAfterChange: false,
    }
    state.reads.set(read.rel, entry)
    state.readOrder.push(read.rel)
    while (state.readOrder.length > MAX_READS_PER_SESSION) {
      state.reads.delete(state.readOrder.shift())
    }
  }

  entry.count += 1
  entry.prevReadMtimeMs = entry.lastReadMtimeMs
  entry.rereadAfterChange = entry.lastReadMtimeMs !== null
    && read.mtimeMs !== null
    && read.mtimeMs !== entry.lastReadMtimeMs
  entry.lastReadMtimeMs = Number.isFinite(read.mtimeMs) ? read.mtimeMs : null
  if (read.seq < entry.firstRead.seq || (read.seq === entry.firstRead.seq && read.time < entry.firstRead.at)) {
    entry.firstRead = { ...point }
  }
  if (read.seq > entry.lastRead.seq || (read.seq === entry.lastRead.seq && read.time >= entry.lastRead.at)) {
    entry.lastRead = { ...point }
  }
  if (attribution.insideAtRead) entry.insideReads += 1
  else entry.outsideReads += 1
  if (attribution.tierAtRead === 'primary') entry.primaryReads += 1
  else if (attribution.tierAtRead === 'supporting') entry.supportingReads += 1
  else if (attribution.tierAtRead === 'related') entry.relatedReads += 1
  if (facts.continuedReadAfterExit) entry.continuedReadAfterExit = true
  if (facts.reEntry) entry.reEntry = true

  const epoch = epochIn(state, attribution.epochId)
  if (epoch) {
    if (!attribution.insideAtRead) epoch.outsideReads += 1
    if (facts.continuedReadAfterExit) epoch.continuedReadsAfterExit += 1
    if (facts.reEntry) epoch.reEntries += 1
    if (attribution.insideAtRead && attribution.tierAtRead) {
      const key = `${attribution.tierAtRead}:${read.rel}`
      if (!epoch.seen.has(key)) {
        epoch.seen.add(key)
        const bucket = epoch[attribution.tierAtRead]
        if (bucket) bucket.read += 1
      }
      if (attribution.tierAtRead === 'primary' && epoch.primary.rel === read.rel) epoch.primary.read = true
    }
  }
}

export function snapshotAt(snapshots, seq) {
  const list = Array.isArray(snapshots) ? snapshots : []
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i].seq <= seq) return list[i]
  }
  return null
}

export function attributeRead(snapshot, rel) {
  if (!snapshot || !Array.isArray(snapshot.items)) {
    return { snapshotSeq: null, epochId: null, tierAtRead: null, rankAtRead: null, insideAtRead: false }
  }
  const hit = snapshot.items.find((item) => item.rel === rel)
  return {
    snapshotSeq: Number.isInteger(snapshot.seq) ? snapshot.seq : null,
    epochId: Number.isInteger(snapshot.epochId) ? snapshot.epochId : null,
    tierAtRead: hit ? hit.tier : null,
    rankAtRead: hit ? hit.rank : null,
    insideAtRead: !!hit,
  }
}

export function attributeReadFacts(snapshots, rel, readSeq) {
  const list = Array.isArray(snapshots) ? snapshots : []
  const empty = { continuedReadAfterExit: false, reEntry: false }
  const at = snapshotAt(list, readSeq)
  if (!at) return empty
  const atIndex = list.indexOf(at)
  if (atIndex < 0) return empty

  const insideNow = at.items.some((item) => item.rel === rel)
  let sawInside = false
  let sawGapAfterInside = false
  for (let i = 0; i < atIndex; i += 1) {
    const has = list[i].items.some((item) => item.rel === rel)
    if (has) sawInside = true
    else if (sawInside) sawGapAfterInside = true
  }
  if (!sawInside) return empty
  if (insideNow) return { continuedReadAfterExit: false, reEntry: sawGapAfterInside }
  return { continuedReadAfterExit: true, reEntry: false }
}


export function lifecycleOf(entry, mtimeMs = null) {
  const count = entry && Number.isInteger(entry.count) ? entry.count : 0
  const lastReadMtimeMs = entry && Number.isFinite(entry.lastReadMtimeMs) ? entry.lastReadMtimeMs : null
  const changedAfterLastRead = Number.isFinite(mtimeMs) && lastReadMtimeMs !== null
    && mtimeMs !== lastReadMtimeMs
  let status = 'unread'
  if (count > 0) {
    if (changedAfterLastRead) status = 'updated_after_read'
    else if (entry.rereadAfterChange) status = 'reread_after_update'
    else status = 'read'
  }
  return {
    status,
    lastReadMtimeMs,
    changedAfterLastRead,
    rereadAfterChange: !!(entry && entry.rereadAfterChange),
  }
}

function readEntries(reads) {
  if (reads instanceof Map) return [...reads.values()]
  return Array.isArray(reads) ? reads : []
}

export function latestReadOf(reads) {
  let best = null
  for (const entry of readEntries(reads)) {
    if (!entry || !entry.lastRead || !(entry.count > 0)) continue
    if (!best
      || entry.lastRead.seq > best.lastRead.seq
      || (entry.lastRead.seq === best.lastRead.seq && entry.lastRead.at > best.lastRead.at)) {
      best = entry
    }
  }
  if (!best) return null
  return {
    rel: best.rel,
    at: best.lastRead.at,
    seq: best.lastRead.seq,
    epochId: Number.isInteger(best.lastRead.epochId) ? best.lastRead.epochId : null,
    tier: best.lastRead.tier || null,
    rank: Number.isInteger(best.lastRead.rank) ? best.lastRead.rank : null,
    inside: !!best.lastRead.inside,
  }
}

export function outsideDocsOf(reads, items) {
  const inside = new Set()
  for (const item of Array.isArray(items) ? items : []) {
    if (item && typeof item.rel === 'string' && item.rel) inside.add(item.rel)
  }
  const rows = []
  for (const entry of readEntries(reads)) {
    if (!entry || !entry.rel || !(entry.count > 0) || inside.has(entry.rel)) continue
    if (!entry.firstRead || !entry.lastRead) continue
    rows.push({
      rel: entry.rel,
      count: entry.count,
      lastReadAt: entry.lastRead.at,
      seq: entry.firstRead.seq,
    })
  }
  rows.sort((a, b) => (a.seq - b.seq) || (a.rel < b.rel ? -1 : (a.rel > b.rel ? 1 : 0)))
  return rows
}

export function usageFor(store, sessionId, options = {}) {
  try {
    const state = store && store.sessions.get(sessionId)
    if (!state) return null
    return usageFrom(state, options)
  } catch {
    return null
  }
}

export function usageFrom(state, options = {}) {
  const snapshots = (state && state.snapshots) || []
  const snapshot = snapshots[snapshots.length - 1] || null
  const mtimes = options.mtimes instanceof Map
    ? options.mtimes
    : new Map(Object.entries(options.mtimes || {}))
  const epochId = snapshot && Number.isInteger(snapshot.epochId) ? snapshot.epochId : null
  const byTier = {
    primary: { total: 0, read: 0 },
    supporting: { total: 0, read: 0 },
    related: { total: 0, read: 0 },
  }
  if (snapshot) {
    for (const item of snapshot.items) {
      if (byTier[item.tier]) byTier[item.tier].total += 1
    }
  }

  const reads = []
  const lifecycle = {}
  for (const entry of state.reads.values()) {
    const currentMtimeMs = mtimes.has(entry.rel) ? mtimes.get(entry.rel) : null
    const life = lifecycleOf(entry, currentMtimeMs)
    lifecycle[entry.rel] = {
      status: life.status,
      count: entry.count,
      lastReadMtimeMs: life.lastReadMtimeMs,
      changedAfterLastRead: life.changedAfterLastRead,
      rereadAfterChange: life.rereadAfterChange,
      lastReadAt: entry.lastRead.at,
    }
    reads.push({
      rel: entry.rel,
      count: entry.count,
      firstRead: { ...entry.firstRead },
      lastRead: { ...entry.lastRead },
      firstReadAt: entry.firstRead.at,
      firstReadSeq: entry.firstRead.seq,
      firstTier: entry.firstRead.tier,
      lastReadAt: entry.lastRead.at,
      lastTier: entry.lastRead.tier,
      insideReads: entry.insideReads,
      outsideReads: entry.outsideReads,
      outsideCount: entry.outsideReads,
      outside: entry.outsideReads > 0,
      reEntry: !!entry.reEntry,
      continuedReadAfterExit: !!entry.continuedReadAfterExit,
      tier: entry.firstRead.tier,
      rank: entry.firstRead.rank,
    })
  }
  reads.sort((a, b) => (a.firstRead.seq - b.firstRead.seq) || (a.firstRead.at - b.firstRead.at))
  for (const row of reads) {
    if (row.firstRead.epochId === epochId && row.firstRead.inside && byTier[row.firstRead.tier]) {
      byTier[row.firstRead.tier].read += 1
    }
  }

  const outside = reads.filter((row) => row.outsideReads > 0)
  const first = reads[0] || null
  const epoch = epochIn(state, epochId)
  const primaryRel = epoch && epoch.primary ? epoch.primary.rel : ''
  const continued = reads.filter((row) => row.continuedReadAfterExit)
  const reentries = reads.filter((row) => row.reEntry)
  const latestDelta = state.deltas[state.deltas.length - 1] || null
  const lastEpochId = Number.isInteger(epochId) ? epochId : 0
  const epochs = (Array.isArray(state.epochs) ? state.epochs : []).map((e) => ({
    epochId: e.epochId,
    snapshotSeq: e.snapshotSeq,
    topic: e.topic,
    task: e.task,
    primary: { rel: e.primary.rel, read: e.primary.read },
    supporting: { total: e.supporting.total, read: e.supporting.read },
    related: { total: e.related.total, read: e.related.read },
    outsideReads: e.outsideReads,
    continuedReadsAfterExit: e.continuedReadsAfterExit,
    reEntries: e.reEntries,
  }))

  return {
    at: snapshot ? snapshot.at : 0,
    seq: snapshot ? snapshot.seq : -1,
    epochId,
    task: snapshot ? snapshot.task : '',
    topic: snapshot ? snapshot.topic : '',
    items: snapshot ? snapshot.items.map((item) => ({ ...item })) : [],
    reads,
    epochs,
    delta: latestDelta,
    latestDelta,
    lifecycle,
    recentRead: latestReadOf(state.reads),
    outsideDocs: outsideDocsOf(state.reads, snapshot ? snapshot.items : []),
    stats: {
      reads: reads.reduce((sum, row) => sum + row.count, 0),
      distinct: reads.length,
      outside: outside.length,
      outsideReads: outside.map((row) => row.rel),
      firstReadTier: first ? (first.firstRead.inside ? first.firstRead.tier : 'outside') : null,
      firstReadRel: first ? first.rel : '',
      firstReadAt: first ? first.firstRead.at : 0,
      firstReadEpoch: first ? first.firstRead.epochId : null,
      primaryRel,
      primaryFollowThrough: !!(epoch && epoch.primary && epoch.primary.read),
      byTier,
      supportingCoverage: byTier.supporting.total === 0 ? null : byTier.supporting.read / byTier.supporting.total,
      continuedReadsAfterExit: continued.length,
      reEntries: reentries.length,
      churn: {
        epochs: lastEpochId,
        changes: lastEpochId > 0 ? lastEpochId - 1 : 0,
        snapshots: lastEpochId > 0 ? lastEpochId - 1 : 0,
        deltas: lastEpochId > 0 ? lastEpochId - 1 : 0,
        retained: state.deltas.length,
        appeared: state.churn.appeared,
        disappeared: state.churn.disappeared,
        moved: state.churn.moved,
        taskChanged: state.churn.taskChanged,
      },
    },
  }
}

export function auditPayload(usage) {
  if (!usage || !usage.stats) return null
  const s = usage.stats
  return {
    primaryRead: !!s.primaryFollowThrough,
    primaryRel: String(s.primaryRel || ''),
    supportingRead: s.byTier.supporting.read,
    supportingTotal: s.byTier.supporting.total,
    readsOutside: s.outside,
    contextChanges: s.churn.changes,
    epochs: s.churn.epochs,
    continuedReadsAfterExit: s.continuedReadsAfterExit,
    reEntries: s.reEntries,
  }
}

export function getAuditSummary(usage) {
  const payload = auditPayload(usage)
  if (!payload) return ''
  const parts = []
  if (payload.primaryRel) {
    parts.push(payload.primaryRead
      ? `primary read (${payload.primaryRel})`
      : `primary not read yet (${payload.primaryRel})`)
  }
  if (payload.supportingTotal > 0) {
    parts.push(`supporting ${payload.supportingRead}/${payload.supportingTotal}`)
  }
  if (payload.readsOutside > 0) parts.push(`${payload.readsOutside} read outside the pack`)
  if (payload.contextChanges > 0) parts.push(`context changed ${payload.contextChanges}×`)
  if (parts.length === 0) return ''
  return `Usage since the last pack: ${parts.join(' · ')}.`
}

export function resetStore(store, sessionId) {
  if (!store) return
  if (sessionId) {
    store.sessions.delete(sessionId)
    store.audited.delete(sessionId)
    const at = store.order.indexOf(sessionId)
    if (at >= 0) store.order.splice(at, 1)
    return
  }
  store.sessions.clear()
  store.order.length = 0
  store.audited.clear()
}
