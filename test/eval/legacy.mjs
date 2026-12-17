import { tokenize } from '../../src/host/relevance.js'

const FRESHNESS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export function extractKeywordsLegacy(messages, limit = 30) {
  const raw = new Map()
  const weighted = new Map()

  messages.forEach((text, index) => {
    const weight = index === 0 ? 3 : index === 1 ? 2 : 1
    for (const term of tokenize(text)) {
      raw.set(term, (raw.get(term) || 0) + 1)
      weighted.set(term, (weighted.get(term) || 0) + weight)
    }
  })

  const ranked = [...weighted.entries()]
    .map(([term, weight]) => ({ term, weight, seen: raw.get(term) || 0 }))
    .filter((entry) => {
      if (/^[a-z]/.test(entry.term)) return entry.seen >= 1
      return entry.seen >= 2 || entry.weight >= 3
    })
    .map((entry) => ({ ...entry, score: entry.weight * entry.term.length * entry.term.length }))
    .sort((a, b) => b.score - a.score)

  const picked = []
  for (const entry of ranked) {
    if (picked.length >= limit) break
    if (picked.some((p) => p.term.includes(entry.term) || entry.term.includes(p.term))) continue
    picked.push(entry)
  }

  return picked.map((entry) => ({ term: entry.term, weight: entry.score }))
}

function countOccurrences(hay, needle) {
  if (!hay || !needle) return 0
  let hits = 0
  let from = 0
  for (;;) {
    const at = hay.indexOf(needle, from)
    if (at === -1 || hits >= 6) break
    hits += 1
    from = at + needle.length
  }
  return hits
}

export function rankByRelevanceLegacy(docs, keywords, now) {
  if (keywords.length === 0) {
    return { docs: docs.map((doc) => ({ ...doc, score: 0 })), maxRaw: 0 }
  }

  const raws = docs.map((doc) => {
    const hay = doc.haystack || { title: '', summary: '', body: '' }
    let raw = 0
    for (const { term, weight } of keywords) {
      const hits = countOccurrences(hay.title, term) * 4
        + countOccurrences(hay.summary, term) * 2
        + countOccurrences(hay.body, term)
      if (hits > 0) raw += weight * hits
    }
    const age = Math.max(0, now - (doc.mtimeMs || 0))
    const freshness = 1 - Math.min(1, age / FRESHNESS_WINDOW_MS)
    return raw * (1 + 0.1 * freshness)
  })

  const maxRaw = Math.max(...raws, 0)

  const scored = docs.map((doc, index) => ({
    ...doc,
    raw: raws[index],
    score: maxRaw > 0 ? Math.round((raws[index] / maxRaw) * 100) : 0,
  }))

  scored.sort((a, b) => b.raw - a.raw || b.mtimeMs - a.mtimeMs)

  return { docs: scored, maxRaw }
}
