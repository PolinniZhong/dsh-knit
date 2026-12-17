
export const CONTROL_UNIT = 'knit_control'
export const CONTROL_VERSION = 1
export const CONTROL_TABLES = ['pinned', 'excluded']
export const MAX_CONTROL_ROWS = 200

export const CONTROL_ACTIONS = ['pin', 'unpin', 'exclude', 'restore']

const CONTROL_SHARED = Symbol.for('dsh-knit.control')

export function emptyControl() {
  return { pinned: [], excluded: [] }
}

const isRel = (value) => typeof value === 'string' && value.length > 0 && value.length <= 1024

export function normalizeControl(value) {
  const out = emptyControl()
  if (!value || typeof value !== 'object') return out
  const seen = new Set()
  for (const row of Array.isArray(value.pinned) ? value.pinned : []) {
    if (!row || !isRel(row.rel) || seen.has(row.rel)) continue
    seen.add(row.rel)
    out.pinned.push({ rel: row.rel, at: Number.isFinite(row.at) ? row.at : 0 })
  }
  out.pinned.sort((a, b) => a.at - b.at || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
  out.pinned = out.pinned.slice(0, MAX_CONTROL_ROWS)
  const excludedSeen = new Set()
  for (const row of Array.isArray(value.excluded) ? value.excluded : []) {
    if (!row || !isRel(row.rel) || excludedSeen.has(row.rel)) continue
    excludedSeen.add(row.rel)
    out.excluded.push({ rel: row.rel, at: Number.isFinite(row.at) ? row.at : 0 })
  }
  out.excluded = out.excluded.slice(0, MAX_CONTROL_ROWS)
  return out
}

const without = (rows, rel) => rows.filter((row) => row.rel !== rel)

export function applyAction(control, action, rel, at = Date.now()) {
  const current = normalizeControl(control)
  if (!CONTROL_ACTIONS.includes(action) || !isRel(rel)) {
    return { control: current, changed: false }
  }
  const has = (rows) => rows.some((row) => row.rel === rel)
  if (action === 'pin') {
    if (has(current.pinned)) return { control: current, changed: false }
    return {
      control: {
        pinned: [...current.pinned, { rel, at }].slice(-MAX_CONTROL_ROWS),
        excluded: without(current.excluded, rel),
      },
      changed: true,
    }
  }
  if (action === 'unpin') {
    if (!has(current.pinned)) return { control: current, changed: false }
    return { control: { pinned: without(current.pinned, rel), excluded: current.excluded }, changed: true }
  }
  if (action === 'exclude') {
    if (has(current.excluded)) return { control: current, changed: false }
    return {
      control: {
        pinned: without(current.pinned, rel),
        excluded: [...current.excluded, { rel, at }].slice(-MAX_CONTROL_ROWS),
      },
      changed: true,
    }
  }
  if (!has(current.excluded)) return { control: current, changed: false }
  return { control: { pinned: current.pinned, excluded: without(current.excluded, rel) }, changed: true }
}

export function excludedSet(control) {
  return new Set(normalizeControl(control).excluded.map((row) => row.rel))
}

export function pinnedRels(control) {
  return normalizeControl(control).pinned.map((row) => row.rel)
}

export function applyPinOverride(pack, control) {
  const rels = pinnedRels(control)
  if (!pack || rels.length === 0) return pack
  const tiers = ['primary', 'supporting', 'related']
  const byRel = new Map()
  for (const tier of tiers) {
    for (const item of Array.isArray(pack[tier]) ? pack[tier] : []) {
      if (item && item.rel && !byRel.has(item.rel)) byRel.set(item.rel, { item, tier })
    }
  }
  const pinned = []
  for (const rel of rels) {
    const found = byRel.get(rel)
    if (found) pinned.push({ ...found.item, provenance: 'manual' })
  }
  if (pinned.length === 0) return pack
  const taken = new Set(pinned.map((item) => item.rel))
  const next = { ...pack, pinned }
  for (const tier of tiers) {
    const rows = Array.isArray(pack[tier]) ? pack[tier] : []
    next[tier] = rows.filter((item) => !taken.has(item.rel))
  }
  return next
}

export function createControlStore(options = {}) {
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
  const lastWritten = new Map() // root → { pinned: Set, excluded: Set }

  const openUnit = () => {
    if (!opening) {
      opening = Promise.resolve()
        .then(() => kv.open({
          name: CONTROL_UNIT,
          version: CONTROL_VERSION,
          tables: CONTROL_TABLES,
          hasGlobal: false,
          layout: 'single',
        }))
        .then((unit) => unit)
        .catch(() => null) // version-mismatch / malformed-medium / 后端不支持 ⇒ 当空
    }
    return opening
  }

  const store = {
    persisted: false,
    reason: 'unproven',
    read: async (root) => {
      try {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return null
        }
        const all = await unit.loadAll()
        const tables = (all && all.tables) || {}
        const state = emptyControl()
        const marks = new Map()
        for (const table of CONTROL_TABLES) {
          const rows = (tables[table] && typeof tables[table] === 'object') ? tables[table] : {}
          const keys = new Set()
          for (const [key, value] of Object.entries(rows)) {
            if (!key.startsWith(`${root}\u0000`)) continue
            keys.add(key)
            if (!value || typeof value !== 'object') continue
            state[table].push({ rel: value.rel, at: value.at })
          }
          marks.set(table, keys)
        }
        lastWritten.set(root, marks)
        store.persisted = true
        store.reason = 'ok'
        return normalizeControl(state)
      } catch {
        store.persisted = false
        store.reason = 'read-failed'
        return null
      }
    },
    write: async (root, control) => {
      const next = normalizeControl(control)
      writes = writes.then(async () => {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return false
        }
        const marks = lastWritten.get(root) || new Map()
        for (const table of CONTROL_TABLES) {
          const before = marks.get(table) || new Set()
          const after = new Set(next[table].map((row) => `${root}\u0000${row.rel}`))
          const byKey = new Map(next[table].map((row) => [`${root}\u0000${row.rel}`, row]))
          for (const key of after) {
            if (!before.has(key)) await unit.putRecord(table, key, byKey.get(key))
          }
          for (const key of before) {
            if (!after.has(key)) await unit.deleteRecord(table, key)
          }
          marks.set(table, after)
        }
        lastWritten.set(root, marks)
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

export function createControlRegistry(options = {}) {
  const store = createControlStore(options)
  const states = new Map() // root → 控制状态
  const loaded = new Set()
  const loading = new Map() // root → 首访那次装载的 promise

  const get = (root) => {
    const key = String(root || '')
    if (!states.has(key)) states.set(key, emptyControl())
    return states.get(key)
  }

  const controlOf = (root) => {
    const key = String(root || '')
    if (!loaded.has(key)) {
      loaded.add(key)
      loading.set(key, store.read(key).then((loadedState) => {
        if (loadedState && loadedState.pinned.length + loadedState.excluded.length > 0) {
          states.set(key, loadedState)
        }
      }).catch(() => {}))
    }
    return get(key)
  }

  return {
    get persisted() {
      return store.persisted
    },
    get reason() {
      return store.reason
    },
    controlOf,
    ready(root) {
      controlOf(root)
      return loading.get(String(root || '')) || Promise.resolve()
    },
    async act(root, action, rel, at) {
      const key = String(root || '')
      const { control, changed } = applyAction(get(key), action, rel, at)
      if (!changed) return { control, changed, persisted: store.persisted }
      states.set(key, control)
      await store.write(key, control)
      return { control, changed, persisted: store.persisted }
    },
    reset() {
      states.clear()
      loaded.clear()
    },
    flush: () => store.flush(),
  }
}

export function sharedControlRegistry(backend) {
  if (!backend || typeof backend !== 'object') return null
  if (!backend[CONTROL_SHARED]) backend[CONTROL_SHARED] = createControlRegistry({ backend })
  return backend[CONTROL_SHARED]
}
