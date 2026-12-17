/**
 * Knit v0.14 · **真机验收探针**
 *
 * 为什么需要它：宿主半边**不热加载**（AGENTS.md §4.2）—— 改完 `src/host/*`
 * 必须重启 DSH，否则你会对着一份「看起来正常」的旧响应做验收。
 * 这个脚本把「跑的是不是新代码」变成一条可判定的检查，而不是靠感觉。
 *
 * 它还替掉一个真实踩过的坑：`/knit/api/*` 只认**当前还开着**的会话。
 * `sessionId` 填错/填一个已归档的会话时，宿主会兜底成 DSH 服务进程的 cwd，
 * 返回一份**看起来正常但工作区不对**的结果（AGENTS.md §1 那条警告）。
 * 所以这里对「根路径是不是你期望的工作区」也做一次断言。
 *
 * 零依赖，只用 node 内置 fetch（Node ≥ 22）。
 *
 * 用法（两种传法等价，位置参数照 `verify-v0.11.mjs` 的先例）：
 *   node tools/verify-v0.14.mjs --list                  # 只列 08_Knit 最近的会话，帮你挑 id
 *   node tools/verify-v0.14.mjs <活着的会话 id>
 *   node tools/verify-v0.14.mjs --session <id> [--root <期望的工作区>]
 *
 * 退出码：0 = 全过；1 = 有 FAIL。
 */
import { readFile, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PORT = process.env.KNIT_PORT || '3080'
const BASE = `http://127.0.0.1:${PORT}/knit`
const HOST_LOG = join(homedir(), 'Library/Application Support/dsh-tauri/logs/desktop.log')
const SESSION_DIR = join(homedir(), '.dsh/sessions')

const FORBIDDEN = ['"raw"', 'matchedTerms', '"strength"', '"haystack"', '"head"', '"rank"']

const argv = process.argv.slice(2)
const argOf = (flag) => {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : undefined
}

let failed = 0
const pass = (title, detail = '') => console.log(`  ✅ ${title}${detail ? `  ${detail}` : ''}`)
const fail = (title, detail = '') => { failed += 1; console.log(`  ❌ ${title}${detail ? `\n     ${detail}` : ''}`) }
const section = (title) => console.log(`\n${title}`)

async function recentSessions() {
  const dirs = await readdir(SESSION_DIR)
  const target = dirs.find((d) => d.includes('08_Knit'))
  if (!target) return []
  const base = join(SESSION_DIR, target)
  const out = []
  for (const name of await readdir(base)) {
    try {
      const files = await readdir(join(base, name))
      let mtime = 0
      for (const f of files) {
        const st = await import('node:fs/promises').then((m) => m.stat(join(base, name, f)))
        if (st.mtimeMs > mtime) mtime = st.mtimeMs
      }
      out.push({ id: name, mtime })
    } catch { /* 不是目录 */ }
  }
  return out.sort((a, b) => b.mtime - a.mtime)
}

async function get(path) {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: 'application/json' }, cache: 'no-store' })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* 非 JSON（/raw 回字节） */ }
  return { status: res.status, text, json, headers: res.headers }
}

async function lastRouteLine() {
  try {
    const log = await readFile(HOST_LOG, 'utf8')
    const lines = log.split('\n').filter((l) => l.includes('[dsh-knit] route ready'))
    return lines.at(-1) || ''
  } catch { return '' }
}

if (argv.includes('--list')) {
  const rows = await recentSessions()
  console.log('08_Knit 工作区最近的会话（挑一个「现在还在 GUI 里开着」的）：\n')
  for (const row of rows.slice(0, 8)) {
    console.log(`  ${new Date(row.mtime).toLocaleString('zh-CN')}  ${row.id}`)
  }
  console.log('\n用它跑：node tools/verify-v0.14.mjs --session <id>')
  process.exit(0)
}

const positional = argv.find((a) => !a.startsWith('--') && a !== argOf('--session') && a !== argOf('--root'))
const sessionId = argOf('--session') || positional
const wantRoot = argOf('--root') || '/Users/zhongwentuo/DeepSeek Harness Native/08_Knit'

console.log(`Knit v0.14 真机验收探针  →  ${BASE}`)
if (!sessionId) {
  console.log('\n⚠️ 没给 --session。')
  console.log('   `/knit/api/*` 只认「当前还开着」的会话；不填会让宿主兜底到 DSH 进程的 cwd，')
  console.log('   拿到一份看起来正常但工作区不对的结果。先跑：')
  console.log('     node tools/verify-v0.14.mjs --list')
  process.exit(1)
}
console.log(`sessionId = ${sessionId}`)

section('1 · 插件在不在跑')
{
  const r = await get('/api/raw?rel=__knit_probe__.png')
  if (r.json && r.json.code === 'knit/not-found') {
    pass('路由在跑', '（空 body 的 404 = 没挂上；带 knit/not-found 才是活着）')
  } else {
    fail('路由在跑', `期望 {"ok":false,"code":"knit/not-found"}，实际 status=${r.status} body=${r.text.slice(0, 120)}`)
  }
}

section('2 · 跑的是不是 v0.14 的代码')
{
  const r = await get('/api/context?sessionId=' + encodeURIComponent(sessionId))
  if (r.status === 200 && r.json && r.json.ok === true) {
    pass('/knit/api/context 存在', '（v0.13 没有这条路由）')
  } else {
    fail('/knit/api/context 存在',
      `status=${r.status} body=${r.text.slice(0, 160)}\n     ⇒ 宿主还是旧代码，必须**重启 DSH**（宿主半边不热加载）`)
  }
  const line = await lastRouteLine()
  if (line.includes('/api/context')) pass('宿主日志里的 route ready 含 /api/context')
  else fail('宿主日志里的 route ready 含 /api/context', `最后一条是：\n     ${line.slice(0, 200) || '（没找到）'}`)
}

section('3 · 会话工作区解析对了没有')
{
  const r = await get('/api/recent?sessionId=' + encodeURIComponent(sessionId) + '&sort=relevance&kind=doc')
  if (!r.json || r.json.ok !== true) {
    fail('拿到 recent 载荷', `${r.status} ${r.text.slice(0, 160)}`)
  } else {
    if (r.json.root === wantRoot) pass('root 是期望的工作区', r.json.root)
    else {
      fail('root 是期望的工作区',
        `实际 ${r.json.root}\n     ⇒ sessionId 不对/会话已归档，宿主兜底成了 DSH 进程的 cwd。`
        + `\n     先跑 --list 挑一个现在开着的会话。`)
    }
    if (r.json.total > 0) pass('扫到了 Markdown', `${r.json.total} 篇`)
    else fail('扫到了 Markdown', 'total = 0 —— 工作区不对，后面的断言都没意义')
  }
}

section('4 · Context Pack 结构（真实工作区）')
{
  const r = await get('/api/context?sessionId=' + encodeURIComponent(sessionId) + '&sort=relevance&kind=doc')
  const pack = r.json && r.json.context
  if (!pack) {
    fail('载荷里有 context', r.text.slice(0, 200))
  } else {
    const shapeOk = Array.isArray(pack.primary) && Array.isArray(pack.supporting)
      && Array.isArray(pack.related) && pack.totals && pack.summary
    if (shapeOk) pass('三层 + totals + summary 齐全')
    else fail('三层 + totals + summary 齐全', JSON.stringify(Object.keys(pack)))

    if (typeof pack.task === 'string') {
      pass('task 是字符串（规格要求：引用最近一条 user 消息原文）',
        pack.task ? `${pack.task.length} 字符：${pack.task.slice(0, 40)}…` : '空串（本次会话没有可引用的 user 消息）')
    } else fail('task 是字符串', describe(pack.task))

    const caps = pack.primary.length <= 1 && pack.supporting.length <= 3 && pack.related.length <= 5
    if (caps) pass('上限成立（1 / 3 / 5）', `主要 ${pack.primary.length} / 辅助 ${pack.supporting.length} / 相关 ${pack.related.length}`)
    else fail('上限成立（1 / 3 / 5）', `主要 ${pack.primary.length} / 辅助 ${pack.supporting.length} / 相关 ${pack.related.length}`)

    const rels = [...pack.primary, ...pack.supporting, ...pack.related].map((x) => x.rel)
    if (new Set(rels).size === rels.length) pass('同一条没有跨层重复', `${rels.length} 条`)
    else fail('同一条没有跨层重复', JSON.stringify(rels))

    const grounded = new Set(['direct', 'titleMatch', 'summaryMatch'])
    const badPrimary = pack.primary.filter((x) => !grounded.has(x.reason && x.reason.code))
    if (badPrimary.length === 0) pass('主要上下文的每一条都有落脚点')
    else fail('主要上下文的每一条都有落脚点', badPrimary.map((x) => `${x.rel}[${x.reason.code}]`).join('、'))

    const zeroHitBad = [...pack.primary, ...pack.supporting].filter((x) => {
      const linked = x.reason.code === 'linkTarget' || x.reason.code === 'linkSource'
      return x.reason.terms.length === 0 && !linked
    })
    if (zeroHitBad.length === 0) pass('零命中的条目只能靠引用关系进前两层')
    else fail('零命中的条目只能靠引用关系进前两层', zeroHitBad.map((x) => `${x.rel}[${x.reason.code}]`).join('、'))

    const relatedBad = pack.related.filter((x) => {
      const linked = x.reason.code === 'linkTarget' || x.reason.code === 'linkSource'
      return x.reason.code === 'related' || (x.reason.terms.length === 0 && !linked)
    })
    if (relatedBad.length === 0) pass('Related 里的每一条都有据可查（不是「工作区里还有这一篇」）')
    else fail('Related 里的每一条都有据可查', relatedBad.map((x) => `${x.rel}[${x.reason.code}]`).join('、'))

    const codes = new Set(['direct', 'titleMatch', 'summaryMatch', 'bodyMatch', 'linkTarget', 'linkSource', 'related'])
    const badCode = [...pack.primary, ...pack.supporting, ...pack.related].filter((x) => !codes.has(x.reason.code))
    if (badCode.length === 0) pass('理由码都在封闭集合里')
    else fail('理由码都在封闭集合里', badCode.map((x) => `${x.rel}[${x.reason.code}]`).join('、'))

    const expectKeys = ['kind', 'mtimeMs', 'reason', 'rel', 'source', 'summary', 'title']
    const badKeys = [...pack.primary, ...pack.supporting, ...pack.related]
      .filter((x) => JSON.stringify(Object.keys(x).sort()) !== JSON.stringify(expectKeys))
    if (badKeys.length === 0) pass('条目字段固定', expectKeys.join('/'))
    else fail('条目字段固定', badKeys.slice(0, 3).map((x) => Object.keys(x).join('/')).join(' | '))

    if (pack.summary.matched === pack.totals.matched && pack.summary.total === pack.totals.total) {
      pass('summary 与 totals 一致')
    } else fail('summary 与 totals 一致', JSON.stringify({ summary: pack.summary, totals: pack.totals }))
  }
}

section('5 · 装配层的内部输入一个都没下发')
{
  const recent = await get('/api/recent?sessionId=' + encodeURIComponent(sessionId) + '&sort=relevance&kind=doc&limit=60')
  const ctx = await get('/api/context?sessionId=' + encodeURIComponent(sessionId) + '&sort=relevance&kind=doc')
  let leaked = []
  for (const [name, r] of [['/api/recent', recent], ['/api/context', ctx]]) {
    const body = r.text
    const hits = FORBIDDEN.filter((f) => body.includes(f))
    if (hits.length) leaked.push(`${name}: ${hits.join(',')}`)
    if (body.includes('ranked')) leaked.push(`${name}: ranked`)
  }
  if (leaked.length === 0) pass('没有 raw / matchedTerms / strength / haystack / head / rank / ranked')
  else fail('没有内部字段泄漏', leaked.join('；'))

  const packs = [ctx.json && ctx.json.context, recent.json && recent.json.context].filter(Boolean)
  const badRel = []
  for (const pack of packs) {
    for (const item of [...(pack.primary || []), ...(pack.supporting || []), ...(pack.related || [])]) {
      if (typeof item.rel !== 'string' || item.rel.startsWith('/') || item.rel.includes(wantRoot)) {
        badRel.push(String(item.rel))
      }
      if ('path' in item) badRel.push(`${item.rel} 带了 path 字段`)
    }
  }
  if (badRel.length === 0) pass('Context Pack 条目的 rel 全是相对路径，且不带 path 字段')
  else fail('Context Pack 条目的 rel 全是相对路径', badRel.slice(0, 3).join('、'))

  if (recent.json && 'context' in recent.json) pass('/api/recent 顺带给了 context 字段')
  else fail('/api/recent 顺带给了 context 字段', `keys=${recent.json ? Object.keys(recent.json).join(',') : '?'}`)

  const d = recent.json && recent.json.docs && recent.json.docs[0]
  const expectDoc = ['kind', 'path', 'rel', 'name', 'title', 'summary', 'size', 'mtimeMs', 'score'].sort()
  const actualDoc = d ? Object.keys(d).sort() : []
  if (JSON.stringify(actualDoc) === JSON.stringify(expectDoc)) {
    pass('recent.docs 的形状与 v0.13 逐字一致', expectDoc.join('/'))
  } else {
    fail('recent.docs 的形状与 v0.13 逐字一致',
      `期望 ${expectDoc.join('/')}\n     实际 ${actualDoc.join('/') || '（没有 docs）'}`)
  }
}

section('6 · 不该分层的档位确实没分层')
{
  const describe = (v) => (v === undefined ? '（字段不存在 —— 旧代码）' : JSON.stringify(v))
  for (const [label, query] of [
    ['时间序', 'sort=time&kind=doc'],
    ['媒体档', 'sort=relevance&kind=media'],
    ['全部档', 'sort=relevance&kind=all'],
  ]) {
    const r = await get(`/api/recent?sessionId=${encodeURIComponent(sessionId)}&${query}`)
    const value = r.json && r.json.context
    if (value === null) pass(`${label}：context = null（面板退回平铺列表）`)
    else fail(`${label}：context = null`, describe(value).slice(0, 120))
  }
}

section('7 · 一次「5 秒轮询」的完整成本')
{
  const url = `/api/recent?sessionId=${encodeURIComponent(sessionId)}&sort=relevance&kind=doc&limit=60`
  await get(url)                                   // 预热
  const runs = []
  for (let i = 0; i < 6; i += 1) {
    const t0 = performance.now()
    await get(url)
    runs.push(performance.now() - t0)
  }
  runs.sort((a, b) => a - b)
  const median = runs[Math.floor(runs.length / 2)]
  const worst = runs.at(-1)
  const label = `中位 ${median.toFixed(0)}ms / 最差 ${worst.toFixed(0)}ms（含引用图 + 装配）`
  if (median < 400) pass('轮询成本可接受', label)
  else fail('轮询成本可接受', label)
}

section('8 · knit_docs 的返回值能通过它自己的 OUTPUT_SCHEMA')
{
  const { knitDocsDefinition } = await import('../src/host/tool.js')
  const { scan, readDocument, buildContextFor } = await import('../src/host/index.js')
  const { validateAgainst } = await import('./json-schema-subset.mjs')

  const definition = knitDocsDefinition(scan, readDocument, buildContextFor)
  const session = {
    header: { cwd: wantRoot, id: 'verify-v0.14-probe' },
    snapshotEvents: () => [],
  }

  for (const [label, args] of [
    ['relevance（给了 query）', { query: '相关性排序 BM25 长度归一化' }],
    ['time（没对话、也没 query）', {}],
  ]) {
    let value
    try {
      value = await definition.execute(args, { agent: { session } })
    } catch (err) {
      fail(`${label}：execute() 不抛异常`, String(err && err.message))
      continue
    }
    const errors = validateAgainst(definition.output.schema, value)
    if (errors.length === 0) pass(`${label}：返回值通过自己的 schema`, `mode=${value.mode}`)
    else fail(`${label}：返回值通过自己的 schema`, errors.slice(0, 6).join('\n     '))
  }
}

section(failed === 0 ? '全部通过 ✅' : `${failed} 项失败 ❌`)
console.log(`
还没验的一项（脚本没法替你做，但很短）：
  浏览器里看面板 —— 硬刷新（Cmd+Shift+R），相关模式下应当看到**双栏**：
     左栏是三层分区的文档列表（主要 / 辅助 / 相关，每条带编号、主要那条前面有个黑点、
     右上一个 Why 短句），右栏是一个安静的说明栏 ——
     「Context Pack  N 个上下文」/ 分隔线 / 「当前任务」+ 一句话 / 分隔线 /
     「直接主题命中 · 存在辅助关系 · 保留相关背景」三行证据类型。
     窗口拖到 1000px 以下应当并回单栏（右栏落到列表下面，不出现横向滚动条）。
`)
process.exit(failed === 0 ? 0 : 1)
