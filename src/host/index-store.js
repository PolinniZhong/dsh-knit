/**
 * v0.22 · 增量上下文索引的**持久层**。
 *
 * 这个模块只做一件事：把「一个工作区里每个候选文件是谁、什么时候变的、头部指纹是什么」
 * 存进 DSH 自己的存储（`ctx.storage` 的 KV facet），让**进程重启后**不必重读、重解析
 * 未变化的文件。**它不参与排序，不缓存正文。**
 *
 * ── 三条硬约束（来源：`Knit-v0.22-Phase0-审计.md` §4 §5）────────────────
 *
 * 1. **不存正文，也不存原文首部**（裁决 A + 修法 ①，见决策记录）。
 *    索引值 = `{root, rel, mtimeMs, size, headHash, title, summary, refs}`：
 *    · `body`（整篇正文）**永远不进索引** —— 正文永远来自当次读取 ⇒ 不可能出现
 *      「持久化的正文与磁盘漂移」这类静默错误；
 *    · `head`（16KB 原文首部）**也不进索引**，改存 `refs` = **抽取后的**引用/导入列表
 *      （Markdown 存 `extractRefsWithLines()` 的 `{raw, line}`：`{md, any}` 两套，
 *      默认口径与 `anyExt` 各一套，分别喂给引用图与关系投影；代码存 `importsOf()` 的
 *      `{spec, line}`）。理由：两个下游消费者（`relations.js` / `buildLinkGraph()`）
 *      **只要抽取结果，不要原文** —— 存 16KB 原文会让索引体积 ≈ 源码体积，
 *      而 `KvUnit` 只有 `loadAll()`（没有按需取单条），于是每一次要用索引的扫描
 *      都要为「加载一份和源码一样大的 JSON」付钱（实测让默认的相关检索在重启后
 *      比 v0.21 慢 1.31×）。抽取结果小一个量级，这个代价随之消失。
 *
 *    ⚠️ `{md, any}` 两套都存、不合并成一套，是**语义精确性**的要求：引用图用的是
 *    `extractRefs()` 的默认口径（只认 `.md` 目标），关系投影用 `anyExt: true`
 *    （还要认 md→代码）。两者各有自己的 `MAX_REFS_PER_DOC = 500` 截断点，
 *    用一套去近似另一套会在「引用数超过上限」的文件上产生不同的目标集合 ——
 *    那正好是 §6 第 7 条（索引开/关必须一致）会被破坏的地方。
 *
 * 2. **按 canonical workspace root 隔离**。`rel` 只在工作区内唯一 ⇒ 不同工作区的同名
 *    相对路径必须能区分。做法：**键 = `rootHashOf(root) + base64url(rel)`，值里也带
 *    `root`**，读的一侧再按 `value.root === root` 过滤一遍。root 进键是必需的
 *    （只用 rel 会让两个项目里的同名文件抢同一个键、互相覆盖，见 `recordKey()`），
 *    过滤是第二道 —— 键告诉「这是哪个项目」，值里的 root 则是可读的自证。
 *
 *    **归一放在这里，不指望调用方守纪律**：`canonicalRoot()` 每次进出都做一次
 *    `realpathSync`（根不存在时兜底原值）。理由是实测过的真实故障：macOS 的
 *    `/var/folders/...` 与 `/private/var/folders/...` 是同一个目录的两个字符串，
 *    `scan()` 走 `hostPathOf()` 拿到后者、而工具/测试直接用前者调 `collectDocs()`
 *    ⇒ 同一个键被两个 `root` 值轮流覆盖，`value.root === root` 过滤随最后一次写入
 *    摇摆，**索引时灵时不灵且完全不报错**。隔离是 §5② 的硬要求，不能只靠调用方。
 *
 * 3. **任何失败都不许抛进检索路径**。存储不存在、unit 版本不匹配、介质损坏、权限错误
 *    ⇒ `persisted: false` + 一个 `reason`，读返回空 Map，写返回 false。调用方据此退回
 *    现有的全量扫描路径 —— 那是**正常降级**，不是异常分支。
 *
 * 4. **遗留记录确实会被清掉**（清理补丁，v0.22 实施期）。`compatibleVersions` 让老记录
 *    「读得进来」，代价是它们在存储里**永久残留**：新版本的写入路径只会写带 root 指纹的
 *    新键，**永远覆盖不到** `base64url(rel)` 这种旧键。真机上实测到过 164 条这样的残留
 *    （v0.21/v0.22 开发期写入的，对任何工作区都已不可用，却让每次 `loadAll()` 都多付一遍
 *    钱 —— 600 条小记录约 60 ms，正比于**条数**而不是字节数）。
 *    做法：`read()` 把「键与记录不同源」（`keyFitsRecord()`）的键收进清理队列，
 *    `write()` 在**本轮本来就要写盘时**顺手删掉，每次最多 `INDEX_CLEAN_PER_WRITE = 32` 条。
 *    删除幂等，所以不需要事务：中途失败，下一轮接着删。
 *
 * ── 为什么 `per-record` 而不是 `single` ────────────────────────────────
 *
 * `single` 布局整单元一个文档：改一个文件就要重写整份索引（1000 文件 ≈ 数百 KB），
 * 与提示词 §4「已变化文件仅重建对应文件索引」直接冲突。`per-record` 下增删改各只碰
 * 一个文件，正好对上索引的访问模式。代价是键必须满足 `[a-zA-Z0-9_-]+` ⇒ base64url。
 *
 * @module index-store
 */

import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'

export const INDEX_UNIT = 'knit_index'

export const INDEX_VERSION = 3

export const INDEX_TABLES = ['files']

export const INDEX_CLEAN_PER_WRITE = 32

export const INDEX_HEAD_BYTES = 16 * 1024

export function relToKey(rel) {
  return Buffer.from(String(rel), 'utf8').toString('base64url')
}

export function keyToRel(key) {
  try {
    return Buffer.from(String(key).slice(ROOT_HASH_CHARS), 'base64url').toString('utf8')
  } catch {
    return ''
  }
}

export const ROOT_HASH_CHARS = 16

export function rootHashOf(root) {
  return createHash('sha256').update(String(root), 'utf8').digest('hex').slice(0, ROOT_HASH_CHARS)
}

export function recordKey(root, rel) {
  return rootHashOf(root) + relToKey(rel)
}

function keyFitsRecord(key, row) {
  if (typeof key !== 'string' || key.length <= ROOT_HASH_CHARS) return false
  for (let i = 0; i < ROOT_HASH_CHARS; i += 1) {
    const c = key.charCodeAt(i)
    const isDigit = c >= 48 && c <= 57
    const isHex = c >= 97 && c <= 102
    if (!isDigit && !isHex) return false
  }
  if (typeof row.rel !== 'string' || row.rel === '') return false
  return keyToRel(key) === row.rel
}

export function headHashOf(text) {
  return createHash('sha256').update(String(text), 'utf8').digest('hex').slice(0, 16)
}

export function recordMatches(record, observed) {
  if (!record || typeof record !== 'object') return false
  const row = /** @type {Record<string, unknown>} */ (record)
  if (typeof row.headHash !== 'string' || row.headHash.length === 0) return false
  if (typeof row.mtimeMs !== 'number' || typeof row.size !== 'number') return false
  if (row.mtimeMs !== observed.mtimeMs || row.size !== observed.size) return false
  return row.headHash === observed.headHash
}

export function refsShapeOk(refs) {
  if (!refs || typeof refs !== 'object' || Array.isArray(refs)) return false
  const row = /** @type {Record<string, unknown>} */ (refs)
  const keys = ['md', 'any', 'imports'].filter((k) => row[k] !== undefined)
  if (keys.length === 0) return false
  for (const k of keys) {
    const list = row[k]
    if (!Array.isArray(list)) return false
    for (const hit of list) {
      if (!hit || typeof hit !== 'object') return false
      const item = /** @type {Record<string, unknown>} */ (hit)
      const raw = typeof item.raw === 'string' ? item.raw : item.spec
      if (typeof raw !== 'string' || raw === '') return false
    }
  }
  return true
}

export function canonicalRoot(path) {
  try {
    return realpathSync(path)
  } catch {
    return String(path)
  }
}

export function createIndexStore(options = {}) {
  const backend = options && options.backend
  const kv = backend && typeof backend === 'object' ? backend.kv : null
  if (!kv || typeof kv.open !== 'function') {
    return {
      persisted: false,
      reason: 'no-storage',
      cleaned: 0,
      read: async () => new Map(),
      write: async () => false,
      flush: async () => false,
    }
  }

  let opening = null
  let writes = Promise.resolve()
  const lastWritten = new Map()
  let staleKeys = new Set()

  const openUnit = () => {
    if (!opening) {
      opening = Promise.resolve()
        .then(() => kv.open({
          name: INDEX_UNIT,
          version: INDEX_VERSION,
          tables: INDEX_TABLES,
          hasGlobal: false,
          layout: 'per-record',
          compatibleVersions: [1, 2],
        }))
        .then((unit) => unit)
        .catch(() => null) // version-mismatch / malformed-medium / 不支持 ⇒ 当空
    }
    return opening
  }

  const store = {
    persisted: false,
    reason: 'unproven',
    cleaned: 0,
    read: async (rawRoot) => {
      const root = canonicalRoot(rawRoot)
      try {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return new Map()
        }
        const all = await unit.loadAll()
        const tables = (all && all.tables) || {}
        const rows = (tables[INDEX_TABLES[0]] && typeof tables[INDEX_TABLES[0]] === 'object')
          ? tables[INDEX_TABLES[0]]
          : {}
        const out = new Map()
        const keys = new Set()
        const stale = new Set()
        for (const [key, value] of Object.entries(rows)) {
          if (!value || typeof value !== 'object') continue
          const row = /** @type {Record<string, unknown>} */ (value)
          if (typeof row.rel !== 'string' || row.rel.length === 0) continue
          const fits = keyFitsRecord(key, row)
          if (!fits) stale.add(key)
          if (row.root !== root) continue
          if (fits) keys.add(key)
          out.set(row.rel, row)
        }
        lastWritten.set(root, keys)
        staleKeys = stale
        store.persisted = true
        store.reason = 'ok'
        return out
      } catch {
        store.persisted = false
        store.reason = 'read-failed'
        return new Map()
      }
    },
    write: async (rawRoot, diff) => {
      const root = canonicalRoot(rawRoot)
      const puts = (diff && Array.isArray(diff.put)) ? diff.put : []
      const dels = (diff && Array.isArray(diff.del)) ? diff.del : []
      writes = writes.then(async () => {
        const unit = await openUnit()
        if (!unit) {
          store.persisted = false
          store.reason = 'open-failed'
          return false
        }
        const keys = lastWritten.get(root) || new Set()
        for (const record of puts) {
          if (!record || typeof record.rel !== 'string' || !record.rel) continue
          const key = recordKey(root, record.rel)
          await unit.putRecord(INDEX_TABLES[0], key, { ...record, root })
          keys.add(key)
        }
        for (const rel of dels) {
          const key = recordKey(root, rel)
          await unit.deleteRecord(INDEX_TABLES[0], key)
          keys.delete(key)
        }
        lastWritten.set(root, keys)
        let cleaned = 0
        for (const key of staleKeys) {
          if (cleaned >= INDEX_CLEAN_PER_WRITE) break
          if (keys.has(key)) continue
          await unit.deleteRecord(INDEX_TABLES[0], key)
          staleKeys.delete(key)
          cleaned += 1
        }
        if (cleaned > 0) store.cleaned += cleaned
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
    flush: async () => {
      try {
        await writes
        return true
      } catch {
        return false
      }
    },
  }
  return store
}

export function sharedIndexStore(backend) {
  if (!backend || typeof backend !== 'object') return null
  const key = Symbol.for('dsh-knit.index')
  if (backend[key]) return backend[key]
  const store = createIndexStore({ backend })
  try {
    Object.defineProperty(backend, key, { value: store, enumerable: false, configurable: true })
  } catch {
    return store
  }
  return store
}
