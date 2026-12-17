import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const SRC = join(ROOT, 'tools', 'client-src')
const OUT = join(ROOT, 'src', 'client', 'client.js')

const parts = readdirSync(SRC).filter((name) => name.endsWith('.js')).sort()
if (parts.length === 0) {
  console.error('✗ tools/client-src/ 里没有分片')
  process.exit(1)
}
const output = parts.map((name) => readFileSync(join(SRC, name), 'utf8')).join('')
const current = readFileSync(OUT, 'utf8')
const check = process.argv.includes('--check')

if (check) {
  if (current !== output) {
    console.error(`✗ src/client/client.js 与分片不同步（${parts.length} 片）。请跑：npm run build:client`)
    process.exit(1)
  }
  console.log(`✓ 客户端生成文件与 ${parts.length} 个分片同步`)
} else {
  writeFileSync(OUT, output)
  console.log(`✓ 已生成 src/client/client.js（${parts.length} 片，${output.split('\n').length} 行）`)
}
