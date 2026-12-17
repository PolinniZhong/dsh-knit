import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

let failures = 0
const ok = (label, pass, detail = '') => {
  if (!pass) failures += 1
  console.log(`  ${pass ? '✔' : '✘'} ${label}${detail ? '  — ' + detail : ''}`)
  return pass
}

const CANDIDATES = [
  process.env.DSH_PACKAGES_DIR,
  join(homedir(), '.dsh/profiles/web/node_modules/@deepseek-ai'),
  '/Applications/Deepseek Harness Desktop.app/Contents/Resources/resources/node_modules/@deepseek-ai',
  '/Users/zhongwentuo/Library/Application Support/io.github.hairyf.deepseek-harness-desktop/dependencies/dsh/node_modules/@deepseek-ai',
].filter(Boolean)

const dsh = CANDIDATES.find((p) => existsSync(join(p, 'dsh-tools/lib/index.js')))
if (!dsh) {
  console.error('找不到 DSH 包目录。用 DSH_PACKAGES_DIR=<...>/node_modules/@deepseek-ai 指定。')
  console.error('找过：\n  ' + CANDIDATES.join('\n  '))
  process.exit(2)
}
const knitRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
console.log(`DSH 包目录: ${dsh}\nKnit: ${knitRoot}\n`)

const { Context } = await import(pathToFileURL(join(dsh, 'cordis/lib/index.js')).href)
const Tools = await import(pathToFileURL(join(dsh, 'dsh-tools/lib/index.js')).href)
const SP = await import(pathToFileURL(join(dsh, 'dsh-system-prompt/lib/index.js')).href)

console.log('① 挂进真实 cordis 容器与真实 ToolRuntime')
const ctx = new Context()
await ctx.plugin(SP.default)
await ctx.plugin(Tools.ToolRuntime)
await new Promise((resolve) => ctx.inject(['tools'], resolve))
const kit = await import(pathToFileURL(join(knitRoot, 'src/host/index.js')).href)
kit.apply(ctx)
await new Promise((r) => setTimeout(r, 300))

const names = ctx.tools.schemas().map((s) => s.name)
ok('knit_docs 注册进真实注册表', names.includes('knit_docs'), names.join(', ') || '(空)')
const schema = ctx.tools.schemas().find((s) => s.name === 'knit_docs')
if (schema) {
  ok('描述说明了「比你自己数准」', schema.description.includes('beats matching filenames'))
  ok('描述点名了行为引导', schema.description.includes('prefer it to doing that yourself'))
  ok('参数只有 query / limit', Object.keys(schema.parameters.properties).join(',') === 'query,limit')
}

const bare = mkdtempSync(join(tmpdir(), 'knit-real-'))
mkdirSync(join(bare, 'docs'), { recursive: true })
writeFileSync(join(bare, 'README.md'), '# 项目说明\n\n这是主文档，讲扩展名白名单与路径越界防护。\n')
writeFileSync(join(bare, 'docs/relevance.md'), '# 相关性排序算法\n\n讲 BM25、IDF 与长度归一化，还有悬停浮层的实现。\n')
writeFileSync(join(bare, 'docs/theme.md'), '# 主题令牌\n\n灰色太深时的对比度处理，以及暗色主题。\n')
writeFileSync(join(bare, 'docs/note.md'), '# 随手记\n\n很短的一条。\n')
process.on('exit', () => rmSync(bare, { recursive: true, force: true }))

async function call(args, agent, callId = 'c') {
  const r = await ctx.tools.execute({
    callId, name: 'knit_docs', arguments: args, agent,
    signal: new AbortController().signal,
  })
  const text = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('')
  return { text, isError: r.isError === true }
}

const agent = { session: { header: { cwd: bare, id: 'sess-check' }, snapshotEvents: () => [] } }

console.log('\n② 通过 ctx.tools.execute 执行（输出经真实 schema 校验）')
const cases = [
  ['扩展名白名单都放行什么', '扩展名白名单'],
  ['悬停浮层是怎么做的', '悬停浮层'],
  ['这个灰色太深了，读文档对比度不够', '对比度'],
]
for (const [query, wantTopic] of cases) {
  const { text, isError } = await call({ query, limit: 3 }, agent, 'q_' + wantTopic)
  const first = text.split('\n')[0]
  ok(`query「${query}」`, !isError && text.includes('of 4 Markdown documents'), first)
  ok(`  ↳ 话题是「${wantTopic}」`, text.includes(`「${wantTopic}`), first.match(/「[^」]*」/)?.[0] || '(无)')
}

{
  const { text } = await call({ query: '扩展名白名单都放行什么', limit: 3 }, agent, 'snippet')
  const matchLine = text.split('\n').find((l) => l.includes('match: '))
  ok('命中段落：结果里出现 `match:` 行（证明 readDocument 真的注入了）', Boolean(matchLine),
    matchLine ? matchLine.trim().slice(0, 100) + '…' : '(没有 match 行)')
}

const noQuery = await call({ limit: 2 }, agent, 'q_time')
ok('不传 query 且对话为空 → 如实退回时间序',
  noQuery.text.startsWith('Not enough conversation') && noQuery.text.includes('of 4 Markdown documents'),
  noQuery.text.split('\n')[0])

console.log('\n③ 错误路径（必须是可读错误，不是未捕获异常）')
for (const [label, a] of [
  ['没有 agent', undefined],
  ['有 agent 但没有 cwd', { session: { header: {}, snapshotEvents: () => [] } }],
]) {
  try {
    const { text, isError } = await call({}, a, 'err')
    ok(label, isError && text.includes('workspace root'), text.trim().slice(0, 60))
  } catch (e) {
    ok(label, false, '直接抛异常了: ' + e.message)
  }
}

console.log('\n④ 面板那行「按「xxx」排序」（与工具同一个 scan()）')
const { scan } = kit
for (const [query, want] of [['扩展名白名单都放行什么', '扩展名白名单'], ['悬停浮层是怎么做的', '悬停浮层']]) {
  const payload = await scan(bare, 3, { sort: 'relevance', query })
  ok(`topic 含「${want}」`, payload.topic.includes(want), `topic=「${payload.topic}」`)
}

console.log('\n' + (failures === 0 ? '全部通过 ✔' : `${failures} 项失败 ✘`))
console.log('\n⚠️ 本脚本验不了的两件事，各自去哪儿看：')
console.log('   1. 运行中的宿主是否已加载新代码')
console.log('      → `node tools/verify-v0.11.mjs` 会自证（`宿主新鲜度` 那行：')
console.log('        比对 dsh-web.log 的启动时刻与 src/host/*.js 的 mtime）')
console.log('   2. agent 拿到结果后还会不会自己 glob 一遍')
console.log('      → 四轮真机已结案：**工具在「要事实答案」时压根不会被调用**，')
console.log('        所以这条用这个工具形态演示不了。见 AGENTS.md §6.10')
process.exit(failures === 0 ? 0 : 1)
