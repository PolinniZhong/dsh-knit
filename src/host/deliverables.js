/**
 * Knit Local · per-session delivered documents.
 *
 * The global Knit index intentionally scans the whole workspace. This module is
 * the narrow, complementary source for Local mode: only files explicitly
 * declared by the built-in present tool in THIS session. It never scans disk,
 * guesses from shell commands, or reads file contents.
 *
 * Input is the persistent deliverables/presented session event. Paths are
 * converted to workspace-relative paths; files outside the session workspace
 * are rejected here because Knit's APIs only serve paths inside that workspace.
 */
import { normalizeRel } from './feedback.js'

export const MAX_DELIVERABLE_SESSIONS = 24
export const MAX_DELIVERABLES_PER_SESSION = 200
export const MAX_DESCRIPTION_CHARS = 500

function cleanDescription(value) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, MAX_DESCRIPTION_CHARS)
}

export function deliverablesFromEvent(event, root, altRoot = '') {
  if (!event || event.type !== 'deliverables/presented') return []
  if (typeof root !== 'string' || !root) return []
  const roots = altRoot && altRoot !== root ? [root, altRoot] : [root]
  const data = event.data && typeof event.data === 'object' ? event.data : {}
  const files = Array.isArray(data.files) ? data.files : []
  if (files.length === 0) return []
  const time = Number.isFinite(event.time) ? event.time : 0
  const seq = Number.isInteger(event.seq) ? event.seq : -1
  const turn = Number.isInteger(data.turn) ? data.turn : null
  const callId = typeof data.callId === 'string' ? data.callId : ''
  const out = []
  for (const file of files) {
    if (!file || typeof file !== 'object') continue
    if (typeof file.path !== 'string') continue
    let rel = ''
    for (const base of roots) {
      rel = normalizeRel(base, file.path)
      if (rel) break
    }
    if (!rel) continue
    out.push({
      rel,
      description: cleanDescription(file.description != null ? file.description : file.desc),
      turn,
      callId,
      time,
      seq,
    })
  }
  return out
}

/** True when candidate is newer than current according to event order. */
function newer(candidate, current) {
  if (!current) return true
  if (Number.isInteger(candidate.seq) && Number.isInteger(current.seq) && candidate.seq !== current.seq) {
    return candidate.seq > current.seq
  }
  return candidate.time >= current.time
}

export function createDeliverableStore(options = {}) {
  const maxSessions = Number.isFinite(options.maxSessions) ? options.maxSessions : MAX_DELIVERABLE_SESSIONS
  const maxPerSession = Number.isFinite(options.maxPerSession) ? options.maxPerSession : MAX_DELIVERABLES_PER_SESSION
  const bySession = new Map()

  const touch = (sessionId) => {
    let bag = bySession.get(sessionId)
    if (!bag) bag = new Map()
    else bySession.delete(sessionId)
    bySession.set(sessionId, bag)
    return bag
  }

  return {
    note(sessionId, event, root, altRoot = '') {
      if (typeof sessionId !== 'string' || !sessionId) return 0
      const items = deliverablesFromEvent(event, root, altRoot)
      if (items.length === 0) return 0
      const bag = touch(sessionId)
      for (const item of items) {
        const prev = bag.get(item.rel)
        if (prev && !newer(item, prev)) continue
        if (!prev && bag.size >= maxPerSession) {
          bag.delete(bag.keys().next().value)
        } else if (prev) {
          bag.delete(item.rel)
        }
        bag.set(item.rel, { ...item, firstPresentedAt: prev && Number.isFinite(prev.firstPresentedAt) ? prev.firstPresentedAt : item.time })
      }
      while (bySession.size > maxSessions) bySession.delete(bySession.keys().next().value)
      return items.length
    },
    list(sessionId) {
      const bag = bySession.get(sessionId)
      return bag ? [...bag.values()] : []
    },
    get(sessionId, rel) {
      const bag = bySession.get(sessionId)
      return bag ? bag.get(rel) : undefined
    },
    reset() { bySession.clear() },
    get size() { return bySession.size },
  }
}
