
import { headHashOf } from './index-store.js'

export const SEMANTIC_UNIT = 'knit_semantic'
export const SEMANTIC_VERSION = 1
export const SEMANTIC_TABLES = ['config']
export const SEMANTIC_CONFIG_KEY = 'provider'

export const SEMANTIC_KINDS = ['ollama', 'openai-compatible']

export const SEM_EMBED_PER_PASS = 8
export const SEM_TOPK = 24
export const SEM_MIN_SIM = 0.35
export const SEM_CACHE_MAX = 2000
export const SEM_PROBE_TTL_MS = 60_000
export const SEM_PROBE_TIMEOUT_MS = 1500
export const SEM_EMBED_TIMEOUT_MS = 8000
const MAX_FIELD = 512

const SEMANTIC_SHARED = Symbol.for('dsh-knit.semantic')

const vectorCache = new Map()

const str = (value, max = MAX_FIELD) => (typeof value === 'string' && value.length > 0 && value.length <= max ? value : null)

export function normalizeProviderConfig(value) {
  if (!value || typeof value !== 'object') return null
  const kind = str(value.kind, 32)
  const base = str(value.base)
  const model = str(value.model, 128)
  if (!kind || !SEMANTIC_KINDS.includes(kind)) return null
  if (!base || !/^https?:\/\/[^\s]+$/.test(base)) return null
  if (!model) return null
  return { kind, base: base.replace(/\/+$/, ''), model }
}

export function isLoopbackBase(base) {
  try {
    const host = new URL(base).hostname
    return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
  } catch {
    return false
  }
}

const providerIdOf = (config) => `${config.kind}|${config.base}|${config.model}`
export const SEMANTIC_SCHEMA_VERSION = 1

export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    const x = Number(a[i]) || 0
    const y = Number(b[i]) || 0
    dot += x * y
    na += x * x
    nb += y * y
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

export function embedTextOf(doc) {
  const title = typeof doc.title === 'string' ? doc.title : ''
  const summary = typeof doc.summary === 'string' ? doc.summary : ''
  const text = `${title}\n${summary}`.trim()
  return text.length > 0 ? text.slice(0, 2000) : null
}

async function fetchJson(fetchImpl, url, init, timeoutMs) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null
  let timer = null
  try {
    if (controller) timer = setTimeout(() => controller.abort(), timeoutMs)
    const res = await fetchImpl(url, controller ? { ...init, signal: controller.signal } : init)
    if (!res || typeof res.status !== 'number') return { ok: false, reason: 'bad-response' }
    if (res.status < 200 || res.status >= 300) return { ok: false, reason: 'probe-failed', status: res.status }
    const json = await res.json()
    if (!json || typeof json !== 'object') return { ok: false, reason: 'bad-response' }
    return { ok: true, status: res.status, json }
  } catch (error) {
    const aborted = error && (error.name === 'AbortError' || /abort/i.test(String(error.message || '')))
    return { ok: false, reason: aborted ? 'timeout' : 'probe-failed' }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function createSemanticProvider(config, options = {}) {
  const cfg = normalizeProviderConfig(config)
  const fetchImpl = 'fetchImpl' in options ? options.fetchImpl : (typeof fetch === 'function' ? fetch : null)
  const probeTimeoutMs = Number(options.probeTimeoutMs) > 0 ? Number(options.probeTimeoutMs) : SEM_PROBE_TIMEOUT_MS
  const embedTimeoutMs = Number(options.embedTimeoutMs) > 0 ? Number(options.embedTimeoutMs) : SEM_EMBED_TIMEOUT_MS

  if (!cfg || !fetchImpl) {
    return {
      id: null,
      kind: null,
      model: null,
      base: null,
      schemaVersion: SEMANTIC_SCHEMA_VERSION,
      probe: async () => ({ ok: false, reason: 'no-provider' }),
      embed: async () => ({ ok: false, reason: 'no-provider' }),
    }
  }

  const probe = async () => {
    const url = cfg.kind === 'ollama' ? `${cfg.base}/api/tags` : `${cfg.base}/v1/models`
    const res = await fetchJson(fetchImpl, url, { method: 'GET' }, probeTimeoutMs)
    if (!res.ok) return { ok: false, reason: res.reason }
    return { ok: true }
  }

  const embed = async (texts) => {
    const input = (Array.isArray(texts) ? texts : [texts]).filter((t) => typeof t === 'string' && t.length > 0)
    if (input.length === 0) return { ok: false, reason: 'bad-response' }
    const url = cfg.kind === 'ollama' ? `${cfg.base}/api/embed` : `${cfg.base}/v1/embeddings`
    const body = cfg.kind === 'ollama'
      ? { model: cfg.model, input }
      : { model: cfg.model, input }
    const res = await fetchJson(fetchImpl, url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }, embedTimeoutMs)
    if (!res.ok) return { ok: false, reason: res.reason }
    const vectors = cfg.kind === 'ollama'
      ? (Array.isArray(res.json.embeddings) ? res.json.embeddings : null)
      : (Array.isArray(res.json.data) ? res.json.data.map((row) => row && row.embedding) : null)
    if (!vectors || vectors.length !== input.length) return { ok: false, reason: 'bad-response' }
    for (const vector of vectors) {
      if (!Array.isArray(vector) || vector.length === 0) return { ok: false, reason: 'bad-response' }
    }
    return { ok: true, vectors }
  }

  return { id: providerIdOf(cfg), kind: cfg.kind, model: cfg.model, base: cfg.base, schemaVersion: SEMANTIC_SCHEMA_VERSION, probe, embed }
}

export function createSemanticStore(options = {}) {
  const backend = options && options.backend
  const kv = backend && typeof backend === 'object' ? backend.kv : null
  if (!kv || typeof kv.open !== 'function') {
    return {
      persisted: false,
      reason: 'no-storage',
      read: async () => null,
      write: async () => false,
      flush: async () => false,
    }
  }

  let opening = null
  let writes = Promise.resolve()
  const openUnit = () => {
    if (!opening) {
      opening = Promise.resolve()
        .then(() => kv.open({
          name: SEMANTIC_UNIT,
          version: SEMANTIC_VERSION,
          tables: SEMANTIC_TABLES,
          hasGlobal: false,
          layout: 'single',
        }))
        .catch(() => null)
    }
    return opening
  }

  const store = {
    persisted: false,
    reason: 'unproven',
    read: async () => {
      try {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return null
        }
        const all = await unit.loadAll()
        const tables = (all && all.tables) || {}
        const rows = (tables[SEMANTIC_TABLES[0]] && typeof tables[SEMANTIC_TABLES[0]] === 'object') ? tables[SEMANTIC_TABLES[0]] : {}
        store.persisted = true
        store.reason = 'ok'
        return normalizeProviderConfig(rows[SEMANTIC_CONFIG_KEY])
      } catch {
        store.persisted = false
        store.reason = 'read-failed'
        return null
      }
    },
    write: async (config) => {
      writes = writes.then(async () => {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return false
        }
        const cfg = normalizeProviderConfig(config)
        if (cfg) await unit.putRecord(SEMANTIC_TABLES[0], SEMANTIC_CONFIG_KEY, cfg)
        else await unit.deleteRecord(SEMANTIC_TABLES[0], SEMANTIC_CONFIG_KEY)
        store.persisted = true
        store.reason = 'ok'
        return true
      }).catch(() => {
        store.persisted = false
        store.reason = 'write-failed'
        return false
      })
      return writes
    },
    flush: async () => writes,
  }
  return store
}

export function sharedSemanticStore(backend) {
  if (!backend || typeof backend !== 'object') return null
  if (!backend[SEMANTIC_SHARED]) backend[SEMANTIC_SHARED] = createSemanticStore({ backend })
  return backend[SEMANTIC_SHARED]
}

export function createSemanticEngine(options = {}) {
  const store = options.store || null
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch : null)
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const probeTtlMs = Number(options.probeTtlMs) > 0 ? Number(options.probeTtlMs) : SEM_PROBE_TTL_MS
  const embedPerPass = Number(options.embedPerPass) > 0 ? Number(options.embedPerPass) : SEM_EMBED_PER_PASS
  const topK = Number(options.topK) > 0 ? Number(options.topK) : SEM_TOPK
  const minSim = Number.isFinite(options.minSim) ? Number(options.minSim) : SEM_MIN_SIM

  let config = null
  let loaded = false
  let loading = null
  let probe = null // { ok, reason, at }

  const load = () => {
    if (loaded) return Promise.resolve(config)
    if (!loading) {
      loading = (store ? store.read().catch(() => null) : Promise.resolve(null)).then((cfg) => {
        loaded = true
        if (cfg) config = cfg
        return config
      })
    }
    return loading
  }

  const providerOf = () => createSemanticProvider(config, {
    fetchImpl,
    ...(options.timeouts || {}),
  })

  const probeCached = async () => {
    if (!config) return { ok: false, reason: 'no-provider' }
    if (probe && now() - probe.at < probeTtlMs) return { ok: probe.ok, reason: probe.reason }
    const provider = providerOf()
    const result = await provider.probe()
    probe = { ok: !!result.ok, reason: result.reason, at: now() }
    return { ok: probe.ok, reason: probe.reason }
  }

  return {
    status() {
      const available = probe ? probe.ok : null
      const reason = !config ? (loaded ? 'no-provider' : null) : (probe && !probe.ok ? probe.reason : null)
      return {
        configured: !!config,
        provider: config ? { kind: config.kind, base: config.base, model: config.model } : null,
        available,
        reason: reason || null,
      }
    },
    async ready() {
      await load()
      return this.status()
    },
    async configure(value) {
      const cfg = normalizeProviderConfig(value)
      config = cfg
      loaded = true
      probe = null
      clearVectors()
      if (store) await store.write(cfg)
      return this.status()
    },
    async check() {
      await load()
      const result = await probeCached()
      return { configured: !!config, provider: config || null, available: result.ok, reason: result.ok ? null : (result.reason || 'probe-failed') }
    },
    async pass(input) {
      const root = String((input && input.root) || '')
      const query = typeof (input && input.query) === 'string' ? input.query.trim() : ''
      const docs = Array.isArray(input && input.docs) ? input.docs : []
      await load()
      const base = {
        available: false,
        reason: null,
        candidates: 0,
        rels: [],
        provider: config ? { kind: config.kind, base: config.base, model: config.model } : null,
        embedded: 0,
        cacheHits: 0,
        calls: 0,
      }
      if (!config) return { ...base, reason: 'no-provider' }
      if (!query) return { ...base, reason: 'no-query' }
      const health = await probeCached()
      base.calls = 1
      if (!health.ok) return { ...base, reason: health.reason || 'probe-failed' }

      const provider = providerOf()
      const queryVector = await provider.embed([query.slice(0, 2000)])
      base.calls += 1
      if (!queryVector.ok) return { ...base, reason: queryVector.reason || 'bad-response' }
      const q = queryVector.vectors[0]

      const pending = []
      const scored = []
      for (const doc of docs) {
        const text = embedTextOf(doc)
        if (!text || typeof doc.rel !== 'string') continue
        const key = `${root}\u0000${doc.rel}\u0000${headHashOf(text)}\u0000${provider.id}\u0000${provider.schemaVersion}`
        const hit = vectorCache.get(key)
        if (hit) {
          base.cacheHits += 1
          scored.push({ rel: doc.rel, sim: cosine(q, hit) })
        } else if (pending.length < embedPerPass) {
          pending.push({ key, rel: doc.rel, text })
        }
      }
      if (pending.length > 0) {
        const embedded = await provider.embed(pending.map((item) => item.text))
        base.calls += 1
        if (embedded.ok) {
          for (let i = 0; i < pending.length; i++) {
            const vec = embedded.vectors[i]
            vectorCache.set(pending[i].key, vec)
            base.embedded += 1
            scored.push({ rel: pending[i].rel, sim: cosine(q, vec) })
          }
          while (vectorCache.size > SEM_CACHE_MAX) {
            const oldest = vectorCache.keys().next()
            if (oldest.done) break
            vectorCache.delete(oldest.value)
          }
        } else {
          base.reason = embedded.reason || 'bad-response'
          base.available = false
          return { ...base, candidates: 0, rels: [] }
        }
      }

      scored.sort((a, b) => b.sim - a.sim || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
      const picked = scored.filter((row) => row.sim >= minSim).slice(0, topK)
      return { ...base, available: true, reason: null, candidates: picked.length, rels: picked.map((row) => row.rel) }
    },
  }
}

export function clearVectors() {
  vectorCache.clear()
}
