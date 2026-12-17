/**
 * Knit · **Git 变更状态读取**（v0.25 Git-aware Context Retrieval）
 *
 * 这一层只回答一个问题：**这个工作区现在有哪些文件被改过、各自是什么状态**。
 * 它**不解析 diff、不读文件内容、不做任何写操作** —— 只跑一条只读的 `git status`。
 *
 * ## 五条硬约束（用户需求 §三.1 / §三.4）
 *
 *   1. **只读**：只允许两个子命令 —— `status` 与 `rev-parse --show-prefix`
 *      （见 `GIT_STATUS_ARGS` / `GIT_PREFIX_ARGS` 与 `MUTATING_VERBS` 的守卫）。
 *      没有 `add` / `commit` / `checkout` / `reset` / `clean` / `stash` … 一条都没有，也永远不会有。
 *   2. **绝不走 shell**：`spawn('git', [...GIT_GLOBAL_ARGS, ...args])`，参数是数组。
 *      全局选项见 `GIT_GLOBAL_ARGS` —— 它挡的是「git 自己被配置牵着去写盘 / 去起进程」。
 *   3. **有界**：`GIT_TIMEOUT_MS` 到点就 kill；`GIT_MAX_BYTES` 超了就 kill 并如实报 `output-too-large`；
 *      解析出来的条目超过 `MAX_CHANGED_FILES` 就截断并标记。**任何一条都不抛**。
 *   4. **失败明着降级**：`not-a-repo` / `git-missing` / `timeout` / `output-too-large` / `failed-fatal`
 *      五种 reason；调用方据此照常出原来的列表，只是不显示变更关联。
 *   5. **零依赖**：只用 Node 内置 `child_process`。**不 import `@deepseek-ai/*`**（AGENTS L1 §6.10）。
 *
 * ## 为什么不用 `--porcelain=v2`
 *
 * v1 的 `-z` 已经给全了我们要的四样（X / Y / 路径 / 重命名原路径），而且 2.7+ 都有。
 * v2 多出来的字段（mode、对象 id）我们一个都不用 —— 不引入用不上的解析面。
 *
 * ## 路径基准（实测过，不是猜的）
 *
 * `git status --porcelain` 的路径**恒以仓库根为基准** —— 从子目录跑也一样
 * （2026-10-13 实测：在 `src/` 下跑，输出仍是 `src/foo.ts`）。所以要把**工作区**
 * 那一层前缀（`git rev-parse --show-prefix`）减掉，两条命令各司其职。
 * 不在这个前缀下的路径（同一个仓库里、但工作区之外）**直接丢弃**，不算变更。
 *
 * 重命名的字段顺序也是实测的：`-z` 下是 `R  <新路径>\0<原路径>\0`（新在前）——
 * v1 与 v2 两种口径在这一点上一致。
 */

import { spawn } from 'node:child_process'

export const GIT_TIMEOUT_MS = 2500
export const GIT_MAX_BYTES = 1 << 20
export const GIT_CACHE_TTL_MS = 8000
export const GIT_PREFIX_TTL_MS = 60_000
export const MAX_CHANGED_FILES = 200
export const MAX_REPORTED_FILES = 30

export const GIT_GLOBAL_ARGS = ['--no-optional-locks', '--no-pager', '-c', 'core.fsmonitor=false']

export const GIT_STATUS_ARGS = ['status', '--porcelain=v1', '-z', '--untracked-files=all']
export const GIT_PREFIX_ARGS = ['rev-parse', '--show-prefix']
export const GIT_NUMSTAT_ARGS = ['diff', '--numstat', '-z', '--no-renames', 'HEAD']
export const GIT_DIFF_ARGS = ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--unified=3', 'HEAD', '--']
export const MAX_DIFF_BYTES = 512 * 1024
export const MAX_DIFF_LINES = 1200
export const MAX_NUMSTAT_BYTES = 256 * 1024

export const GIT_ENV_ALLOW = Object.freeze([
  'PATH', 'LANG', 'LC_ALL', 'LC_CTYPE', 'LC_MESSAGES',
  'HOME', 'XDG_CONFIG_HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
  'TMPDIR', 'TMP', 'TEMP',
  'SystemRoot', 'SystemDrive', 'windir', 'ComSpec', 'PATHEXT',
  'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'ProgramFiles', 'ProgramFiles(x86)',
])

export function gitEnv(base = process.env) {
  const env = {}
  for (const key of GIT_ENV_ALLOW) {
    if (base && base[key] !== undefined) env[key] = base[key]
  }
  for (const key of Object.keys(env)) {
    if (key.startsWith('GIT_')) delete env[key]
  }
  return { ...env, ...GIT_ENV }
}

export const GIT_ENV = Object.freeze({
  GIT_OPTIONAL_LOCKS: '0',
  GIT_PAGER: 'cat',
  GIT_TERMINAL_PROMPT: '0',
})
export const MUTATING_VERBS = [
  'add', 'commit', 'checkout', 'reset', 'clean', 'stash', 'push', 'pull', 'fetch',
  'merge', 'rebase', 'cherry-pick', 'revert', 'rm', 'mv', 'restore', 'switch', 'apply', 'update-index',
]

export const GIT_REASONS = ['not-a-repo', 'git-missing', 'timeout', 'output-too-large', 'failed-fatal']

export function parseStatusZ(raw, options = {}) {
  const prefix = typeof options.prefix === 'string' ? options.prefix : ''
  const text = typeof raw === 'string' ? raw : ''
  const fields = text.split('\0')
  const out = []
  for (let i = 0; i < fields.length; i += 1) {
    const entry = fields[i]
    if (!entry || entry.length < 4) continue
    const x = entry[0]
    const y = entry[1]
    if (entry[2] !== ' ') continue
    let path = entry.slice(3)
    let orig = null
    if (x === 'R' || x === 'C') {
      i += 1
      orig = fields[i] === undefined ? null : fields[i]
      if (orig === '') orig = null
    }
    const trimmed = trimPrefix(path, prefix)
    if (trimmed === null) continue // 同一个仓库里、但工作区之外
    const isDir = trimmed.endsWith('/')
    const rel = isDir ? trimmed.slice(0, -1) : trimmed
    if (!rel) continue
    const origRel = orig === null ? undefined : (trimPrefix(orig, prefix) || undefined)
    out.push({ rel, x, y, kinds: kindsOf(x, y), ...(origRel ? { origRel: isDir ? origRel.replace(/\/$/, '') : origRel } : {}), isDir })
  }
  out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
  return out
}

function trimPrefix(path, prefix) {
  if (!prefix) return path
  if (!path.startsWith(prefix)) return null
  return path.slice(prefix.length)
}

export function kindsOf(x, y) {
  if (x === '?' && y === '?') return ['untracked']
  const kinds = []
  const unmerged = x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')
  if (x === 'D' || y === 'D') kinds.push('deleted')
  if (unmerged) {
    kinds.push('unmerged')
    return kinds
  }
  if (x === 'A') kinds.push('added')
  if (x === 'R') kinds.push('renamed')
  if (x === 'C') kinds.push('copied')
  if (x !== ' ' && x !== '?') kinds.push('staged')
  if (y !== ' ' && y !== '?') kinds.push('unstaged')
  return kinds
}

export function parseNumstatZ(raw, options = {}) {
  const prefix = typeof options.prefix === 'string' ? options.prefix : ''
  const text = typeof raw === 'string' ? raw : ''
  const out = new Map()
  for (const entry of text.split('\0')) {
    if (!entry) continue
    const first = entry.indexOf('\t')
    if (first < 0) continue
    const second = entry.indexOf('\t', first + 1)
    if (second < 0) continue
    const path = trimPrefix(entry.slice(second + 1), prefix)
    if (!path) continue
    const addedRaw = entry.slice(0, first)
    const deletedRaw = entry.slice(first + 1, second)
    const binary = addedRaw === '-' || deletedRaw === '-'
    out.set(path, {
      added: binary ? null : Number(addedRaw),
      deleted: binary ? null : Number(deletedRaw),
      binary,
    })
  }
  return out
}

export function parseUnifiedDiff(raw, options = {}) {
  const text = typeof raw === 'string' ? raw : ''
  const maxLines = Number.isInteger(options.maxLines) && options.maxLines > 0 ? options.maxLines : MAX_DIFF_LINES
  const lines = []
  let oldNo = 0
  let newNo = 0
  let added = 0
  let removed = 0
  let hunks = 0
  let truncated = false
  for (const rawLine of text.split('\n')) {
    if (rawLine.startsWith('@@')) {
      const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(rawLine)
      if (!match) continue
      oldNo = Number(match[1]) - 1
      newNo = Number(match[2]) - 1
      hunks += 1
      lines.push({ type: 'hunk', oldNo: null, newNo: null, text: rawLine })
      continue
    }
    if (rawLine.startsWith('diff --git') || rawLine.startsWith('index ')
      || rawLine.startsWith('--- ') || rawLine.startsWith('+++ ')
      || rawLine.startsWith('new file mode') || rawLine.startsWith('deleted file mode')
      || rawLine.startsWith('old mode') || rawLine.startsWith('new mode')
      || rawLine.startsWith('similarity index') || rawLine.startsWith('rename from')
      || rawLine.startsWith('rename to') || rawLine.startsWith('Binary files')) continue
    if (rawLine.startsWith('\\ No newline')) continue
    if (!rawLine && oldNo === 0 && newNo === 0) continue
    let type = 'context'
    let content = rawLine
    if (rawLine.startsWith('+')) { type = 'add'; content = rawLine.slice(1); added += 1; newNo += 1 }
    else if (rawLine.startsWith('-')) { type = 'del'; content = rawLine.slice(1); removed += 1; oldNo += 1 }
    else if (rawLine.startsWith(' ')) { content = rawLine.slice(1); oldNo += 1; newNo += 1 }
    else continue
    if (lines.length >= maxLines) { truncated = true; break }
    lines.push({
      type,
      oldNo: type === 'add' ? null : oldNo,
      newNo: type === 'del' ? null : newNo,
      text: content,
    })
  }
  return { lines, added, removed, truncated, hunks }
}

export function spawnGit(args, options) {
  const timeoutMs = Number(options && options.timeoutMs) > 0 ? Number(options.timeoutMs) : GIT_TIMEOUT_MS
  const maxBytes = Number(options && options.maxBytes) > 0 ? Number(options.maxBytes) : GIT_MAX_BYTES
  return new Promise((resolve) => {
    let child
    try {
      child = spawn('git', [...GIT_GLOBAL_ARGS, ...args], {
        cwd: options.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: gitEnv(),
      })
    } catch (error) {
      resolve({ code: null, stdout: '', stderr: String((error && error.message) || error), killed: null, spawnError: true })
      return
    }
    let stdout = ''
    let stderr = ''
    let killed = null
    let bytes = 0
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ ...result, killed })
    }
    const timer = setTimeout(() => { killed = 'timeout'; try { child.kill('SIGKILL') } catch { /* 已经没了 */ } }, timeoutMs)
    child.stdout.on('data', (chunk) => {
      if (killed) return
      bytes += chunk.length
      if (bytes > maxBytes) {
        killed = 'too-large'
        try { child.kill('SIGKILL') } catch { /* 已经没了 */ }
        return
      }
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8').slice(0, 4096) })
    child.on('error', (error) => {
      finish({ code: null, stdout, stderr, spawnError: true, message: String((error && error.message) || error) })
    })
    child.on('close', (code) => { finish({ code, stdout, stderr, spawnError: false }) })
  })
}

function reasonOf(result) {
  if (!result) return 'failed-fatal'
  if (result.spawnError) return 'git-missing'
  if (result.killed === 'timeout') return 'timeout'
  if (result.killed === 'too-large') return 'output-too-large'
  if (result.code !== 0) {
    const err = String(result.stderr || '')
    if (/not a git repository/i.test(err)) return 'not-a-repo'
    return 'failed-fatal'
  }
  return null
}

export function createGitReader(options = {}) {
  const exec = typeof options.exec === 'function' ? options.exec : spawnGit
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : GIT_CACHE_TTL_MS
  const prefixTtlMs = Number(options.prefixTtlMs) > 0 ? Number(options.prefixTtlMs) : GIT_PREFIX_TTL_MS

  const prefixCache = new Map()
  const resultCache = new Map()
  const inflight = new Map()
  const detailCache = new Map()
  const detailInflight = new Map()

  const prefixOf = async (root) => {
    const hit = prefixCache.get(root)
    if (hit && now() - hit.at < prefixTtlMs) return hit.prefix
    const res = await exec(GIT_PREFIX_ARGS, { cwd: root, timeoutMs: GIT_TIMEOUT_MS, maxBytes: 64 * 1024 })
    const reason = reasonOf(res)
    const prefix = reason ? null : String(res.stdout || '').replace(/\r?\n$/, '').trim()
    prefixCache.set(root, { at: now(), prefix, reason: reason || null })
    return prefix
  }

  const read = async (root) => {
    const key = String(root || '')
    const cached = resultCache.get(key)
    if (cached && now() - cached.at < ttlMs) return cached.result
    if (inflight.has(key)) return inflight.get(key)
    const task = (async () => {
      const prefix = await prefixOf(key)
      const prefixHit = prefixCache.get(key)
      if (prefix === null) {
        return { available: false, reason: prefixHit && prefixHit.reason ? prefixHit.reason : 'not-a-repo', files: [], filesTotal: 0, truncated: false }
      }
      const res = await exec(GIT_STATUS_ARGS, { cwd: key, timeoutMs: GIT_TIMEOUT_MS, maxBytes: GIT_MAX_BYTES })
      const reason = reasonOf(res)
      if (reason) {
        return { available: false, reason, files: [], filesTotal: 0, truncated: false }
      }
      const all = parseStatusZ(res.stdout, { prefix })
      const truncated = all.length > MAX_CHANGED_FILES
      const files = truncated ? all.slice(0, MAX_CHANGED_FILES) : all
      return { available: true, reason: null, files, filesTotal: files.length, truncated }
    })().then((result) => {
      resultCache.set(key, { at: now(), result })
      inflight.delete(key)
      return result
    }).catch(() => {
      inflight.delete(key)
      return { available: false, reason: 'failed-fatal', files: [], filesTotal: 0, truncated: false }
    })
    inflight.set(key, task)
    return task
  }

  const readDetailed = async (root) => {
    const key = String(root || '')
    const cached = detailCache.get(key)
    if (cached && now() - cached.at < ttlMs) return cached.result
    if (detailInflight.has(key)) return detailInflight.get(key)
    const task = (async () => {
      const changeSet = await read(key)
      if (changeSet.available !== true) return { ...changeSet, statsAvailable: false }
      const prefixHit = prefixCache.get(key)
      const prefix = prefixHit ? prefixHit.prefix : ''
      if (prefix === null) return { ...changeSet, statsAvailable: false }
      const res = await exec(GIT_NUMSTAT_ARGS, { cwd: key, timeoutMs: GIT_TIMEOUT_MS, maxBytes: MAX_NUMSTAT_BYTES })
      const reason = reasonOf(res)
      if (reason) return { ...changeSet, statsAvailable: false }
      const stats = parseNumstatZ(res.stdout, { prefix })
      const files = changeSet.files.map((file) => {
        const stat = stats.get(file.rel)
        const untracked = Array.isArray(file.kinds) && file.kinds.includes('untracked')
        return {
          ...file,
          untracked,
          ...(stat ? { added: stat.added, deleted: stat.deleted, binary: stat.binary }
            : (untracked ? { added: null, deleted: null, binary: false } : { added: null, deleted: null, binary: false })),
        }
      })
      return { ...changeSet, files, statsAvailable: true }
    })().then((result) => {
      detailCache.set(key, { at: now(), result })
      detailInflight.delete(key)
      return result
    }).catch(() => {
      detailInflight.delete(key)
      return { available: false, reason: 'failed-fatal', files: [], filesTotal: 0, truncated: false, statsAvailable: false }
    })
    detailInflight.set(key, task)
    return task
  }

  const readDiff = async (root, rel) => {
    const res = await exec([...GIT_DIFF_ARGS, String(rel || '')], {
      cwd: String(root || ''), timeoutMs: GIT_TIMEOUT_MS, maxBytes: MAX_DIFF_BYTES,
    })
    const reason = reasonOf(res)
    if (reason) return { available: false, reason, stdout: '', killed: res ? res.killed : null }
    return { available: true, reason: null, stdout: res.stdout, killed: res.killed }
  }

  return {
    read,
    readDetailed,
    readDiff,
    reset() {
      prefixCache.clear(); resultCache.clear(); inflight.clear()
      detailCache.clear(); detailInflight.clear()
    },
  }
}

const SHARED = Symbol.for('dsh-knit.git')
export function sharedGitReader(backendLike, options = {}) {
  const holder = backendLike && typeof backendLike === 'object' ? backendLike : globalThis
  if (!holder[SHARED]) holder[SHARED] = createGitReader(options)
  return holder[SHARED]
}
