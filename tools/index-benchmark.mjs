/**
 * Knit · v0.22 **增量索引基准**（可复现，不是断言）
 *
 * ── 为什么要有这个 ─────────────────────────────────────
 *
 * v0.22 是**内部性能与一致性能力**，它唯一的交付物就是「未变化的文件不再被重新读取 /
 * 解析」，以及「索引坏掉时能降级而不是悄悄给出错的结果」。这两句话都不能靠肉眼判断，
 * 只能靠**同一套可重复的语料 + 明确到次数的计数**来衡量（提示词 §6）。
 *
 * 所以这个工具测量的是三样东西：
 *   1. **墙钟**（ms）；
 *   2. **fs 真实调用次数**（`stat` / `readFile` / `readdir` / 读入字节）—— 由子进程在
 *      **插件被导入之前**给 `fs.promises` 打计数钩子拿到，不靠插件自报；
 *   3. **插件自己的索引计数**（`indexStatsFor()`：`readFiles` / `reused` / `verified` /
 *      `repaired` / `put` / `del`）—— 用来交叉验证第 2 项，并区分「复用」与「重读」。
 *
 * ⚠️ **钩子只对 `require('node:fs/promises')` 返回的那个对象做原地改写**，不改任何源码。
 * 「在 `Module._load` 里返回一个包装对象」是**没用的**（ESM 对 builtin 命名空间忽略
 * CJS 的返回值，实测计数恒为 0）—— 这个坑踩过，记在这里免得下次再踩。
 *
 * ── 场景 ───────────────────────────────────────────────
 *
 * 每个场景都在**全新的子进程**里跑（冷启动必须真的是第一次，不能在同一进程里热过），
 * 合成工作区里的 mtime 是固定值，所以结果可复现：
 *
 *   cold      建索引：空存储 + 首次扫描
 *   warm      重启后首扫：索引已在盘上，文件一个字没变（**v0.22 的主要收益点**）
 *   warm2     同一进程内再扫一次（对照：进程内 `cache` 早就兑现了这一段）
 *   touch     改一个文件（内容 + mtime）后扫描
 *   add       新增一个文件后扫描
 *   del       删除一个文件后扫描
 *   rename    重命名一个文件后扫描
 *   stale     把内容改掉但**保持字节长度与 mtime 不变**后扫描，抽验预算足以覆盖全部
 *             复用项 ⇒ 必须抓到并重建（这是「mtime/size 不是唯一证据」的证伪场景）
 *   corrupt   存储里某条记录被写坏 ⇒ 必须不抛错、退回读盘、重建
 *   openfail  KV 单元打不开 ⇒ `persisted:false` 且扫描照常可用
 *   nostorage 完全没有存储 ⇒ 行为与 v0.21 一致
 *   parity    同一语料、同一任务，索引开 / 关两次独立进程 ⇒ Context Pack 逐字节一致
 *
 * 用法：
 *   node knit/tools/index-benchmark.mjs                          # 默认 100,500,1000,5000,10000
 *   node knit/tools/index-benchmark.mjs --sizes 100,1000         # 指定规模
 *   node knit/tools/index-benchmark.mjs --sizes 1000 --pad 8000 # 每篇补 8KB（看「省下的量随文件大小增长」）
 *   node knit/tools/index-benchmark.mjs --sizes 1000 --scansort time  # 时间序（不吃正文）
 *   node knit/tools/index-benchmark.mjs --sizes 1000 --shape scan      # 生产形状（不预热）
 *   node knit/tools/index-benchmark.mjs --json                   # 机器可读
 *   node knit/tools/index-benchmark.mjs --dir-mtime              # APFS 目录 mtime 实验
 *   node knit/tools/index-benchmark.mjs --phases                 # 语料阶段 vs 检索阶段占比
 *   node knit/tools/index-benchmark.mjs --keep                   # 保留临时工作区
 *
 * 依赖：无（只用 Node 内置 + Knit 自己的源码）。**不进 `npm test`** —— 它是基准，不是断言。
 * 需要断言的七条验收在 `test/index-incremental.test.mjs` 里，那个才进 `npm test`。
 *
 * @module tools/index-benchmark
 */

import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const nodeRequire = createRequire(import.meta.url)
const {
  mkdir, readFile, writeFile, readdir, rm, stat, utimes, rename, unlink, mkdtemp,
} = nodeRequire('node:fs/promises')

const HERE = dirname(fileURLToPath(import.meta.url))
const INDEX_JS = join(HERE, '..', 'src', 'host', 'index.js')
const INDEX_STORE_JS = join(HERE, '..', 'src', 'host', 'index-store.js')


const TOPICS = [
  ['排序算法', '相关性打分用 BM25，引入 IDF 抑制高频词，加上长度归一化与 k1 饱和'],
  ['键盘导航', '方向键移动即预览，回车切换展开，Esc 收起，焦点环用中性描边'],
  ['图片视频', '方形缩略图网格最少三列，视频取首帧当海报，走 HTTP Range 流式播放'],
  ['主题令牌', '强调色只允许一个来源，表面分层用 module platform，灰底要降一档'],
  ['接口契约', '列表接口返回 mode topic keywords total，错误只回错误码不回文案'],
  ['路径越界', '读文件接口必须落在工作区内，扩展名白名单，响应带 nosniff 与 sandbox'],
  ['发布流程', '先跑测试确认全绿，再核对版本号与打包内容，最后提交市场收录'],
  ['竞品调研', '全库插件总数与下载量分布，文档类目头部全是生成工具，记忆类目又深又热'],
  ['悬停浮层', '只读浮层列最近五篇，延迟显示与收起，点击才进右边栏不推挤布局'],
  ['权限模型', '按工具层控制权限，审批策略 ask，写操作受白名单约束'],
  ['会话事件', '事件流按 seq 追加，快照读取最近若干条，只认真人输入的用户消息'],
  ['本地优先', '不调模型不联网，全部是确定性字符串运算，文档不出本机'],
]

const NOISE = [
  '这里记录一些零散的想法与待办事项，与当前话题没有直接关系',
  '这段是为了把文档撑长而写的填充内容，反复出现项目名与常见词',
  '讨论过几次但没有结论，先记在这里以后再看',
]

const BASE_SECONDS = Math.floor(Date.UTC(2026, 0, 1) / 1000)

let PAD_BYTES = 0

let SCAN_SORT = 'relevance'

let SHAPE = 'collect'

function contentOf(i, isCode, rev = 'A') {
  const [title, body] = TOPICS[i % TOPICS.length]
  const pad = PAD_BYTES > 0 ? `${'填充段落，用来让文件接近真实大小。'.repeat(Math.ceil(PAD_BYTES / 18)).slice(0, PAD_BYTES)}\n\n` : ''
  if (isCode) {
    return `// ${title} ${i}\n// ${body}\n\nexport function mod${i}(input) {\n  const ${'value'} = input\n  return ${i} + value\n}\n\n/* ${NOISE[i % NOISE.length]} */\n${pad}// <!--rev:${rev}-->\n`
  }
  return `# ${title} ${i}\n\n${body}\n\n## 细节\n\n第 ${i} 篇。${NOISE[i % NOISE.length]}\n\n${pad}- 要点一\n- 要点二\n\n<!--rev:${rev}-->\n`
}

function relOf(i) {
  const bucket = `mod${String(Math.floor(i / 50)).padStart(3, '0')}`
  const ext = i % 5 === 3 ? '.js' : '.md'
  return `${bucket}/f${String(i).padStart(5, '0')}${ext}`
}

async function generate(root, n) {
  await mkdir(root, { recursive: true })
  let written = 0
  for (let i = 0; i < n; i += 1) {
    const rel = relOf(i)
    const abs = join(root, rel)
    await mkdir(dirname(abs), { recursive: true })
    await writeFile(abs, contentOf(i, rel.endsWith('.js')))
    const t = BASE_SECONDS + i
    await utimes(abs, t, t)
    written += 1
  }
  return written
}


function makeDiskBackend(root, options = {}) {
  const opened = new Set()
  const unitDir = (name, table) => join(root, name, table)
  return {
    opened,
    kv: {
      async open(descriptor) {
        if (options.failOpen) throw new Error('medium-unavailable')
        if (opened.has(descriptor.name)) {
          throw new Error(`unit '${descriptor.name}' is already open; a unit has exactly one live handle`)
        }
        opened.add(descriptor.name)
        const dirs = {}
        for (const table of descriptor.tables) dirs[table] = unitDir(descriptor.name, table)
        return {
          async loadAll() {
            const tables = {}
            for (const table of descriptor.tables) {
              const rows = {}
              let names = []
              try {
                names = await readdir(dirs[table])
              } catch {
                names = []
              }
              for (const file of names) {
                if (!file.endsWith('.json')) continue
                const key = file.slice(0, -'.json'.length)
                try {
                  rows[key] = JSON.parse(await readFile(join(dirs[table], file), 'utf8'))
                } catch {
                }
              }
              tables[table] = rows
            }
            return { unit: { name: descriptor.name, version: descriptor.version }, global: null, tables }
          },
          async putRecord(table, key, value) {
            await mkdir(dirs[table], { recursive: true })
            const tmp = join(dirs[table], `${randomUUID()}.tmp`)
            await writeFile(tmp, JSON.stringify(value))
            await rename(tmp, join(dirs[table], `${key}.json`))
          },
          async deleteRecord(table, key) {
            try {
              await unlink(join(dirs[table], `${key}.json`))
            } catch {
            }
          },
          async setGlobal() {},
          async close() {
            opened.delete(descriptor.name)
          },
        }
      },
    },
  }
}


function installFsCounters() {
  const realFs = nodeRequire('node:fs')
  const realFsp = nodeRequire('node:fs/promises')
  const counts = { stat: 0, readFile: 0, readdir: 0, readFileSync: 0, bytes: 0 }
  const wrapAsync = (obj, name, key) => {
    const orig = obj[name]
    if (typeof orig !== 'function') return
    obj[name] = function patched(...args) {
      counts[key] += 1
      const out = orig.apply(this, args)
      if (key === 'readFile' && out && typeof out.then === 'function') {
        return out.then((result) => {
          if (typeof result === 'string') counts.bytes += Buffer.byteLength(result)
          else if (result && typeof result.length === 'number') counts.bytes += result.length
          return result
        })
      }
      return out
    }
  }
  wrapAsync(realFsp, 'stat', 'stat')
  wrapAsync(realFsp, 'readFile', 'readFile')
  wrapAsync(realFsp, 'readdir', 'readdir')
  wrapAsync(realFs, 'readFileSync', 'readFileSync')
  return counts
}


async function worker(flags) {
  const counts = installFsCounters()
  const plugin = await import(pathToFileURL(INDEX_JS).href)
  const storeMod = await import(pathToFileURL(INDEX_STORE_JS).href)
  const { setIndexRegistry, resetIndexMemory, indexStatsFor, setIndexVerifyBudget, indexStorageStatus } = plugin

  const root = flags.root
  const storeRoot = flags.store
  const scenario = flags.scenario
  const query = flags.query || '排序算法 相关性打分 IDF'
  const budget = flags.budget == null ? null : Number(flags.budget)

  resetIndexMemory()
  if (budget != null) setIndexVerifyBudget(budget)

  const out = {
    scenario,
    ok: false,
    ms: {},
    fs: {},
    fsCollect: {},
    index: null,
    indexCollect: null,
    storage: null,
    collected: null,
    storeRows: 0,
    packHash: '',
    error: '',
  }

  if (scenario !== 'nostorage' && SHAPE === 'collect') {
    const backend = makeDiskBackend(storeRoot, { failOpen: scenario === 'openfail' })
    const store = storeMod.createIndexStore({ backend })
    try {
      out.storeRows = (await store.read(root)).size
    } catch {
      out.storeRows = -1
    }
    setIndexRegistry(store)
  } else if (SHAPE === 'collect') {
    setIndexRegistry(null)
  }
  if (SHAPE !== 'collect') {
    const backend = makeDiskBackend(storeRoot, { failOpen: scenario === 'openfail' })
    const store = storeMod.createIndexStore({ backend })
    setIndexRegistry(scenario === 'nostorage' ? null : store)
    out.storeRows = -2
  }

  const now = () => Number(process.hrtime.bigint() / 1000n) / 1000
  const fsBefore = { ...counts }

  try {
    const t0 = now()
    const collected = SHAPE === 'scan' ? null : await plugin.collectDocs(root)
    const t1 = now()
    if (SHAPE !== 'scan') out.ms.collect = Math.round((t1 - t0) * 100) / 100
    out.indexCollect = indexStatsFor(root) || null
    for (const key of Object.keys(counts)) {
      out.fsCollect[key] = counts[key] - (fsBefore[key] || 0)
    }
    out.collected = collected ? {
      docs: collected.docs.length,
      code: collected.code.length,
      media: collected.media.length,
    } : null

    const a0 = now()
    const payload = SCAN_SORT === 'time'
      ? await plugin.scan(root, 20, { sort: 'time', kind: 'context' })
      : await plugin.scan(root, 20, { sort: 'relevance', query, kind: 'context' })
    const a1 = now()
    out.ms.scan = Math.round((a1 - a0) * 100) / 100
    if (SHAPE === 'scan') {
      out.indexCollect = indexStatsFor(root) || null
      for (const key of Object.keys(counts)) {
        out.fsCollect[key] = counts[key] - (fsBefore[key] || 0)
      }
    }

    const pack = await plugin.buildContextFor(payload.hostRoot, {
      ranked: payload.ranked,
      total: payload.total,
      task: payload.task,
      topic: payload.topic,
    })
    out.packHash = hashOf(JSON.stringify({
      pinned: pack.pinned || [],
      primary: pack.primary || [],
      supporting: pack.supporting || [],
      related: pack.related || [],
    }))

    if (flags.two === '1') {
      const b0 = now()
      await plugin.collectDocs(root)
      const b1 = now()
      out.ms.collect2 = Math.round((b1 - b0) * 100) / 100
    }

    out.index = indexStatsFor(root) || null
    out.storage = indexStorageStatus()
    out.ok = true
  } catch (error) {
    out.error = String((error && error.stack) || error)
  }

  for (const key of Object.keys(counts)) {
    out.fs[key] = counts[key] - (fsBefore[key] || 0)
  }
  process.stdout.write(`@@RESULT@@ ${JSON.stringify(out)}\n`)
}

function hashOf(text) {
  const { createHash } = nodeRequire('node:crypto')
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16)
}

function runWorker(spec) {
  const args = [fileURLToPath(import.meta.url), '--worker',
    '--root', spec.root, '--store', spec.store, '--scenario', spec.scenario]
  if (spec.budget != null) args.push('--budget', String(spec.budget))
  if (spec.two) args.push('--two', '1')
  if (PAD_BYTES > 0) args.push('--pad', String(PAD_BYTES))
  if (SCAN_SORT !== 'relevance') args.push('--scansort', SCAN_SORT)
  const shape = spec.shape || SHAPE
  if (shape !== 'collect') args.push('--shape', shape)
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('close', (code) => {
      const line = stdout.split('\n').find((l) => l.startsWith('@@RESULT@@ '))
      if (!line) {
        resolve({ scenario: spec.scenario, ok: false, error: `child exit ${code}: ${stderr.trim() || stdout.trim()}` })
        return
      }
      resolve(JSON.parse(line.slice('@@RESULT@@ '.length)))
    })
  })
}


const STRAY_FILES = ['mod000/zzz-new.md', 'mod000/renamed-00002.md']

const MUTATING = new Set(['touch', 'add', 'del', 'rename', 'stale', 'corrupt'])

async function restoreBaseline(root, n) {
  for (const rel of STRAY_FILES) {
    try {
      await unlink(join(root, rel))
    } catch {
    }
  }
  await generate(root, n)
}

const PREPARE = {
  cold: async () => {},
  warm: async () => {},
  warm2: async () => {},
  touch: async (root) => {
    const abs = join(root, relOf(0))
    await writeFile(abs, `${contentOf(0, false)}\n多出来的一行改动\n`)
  },
  add: async (root) => {
    const abs = join(root, STRAY_FILES[0])
    await writeFile(abs, contentOf(7, false))
    const t = BASE_SECONDS + 99999
    await utimes(abs, t, t)
  },
  del: async (root) => {
    await unlink(join(root, relOf(1)))
  },
  rename: async (root) => {
    await rename(join(root, relOf(2)), join(root, STRAY_FILES[1]))
  },
  stale: async (root) => {
    const abs = join(root, relOf(0))
    const before = await stat(abs)
    await writeFile(abs, contentOf(0, false, 'B'))
    const after = await stat(abs)
    await utimes(abs, before.atimeMs / 1000, before.mtimeMs / 1000)
    const restored = await stat(abs)
    if (after.size !== before.size || Math.abs(restored.mtimeMs - before.mtimeMs) > 1) {
      throw new Error('stale 场景准备失败：无法造出「同长度同 mtime」的改写')
    }
  },
  corrupt: async (root, store) => {
    const { relToKey } = await import(pathToFileURL(INDEX_STORE_JS).href)
    const file = join(store, 'knit_index', 'files', `${relToKey(relOf(0))}.json`)
    await writeFile(file, '{"root": "knit_index", "rel": ') // 故意写坏
  },
  openfail: async () => {},
  nostorage: async () => {},
  parity: async () => {},
}

async function runSize(base, n, keep) {
  const root = join(base, `ws${n}`)
  const store = join(base, `store${n}`)
  await generate(root, n)
  const results = []
  let dirty = false
  let built = false

  for (const scenario of ['cold', 'warm', 'warm2', 'touch', 'add', 'del', 'rename']) {
    if (scenario === 'cold') {
      await rm(store, { recursive: true, force: true })
    } else if (dirty) {
      await restoreBaseline(root, n)
      dirty = false
    }
    if (SHAPE === 'scan' && scenario !== 'cold' && !built) {
      await runWorker({ root, store, scenario: 'cold', budget: null, two: false, shape: 'collect' })
      built = true
    }
    await PREPARE[scenario](root, store)
    if (MUTATING.has(scenario)) dirty = true
    const out = await runWorker({
      root, store, scenario, two: scenario === 'warm2', budget: null,
    })
    out.size = n
    results.push(out)
  }

  if (n === 1000) {
    for (const scenario of ['stale', 'corrupt', 'openfail', 'nostorage']) {
      if (dirty) {
        await restoreBaseline(root, n)
        dirty = false
      }
      if (scenario === 'openfail' || scenario === 'nostorage') {
        await rm(store, { recursive: true, force: true })
      }
      await PREPARE[scenario](root, store)
      if (MUTATING.has(scenario)) dirty = true
      const budget = scenario === 'stale' ? 100000 : null
      const out = await runWorker({ root, store, scenario, budget, two: false })
      out.size = n
      results.push(out)
    }

    await restoreBaseline(root, n)
    await rm(store, { recursive: true, force: true })
    await runWorker({ root, store, scenario: 'cold', budget: null })
    const on = await runWorker({ root, store, scenario: 'warm', budget: 0 })
    const off = await runWorker({ root, store, scenario: 'nostorage', budget: null })
    on.size = n
    on.scenario = 'parity-on'
    off.size = n
    off.scenario = 'parity-off'
    results.push(on, off)
    dirty = true
  }

  if (!keep) {
    await rm(root, { recursive: true, force: true })
    await rm(store, { recursive: true, force: true })
  }
  return results
}


async function dirMtimeExperiment(base) {
  const root = join(base, 'dirmtime')
  await rm(root, { recursive: true, force: true })
  await mkdir(join(root, 'sub', 'deep'), { recursive: true })
  await writeFile(join(root, 'sub', 'deep', 'a.md'), 'a')
  await writeFile(join(root, 'sub', 'b.md'), 'b')
  const snap = async () => ({
    root: (await stat(root)).mtimeMs,
    sub: (await stat(join(root, 'sub'))).mtimeMs,
    deep: (await stat(join(root, 'sub', 'deep'))).mtimeMs,
  })
  const before = await snap()
  await writeFile(join(root, 'sub', 'deep', 'a.md'), 'a changed but mtime of file only')
  const afterEdit = await snap()
  await writeFile(join(root, 'sub', 'deep', 'new.md'), 'new')
  const afterAdd = await snap()
  await unlink(join(root, 'sub', 'deep', 'new.md'))
  const afterDel = await snap()
  return {
    editExistingFile: {
      changed: {
        root: afterEdit.root !== before.root,
        sub: afterEdit.sub !== before.sub,
        deep: afterEdit.deep !== before.deep,
      },
      verdict: '写已存在文件只改文件自身 mtime，目录 mtime 不变',
    },
    addFile: {
      changed: {
        root: afterAdd.root !== afterEdit.root,
        sub: afterAdd.sub !== afterEdit.sub,
        deep: afterAdd.deep !== afterEdit.deep,
      },
      verdict: '新增/删除只更新**直接父目录** mtime，不向上传播',
    },
    deleteFile: {
      changed: {
        root: afterDel.root !== afterAdd.root,
        sub: afterDel.sub !== afterAdd.sub,
        deep: afterDel.deep !== afterAdd.deep,
      },
    },
  }
}

async function phasesExperiment(base, sizes) {
  const plugin = await import(pathToFileURL(INDEX_JS).href)
  const rows = []
  for (const n of sizes) {
    const root = join(base, `ws${n}`)
    await generate(root, n)
    plugin.resetIndexMemory()
    plugin.setIndexRegistry(null)
    const now = () => Number(process.hrtime.bigint() / 1000n) / 1000
    const t0 = now()
    await plugin.collectDocs(root)
    const t1 = now()
    await plugin.scan(root, 20, { sort: 'relevance', query: '排序算法 相关性打分 IDF', kind: 'context' })
    const t2 = now()
    const t3 = now()
    await plugin.collectDocs(root)
    const t4 = now()
    await plugin.scan(root, 20, { sort: 'relevance', query: '排序算法 相关性打分 IDF', kind: 'context' })
    const t5 = now()
    rows.push({
      size: n,
      coldCollectMs: round(t1 - t0),
      coldScanExtraMs: round(t2 - t1),
      warmCollectMs: round(t4 - t3),
      warmScanExtraMs: round(t5 - t4),
    })
  }
  return rows
}

function round(ms) {
  return Math.round(ms * 100) / 100
}


function summarize(row) {
  const fs = row.fs || {}
  const fsCollect = row.fsCollect && Object.keys(row.fsCollect).length ? row.fsCollect : fs
  const idx = row.indexCollect || {}
  return {
    size: row.size,
    scenario: row.scenario,
    collectMs: row.ms && row.ms.collect != null ? row.ms.collect : null,
    collect2Ms: row.ms && row.ms.collect2 != null ? row.ms.collect2 : null,
    scanMs: row.ms && row.ms.scan != null ? row.ms.scan : null,
    stat: fsCollect.stat || 0,
    readFile: fsCollect.readFile || 0,
    readdir: fsCollect.readdir || 0,
    kib: Math.round(((fsCollect.bytes || 0) / 1024) * 10) / 10,
    wholeRead: fs.readFile || 0,
    wholeKib: Math.round(((fs.bytes || 0) / 1024) * 10) / 10,
    storeRows: row.storeRows,
    readFiles: idx.readFiles == null ? null : idx.readFiles,
    cached: idx.cached == null ? null : idx.cached,
    reused: idx.reused == null ? null : idx.reused,
    verified: idx.verified == null ? null : idx.verified,
    repaired: idx.repaired == null ? null : idx.repaired,
    put: idx.put == null ? null : idx.put,
    del: idx.del == null ? null : idx.del,
    docs: row.collected ? row.collected.docs : null,
    code: row.collected ? row.collected.code : null,
    packHash: row.packHash || '',
    ok: row.ok,
    error: row.error || '',
  }
}

function printTable(rows) {
  const head = [
    'size', 'scenario', 'collect(ms)', 'collect2(ms)', 'scan(ms)',
    'c.stat', 'c.read', 'c.readdir', 'c.KiB', 'w.read', 'w.KiB', 'store', 'readFiles', 'cached', 'reused', 'verified', 'repaired', 'put', 'del', 'docs/code',
  ]
  const body = rows.map(summarize).map((r) => [
    String(r.size), r.scenario,
    fmt(r.collectMs), fmt(r.collect2Ms), fmt(r.scanMs),
    String(r.stat), String(r.readFile), String(r.readdir), String(r.kib),
    String(r.wholeRead), String(r.wholeKib),
    fmt(r.storeRows),
    fmt(r.readFiles), fmt(r.cached), fmt(r.reused), fmt(r.verified), fmt(r.repaired), fmt(r.put), fmt(r.del),
    r.docs == null ? '-' : `${r.docs}/${r.code}`,
  ])
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((row) => row[i].length)))
  const line = (cells) => cells.map((cell, i) => cell.padEnd(widths[i])).join('  ')
  console.log(line(head))
  console.log(widths.map((w) => '─'.repeat(w)).join('  '))
  for (const row of body) console.log(line(row))
}

function fmt(value) {
  return value == null ? '-' : String(value)
}


function parseArgs(argv) {
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i]
    if (!item.startsWith('--')) continue
    const name = item.slice(2)
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) {
      flags[name] = next
      i += 1
    } else {
      flags[name] = '1'
    }
  }
  return flags
}

async function main() {
  const flags = parseArgs(process.argv.slice(2))
  if (flags.worker) {
    if (flags.pad) PAD_BYTES = Math.max(0, Number(flags.pad) || 0)
    if (flags.scansort === 'time') SCAN_SORT = 'time'
    if (flags.shape === 'scan') SHAPE = 'scan'
    await worker(flags)
    return
  }
  if (flags.pad) PAD_BYTES = Math.max(0, Number(flags.pad) || 0)
  if (flags.scansort === 'time') SCAN_SORT = 'time'
  if (flags.shape === 'scan') SHAPE = 'scan'

  const sizes = String(flags.sizes || '100,500,1000,5000,10000')
    .split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0)
  const keep = !!flags.keep
  const base = keep
    ? await mkdtemp(join(tmpdir(), 'knit-index-bench-keep-'))
    : await mkdtemp(join(tmpdir(), 'knit-index-bench-'))

  const results = []
  try {
    if (flags['dir-mtime']) {
      const out = await dirMtimeExperiment(base)
      console.log('\n── APFS 目录 mtime 实验 ─────────────────────────────')
      console.log(JSON.stringify(out, null, 2))
      return
    }
    if (flags.phases) {
      const rows = await phasesExperiment(base, sizes)
      console.log('\n── 阶段占比（语料 vs 检索）──────────────────────────')
      for (const row of rows) {
        console.log(`N=${String(row.size).padEnd(6)} 冷: collect ${row.coldCollectMs}ms + 检索额外 ${row.coldScanExtraMs}ms`
          + `   热: collect ${row.warmCollectMs}ms + 检索额外 ${row.warmScanExtraMs}ms`)
      }
      return
    }

    for (const n of sizes) {
      const rows = await runSize(base, n, keep)
      results.push(...rows)
    }

    if (flags.json) {
      console.log(JSON.stringify({ sizes, results: results.map(summarize), raw: results }, null, 2))
      return
    }

    console.log('\n── v0.22 增量索引基准（合成语料，mtime 固定）─────────────')
    console.log('c.* = **语料阶段**（`collectDocs`）的 fs 计数与读入量 —— v0.22 要优化的就是这一段')
    console.log('w.* = 整个场景进程的 `readFile` 次数与读入量（含 `scan()` 按需补正文，裁决 A 已记下的代价）')
    console.log('readFiles/cached/reused/verified/repaired/put/del = 插件自报的语料阶段读数\n')
    printTable(results)

    const parity = results.filter((r) => r.scenario === 'parity-on' || r.scenario === 'parity-off')
    if (parity.length === 2) {
      const [on, off] = parity
      console.log(`\nContext Pack parity: on=${on.packHash} off=${off.packHash} → ${on.packHash === off.packHash ? '一致 ✓' : '不一致 ✗'}`)
    }
    const failures = results.filter((r) => !r.ok)
    if (failures.length > 0) {
      console.log(`\n⚠️ ${failures.length} 个场景失败：`)
      for (const row of failures) console.log(`  · ${row.size}/${row.scenario}: ${row.error}`)
    }
  } finally {
    if (!keep) await rm(base, { recursive: true, force: true })
    else console.log(`\n（保留：${base}）`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  await main()
}
