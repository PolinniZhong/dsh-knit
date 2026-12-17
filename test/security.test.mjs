import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, dirname, sep } from 'node:path'

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function readPkgFile(rel) {
  return readFile(resolve(PKG_ROOT, rel), 'utf8')
}

async function exists(rel) {
  try {
    await access(resolve(PKG_ROOT, rel))
    return true
  } catch {
    return false
  }
}


test('安全：零运行时依赖', async () => {
  const pkg = JSON.parse(await readPkgFile('package.json'))
  assert.deepEqual(pkg.dependencies || {}, {}, '运行时依赖必须为空')
})

test('安全：没有安装期脚本（用户装的时候不会执行任何东西）', async () => {
  const pkg = JSON.parse(await readPkgFile('package.json'))
  const scripts = Object.keys(pkg.scripts || {})
  const installing = scripts.filter((name) => /^(pre|post)?install$|^prepare$/.test(name))
  assert.deepEqual(installing, [], '不得有安装期脚本，实际：' + installing.join(', '))
})

test('安全：宿主半边不 import `@deepseek-ai/*`（只允许在注释里提到）', async () => {
  for (const rel of ['src/host/index.js', 'src/host/relevance.js', 'src/host/tool.js']) {
    const source = await readPkgFile(rel)
    const realImports = source
      .split('\n')
      .filter((line) => /^\s*(import|export)\b.*from\s+['"]@deepseek-ai\//.test(line)
        || /^\s*import\s+['"]@deepseek-ai\//.test(line))
    assert.deepEqual(realImports, [], `${rel} 里出现了真实的 @deepseek-ai import`)
  }
})

test('安全：客户端的 fetch 全部指向同源相对路径（零网络出口）', async () => {
  const source = await readPkgFile('src/client/client.js')
  const apis = [...source.matchAll(/const\s+\w*API\s*=\s*'([^']+)'/g)].map((m) => m[1])
  assert.ok(apis.length >= 3, '应当至少有 3 个接口常量，实际：' + apis.join(', '))
  for (const api of apis) {
    assert.match(api, /^\/knit\/api\//, `接口必须是 /knit/api/ 开头的同源路径，实际 ${api}`)
    assert.ok(!/^[a-z]+:|^\/\//i.test(api), `接口不得带协议或协议相对写法，实际 ${api}`)
  }
  const fetches = [...source.matchAll(/fetch\(\s*([^,)]+)/g)].map((m) => m[1].trim())
  assert.ok(fetches.length >= 3, '应当至少有 3 处 fetch')
  for (const target of fetches) {
    assert.ok(
      !/^['"]https?:/.test(target),
      `fetch 不得直接写 http(s) URL，实际 ${target}`,
    )
  }
})

test('安全：`knit_docs` 工具只读 —— 不写任何文件', async () => {
  const source = await readPkgFile('src/host/tool.js')
  const writes = ['writeFile', 'writeFileSync', 'appendFile', 'appendFileSync',
    'createWriteStream', 'mkdir', 'mkdirSync', 'unlink', 'unlinkSync', 'rm', 'rmSync', 'rename']
    .filter((name) => new RegExp(`\\b${name}\\s*\\(`).test(source))
  assert.deepEqual(writes, [], 'tool.js 里出现了写操作：' + writes.join(', '))
})


test('SECURITY.md：存在，且被声明进 npm 包（否则「随版本一起发」不成立）', async () => {
  assert.ok(await exists('SECURITY.md'), 'SECURITY.md 必须存在')
  const pkg = JSON.parse(await readPkgFile('package.json'))
  assert.ok(
    (pkg.files || []).includes('SECURITY.md'),
    'SECURITY.md 必须出现在 package.json 的 files 里，否则不会被发布',
  )
})

test('SECURITY.md：引用的每个包内路径都真实存在（表格不许腐烂）', async () => {
  const md = await readPkgFile('SECURITY.md')
  const refs = [...md.matchAll(/`((?:test|src|tools)\/[\w./-]+|package\.json)`/g)].map((m) => m[1])
  assert.ok(refs.length >= 3, '表格里应当引用若干真实检查文件，实际引用数：' + refs.length)
  const missing = []
  for (const rel of new Set(refs)) {
    if (!(await exists(rel.split(sep).join('/')))) missing.push(rel)
  }
  assert.deepEqual(missing, [], 'SECURITY.md 引用了不存在的路径：' + missing.join(', '))
})

test('SECURITY.md：每条属性都有状态与证据两列（不许只写「我们声称」）', async () => {
  const md = await readPkgFile('SECURITY.md')
  const rows = md
    .split('\n')
    .filter((line) => /^\|\s*[^|\s]/.test(line) && !/^\|\s*-+/.test(line))
    .filter((line) => !/^\|\s*(属性|Property)\s*\|/.test(line))
  assert.ok(rows.length >= 6, '属性行数太少，实际 ' + rows.length)
  for (const row of rows) {
    const cells = row.split('|').map((c) => c.trim()).filter(Boolean)
    assert.ok(cells.length >= 3, `这一行缺少「状态/证据」列：${row.trim()}`)
    assert.match(cells[1], /^(✅|❌|⚠️)/, `状态列必须是 ✅/❌/⚠️，实际「${cells[1]}」`)
    if (cells[1] === '✅') {
      assert.match(
        cells[2],
        /`|测试|test/,
        `✅ 行的证据必须指向一个真实检查（不能是「我们声称」）：${row.trim()}`,
      )
    }
  }
})
