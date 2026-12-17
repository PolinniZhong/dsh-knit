import { execFileSync } from 'node:child_process'
import { readdirSync, statSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const WORKSPACE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const SESSIONS_ROOT = join(homedir(), '.dsh', 'sessions')

function findSessionDir() {
  let entries
  try {
    entries = readdirSync(SESSIONS_ROOT)
  } catch {
    return null
  }
  const tail = WORKSPACE.split('/').filter(Boolean).pop() || ''
  const hit = entries
    .filter((name) => name.includes(tail))
    .map((name) => join(SESSIONS_ROOT, name))
    .filter((dir) => statSync(dir).isDirectory())
  if (hit.length === 0) return null
  return hit.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
}

function listMainSessions(dir, includeSubagents = false) {
  return readdirSync(dir)
    .filter((name) => includeSubagents || name.startsWith('session-'))
    .map((name) => ({ id: name, file: join(dir, name, 'session.v3.jsonl.zstd') }))
    .filter((s) => existsSync(s.file))
    .map((s) => ({ ...s, mtimeMs: statSync(s.file).mtimeMs }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
}

function readEvents(file) {
  const raw = execFileSync('zstd', ['-dc', file], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8')
  const events = []
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      events.push(JSON.parse(line))
    } catch {
    }
  }
  return events
}

function resultText(event) {
  const content = (event.data && event.data.message && event.data.message.content) || []
  const out = []
  for (const block of content) {
    for (const inner of (block && block.content) || []) {
      if (inner && inner.type === 'text' && typeof inner.text === 'string') out.push(inner.text)
    }
  }
  return out.join('\n')
}

function allSessionDirs() {
  try {
    return readdirSync(SESSIONS_ROOT)
      .map((name) => join(SESSIONS_ROOT, name))
      .filter((dir) => statSync(dir).isDirectory())
  } catch {
    return []
  }
}

function findSessionById(wanted) {
  for (const dir of allSessionDirs()) {
    const hit = listMainSessions(dir, true)
      .find((s) => s.id === wanted || s.id === `session-${wanted}`)
    if (hit) return { session: hit, dir }
  }
  return null
}


const wanted = process.argv[2]

let found = null
if (wanted) {
  found = findSessionById(wanted)
  if (!found) {
    console.error(`全库找不到会话 ${wanted}（已搜过 ${SESSIONS_ROOT} 下所有工作区）`)
    process.exit(2)
  }
} else {
  const ownDir = findSessionDir()
  const all = allSessionDirs()
    .flatMap((dir) => listMainSessions(dir).map((s) => ({ ...s, dir })))
    .sort((a, b) => (b.mtimeMs || 0) - (a.mtimeMs || 0))

  if (all.length === 0) {
    console.error(`全库都没有主会话：${SESSIONS_ROOT}`)
    process.exit(2)
  }

  const outside = all.filter((s) => s.dir !== ownDir)
  const latest = outside[0] || all[0]
  found = { session: latest, dir: latest.dir }

  console.log('（没给会话 id —— 自动选了最近的主会话，优先「别的项目」里的那个）')
  console.log('最近的会话：')
  for (const [i, s] of all.slice(0, 4).entries()) {
    const mark = s === latest ? '← 判定这一个' : ''
    const own = s.dir === ownDir ? '（本工作区）' : ''
    console.log(`  ${i + 1}. ${s.id}  ${new Date(s.mtimeMs).toLocaleString('zh-CN')} ${own} ${mark}`)
  }
  console.log('  要换一个：node tools/verify-v0.11.mjs <会话 id>')
  console.log()
}

const picked = found.session
const events = readEvents(picked.file)

const calls = new Map()
const order = []
for (const event of events) {
  const d = event.data || {}
  if (event.type === 'tool/call' && d.callId) {
    calls.set(d.callId, { name: d.name, args: d.arguments, text: null, turn: d.turn, time: event.time })
    order.push(d.callId)
  } else if (event.type === 'tool/result') {
    const id = d.message && d.message.source && d.message.source.callId
    if (id && calls.has(id)) calls.get(id).text = resultText(event)
  }
}

const knitCalls = order.map((id) => calls.get(id)).filter((c) => c && c.name === 'knit_docs')

const asked = []
for (const event of events) {
  if (event.type !== 'user/message') continue
  const d = event.data || {}
  if ((d.source || {}).kind !== 'user') continue
  const c = d.content
  const text = typeof c === 'string'
    ? c
    : Array.isArray(c) ? c.filter((p) => p && p.type === 'text').map((p) => p.text).join('\n') : ''
  if (text.trim()) asked.push(text.trim())
}

const usedTools = new Map()
for (const id of order) {
  const name = calls.get(id) && calls.get(id).name
  if (name) usedTools.set(name, (usedTools.get(name) || 0) + 1)
}
const usedLine = [...usedTools.entries()].sort((a, b) => b[1] - a[1])
  .map(([n, c]) => `${n}×${c}`).join('  ')

let sessionCwd = null
let sessionTools = null
for (const event of events) {
  const d = event.data || {}
  if (event.type === 'request/header' && d.header && Array.isArray(d.header.tools)) {
    sessionTools = d.header.tools.map((t) => t && t.name).filter(Boolean)
  }
  if (event.type === 'user/message' && (d.source || {}).kind === 'plugin') {
    const c = d.content
    const text = typeof c === 'string'
      ? c
      : Array.isArray(c) ? c.filter((p) => p && p.type === 'text').map((p) => p.text).join('\n') : ''
    const m = /session workspace: "([^"]+)"/.exec(text)
    if (m) sessionCwd = m[1]
  }
}

const workspacePath = sessionCwd || found.dir.split('/').pop()
const workspaceName = workspacePath.split('/').pop()

const inKnitRepo = workspaceName === '08_Knit'

const toolRegistered = sessionTools === null ? null : sessionTools.includes('knit_docs')

console.log('═'.repeat(72))
console.log('Knit v0.11 ② 真机验收')
console.log('═'.repeat(72))
console.log(`会话      ${picked.id}`)
console.log(`工作区    ${workspacePath}`)
console.log(`日志      ${picked.file}`)
console.log(`工具调用  ${order.length} 次，其中 knit_docs ${knitCalls.length} 次`)
if (usedLine) console.log(`实际用到  ${usedLine}`)
console.log(`工具清单  ${sessionTools === null
  ? '(日志里没有 request/header，取不到)'
  : `${sessionTools.length} 个，knit_docs ${toolRegistered ? '在 ✓' : '不在 ✗'}`}`)

function hostFreshness() {
  const log = join(homedir(), 'Library', 'Application Support',
    'io.github.hairyf.deepseek-harness-desktop', 'logs', 'dsh-web.log')
  let bootMs
  try {
    bootMs = statSync(log).mtimeMs
  } catch {
    return null
  }
  let newest = 0
  let newestName = ''
  try {
    for (const name of readdirSync(join(PACKAGE_ROOT, 'src', 'host'))) {
      if (!name.endsWith('.js')) continue
      const m = statSync(join(PACKAGE_ROOT, 'src', 'host', name)).mtimeMs
      if (m > newest) {
        newest = m
        newestName = name
      }
    }
  } catch {
    return null
  }
  if (newest === 0) return null
  return { bootMs, newest, newestName, fresh: bootMs > newest }
}

const fresh = hostFreshness()
if (fresh) {
  const at = (ms) => new Date(ms).toLocaleString('zh-CN')
  console.log(`宿主新鲜度 ${fresh.fresh
    ? '✅ 宿主启动晚于宿主半边改动 —— 跑的是当前代码'
    : '⚠️ 宿主启动**早于**宿主半边改动 —— 需要重启 DSH（§4.2）'}`)
  console.log(`           启动 ${at(fresh.bootMs)}　最新改动 ${at(fresh.newest)}（src/host/${fresh.newestName}）`)
}
if (asked.length) {
  console.log()
  asked.forEach((q, i) => {
    const first = q.split('\n').map((s) => s.trim()).filter(Boolean)[0] || ''
    console.log(`你问的第 ${i + 1} 句  ${first.length > 96 ? first.slice(0, 96) + '…' : first}`)
  })
}
console.log()

if (knitCalls.length === 0) {
  console.log('❌ **这个会话里 agent 一次都没调 `knit_docs`** —— 验不了 ②。')
  console.log()
  console.log('但「没调」有三种原因，先分清是哪一种：')
  console.log()

  if (toolRegistered === false) {
    console.log('【原因 C · 工具根本没挂上 —— 先修安装，别谈 ②】')
    console.log()
    console.log('  这次请求的工具清单里**没有 `knit_docs`**，所以 agent 不可能调到它。')
    console.log('  多半是宿主半边没生效（DSH 没重启）或 profile 里插件被禁用。')
    console.log()
    console.log('  先查：')
    console.log('    curl -s "http://127.0.0.1:3080/knit/api/raw?rel=nope.png"')
    console.log('      → {"ok":false,"code":"knit/not-found"} = 新代码在跑')
    console.log('      → 空 body 的 404                        = 旧代码还在跑，**重启 DSH**')
    console.log('    dsh plugin --profile web list | grep knit')
    console.log()
    console.log('  → 这不是 ② 的结论。**修完安装再重跑。**')
  } else if (inKnitRepo) {
    console.log('【原因 A · 这个工作区里 ② 结构上就验不了】')
    console.log()
    console.log('  你在 **Knit 自己的仓库**里验的。项目根的 `AGENTS.md` 会进 agent 的')
    console.log('  系统提示词，而它的 §2「必读顺序」和 §8「目录结构」把**几乎每篇文档')
    console.log('  都点名了**。agent 一看就知道去哪，不需要任何文档发现工具 ——')
    console.log('  Knit 想解决的问题，在这个仓库里已经被 AGENTS.md 解决了。')
    console.log()
    console.log('  实测印证：一次这样的会话里，agent 的第一个动作就是')
    console.log('    glob {"pattern": "01_ Knit PRD/Knit_SDD-v0.8*"}')
    console.log('  它**已经知道确切文件名**，后面全是 read。')
    console.log()
    console.log('  → 这不是 ❌ 无效，是「测不了」。**换工作区重来。**')
  } else {
    console.log('【原因 B · 问题形状不对 —— agent 把它当「查事实」而不是「挑文档」】')
    console.log()
    console.log(`  这个工作区（${workspaceName}）不是 Knit 仓库，`)
    console.log('  所以「AGENTS.md 点名」解释不了上面那份工具清单。')
    console.log()
    console.log('  真正的机制是：**`knit_docs` 的触发条件是「给我一个候选清单」，')
    console.log('  不是「帮我查一个事实」。** 问「当初为什么决定 X」，agent 的反射是')
    console.log('  grep 一个关键词、拿到精确答案；它不会想到去要一个**排序过的文档列表**。')
    console.log()
    console.log('  所以上面 `实际用到` 那行如果全是 grep / bash / read，')
    console.log('  那是**工具可发现性**的问题（v0.7–v0.9 的老问题），')
    console.log('  **不是 ② 的判定** —— ② 只在 `knit_docs` 被调用的前提下才有意义。')
    console.log()
    console.log('  → 换个**「要清单 + 要大意」**的问法，别问事实：')
    console.log('     「这个项目里讲 <主题> 的是哪几篇？各自侧重什么？」')
  }

  console.log()
  console.log('─'.repeat(72))
  console.log('重来的操作：')
  console.log('  1. **重启 DSH**（宿主半边改了必须重启，见 AGENTS.md §4.2）')
  console.log('  2. 换一个「文档多、AGENTS.md 没点名」的真实项目开新会话')
  console.log('  3. 问一个**要清单 + 要大意**的问题（不是「X 在哪」「为什么决定 Y」）')
  console.log('  4. 再跑：node tools/verify-v0.11.mjs')
  console.log()
  console.log('（验证脚本本身没问题 —— 它如实报告了「没调工具」这个事实。）')
  process.exit(1)
}

const at = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '(无时间)')
let verdict = null

knitCalls.forEach((call, i) => {
  const callId = [...calls.entries()].find(([, v]) => v === call)[0]
  const idx = order.indexOf(callId)
  const next = order.slice(idx + 1).map((id) => calls.get(id)).find(Boolean)
  const hasMatch = /(^|\n)\s*match: /m.test(call.text || '')
  const matchCount = ((call.text || '').match(/(^|\n)\s*match: /g) || []).length
  const isLast = i === knitCalls.length - 1

  console.log(`── knit_docs #${i + 1}${isLast ? '（最近一次 · 判定依据）' : ''} ──────────────`)
  console.log(`  时间          ${at(call.time)}`)
  console.log(`  参数          ${call.args}`)
  if (!call.text) {
    console.log('  结果          未捕获到（会话还在跑？）')
    console.log()
    return
  }
  console.log(`  结果体量      ${call.text.length} 字符`)
  console.log(`  match: 行     ${hasMatch ? `✅ ${matchCount} 条` : '❌ 一条都没有'}`)
  if (hasMatch) {
    const sample = (call.text.match(/(^|\n)\s*(match: .*)/) || [])[2] || ''
    console.log(`  样例          ${sample.trim().slice(0, 90)}…`)
  }
  const after = order.slice(idx + 1).map((id) => calls.get(id)).filter(Boolean)
  const argText = (c) => String(c.args == null ? '' : c.args)
  const reads = after.filter((c) => c.name === 'read')
  const ranged = reads.filter((c) => /"(offset|limit)"\s*:/.test(argText(c)))
  const bashReads = after.filter((c) => c.name === 'bash' &&
    /(^|[;&|(\s])(sed\s+-n|cat\s|head\s|tail\s|awk\s)/.test(argText(c)))
  const contentReads = reads.length + bashReads.length

  let argLimit = null
  try {
    const a = typeof call.args === 'string' ? JSON.parse(call.args) : call.args
    if (a && Number.isFinite(Number(a.limit))) argLimit = Number(a.limit)
  } catch { /* 参数不是 JSON 就不管 */ }
  const askedForList = argLimit !== null && argLimit >= 10

  console.log(`  下一个工具    ${next ? next.name : '(没有，直接回答了)'}`)
  if (after.length > 0) {
    console.log(`  后续动作      ${after.length} 次 —— read ${reads.length}` +
      `${reads.length ? `（带 offset/limit 的 ${ranged.length}）` : ''}，` +
      `bash ${after.filter((c) => c.name === 'bash').length}` +
      `${bashReads.length ? `（其中像「读正文」的 ${bashReads.length}）` : ''}`)
  }

  if (!isLast) {
    console.log('  → （历史调用，不参与判定）')
    console.log()
    return
  }

  if (!hasMatch) {
    console.log('  → ⚠️  这次结果里没有段落。两种可能：**跑的是旧代码**（没重启），')
    console.log('      或者这次调用发生在实现之前。重启后再问一次即可区分。')
    verdict = 'stale'
  } else if (after.length === 0) {
    console.log('  → ✅ **有效**：拿到段落之后直接回答，没有再看别的')
    verdict = 'good'
  } else if (contentReads === 0) {
    console.log('  → ✅ **有效**：后续只有列目录 / grep 这类**没读正文**的动作，')
    console.log('      `match:` 段落拦住了「读整篇」这一下')
    verdict = 'good'
  } else if (askedForList) {
    console.log(`  → ⚠️ **这一轮判不了 ②**（测例混杂）：agent 要的是 \`limit: ${argLimit}\`，`)
    console.log('     那是**一份清单**而不是候选。拿到 20 条路径之后去读其中几篇，')
    console.log('     是问法的必然结果 —— 段落有没有省下 read，这一轮问不出来。')
    console.log(`     要判 ② 得把 limit 收到默认的 5，并且问一件**答案只在一篇里**的事。`)
    verdict = 'confounded'
  } else if (contentReads <= 1 && ranged.length === reads.length) {
    console.log('  → ✅ **部分有效**：只带 offset/limit 读了一小段，没有照读整篇')
    verdict = 'partial'
  } else {
    console.log(`  → ❌ **无效**：拿到段落之后仍读了 ${contentReads} 处正文` +
      `（read ${reads.length} / bash 读片段 ${bashReads.length}）`)
    console.log('     按 v0.9 的纪律：**如实记录、停手、不试第三轮**。')
    verdict = 'bad'
  }
  console.log()
})

console.log('═'.repeat(72))
console.log('结论')
console.log('═'.repeat(72))
const words = {
  good: '✅ **有效** —— 段落拦住了「读整篇」这一下。按 SDD §一，这是 18 倍回报。',
  partial: '✅ **部分有效** —— 只带 offset/limit 读了一小段，没有照读整篇。',
  bad: '❌ **无效，负收益** —— agent 照读整篇。按 v0.9 的纪律：**如实记录、停手、不试第三轮**。',
  confounded: '⚠️ **这一轮判不了 ②**（测例混杂）—— `match:` 段落是有的（机制没问题），\n'
    + '    但 agent 要的是 `limit: N` 的**清单**，拿到之后去读其中几篇是问法的必然结果。\n'
    + '    **这不是「无效」，也不能算「有效」** —— 换一个问法重来（见下）。',
  stale: '⚠️ **没验成** —— 最近一次 `knit_docs` 的结果里没有 `match:` 行。\n'
    + '    两种可能：**跑的还是旧代码**（宿主半边不热加载，必须重启），\n'
    + '    或者这次调用发生在实现之前。**重启 DSH，再问一次**即可区分。',
}
console.log(words[verdict] || '⚠️ 情况不明，人工看上面的调用序列。')
console.log()
console.log('提醒：')
console.log('  1. ② 是宿主侧改动 —— **没重启 DSH 就一定验不出东西**')
console.log('  2. 判据的完整五种情形见 Knit_SDD-v0.11-knit_docs命中段落.md §六')
console.log('  3. 「read 但只带 offset/limit 读一小段」算**部分有效**，比照读整篇好')
console.log('  4. **别问「哪几篇 / 各自侧重什么」** —— 那是在要清单，agent 会开 `limit: 20`，')
console.log('     拿到 20 条路径去翻几篇是必然的。要问**一件答案只在一篇里**的事。')
