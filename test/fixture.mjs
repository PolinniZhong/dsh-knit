import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)
const PADDED_PNG = Buffer.concat([PNG_1X1, Buffer.alloc(2048 - PNG_1X1.length)])

const FAKE_MP4 = Buffer.alloc(4096, 0x21)

export function makeWorkspace(extra = []) {
  const dir = mkdtempSync(join(tmpdir(), 'knit-fixture-'))
  const base = Date.now() - 120_000
  const files = [
    ['README.md', '# 样本 README\n\nKnit 样本工作区主文档，含关键词：相关性排序、sidebar。\n'],
    ['docs/notes.md', '# 样本笔记\n\n第二篇，用来凑够三篇。\n'],
    ['CHANGELOG.md', '# 样本变更\n\n第三篇。\n'],
    ['package.json', '{\n  "name": "sample"\n}\n'],
    ['docs/screenshot.png', PADDED_PNG],
    ['docs/clip.mp4', FAKE_MP4],
    ...extra,
  ]
  files.forEach(([rel, content], i) => {
    const abs = join(dir, rel)
    mkdirSync(join(abs, '..'), { recursive: true })
    writeFileSync(abs, content)
    const t = (base + i * 1000) / 1000
    utimesSync(abs, t, t)
  })
  trackForCleanup(dir)
  return dir
}

const LIVE_DIRS = new Set()
let cleanupHooked = false

function trackForCleanup(dir) {
  LIVE_DIRS.add(dir)
  if (cleanupHooked) return
  cleanupHooked = true
  process.on('exit', () => {
    for (const d of LIVE_DIRS) rmSync(d, { recursive: true, force: true })
    LIVE_DIRS.clear()
  })
}


export function fakeStorageBackend(medium = { tables: {} }, options = {}) {
  const opened = new Set()
  const writes = []
  const descriptors = []
  const unitOf = (name) => ({
    loadAll: async () => {
      if (options.brokenLoad) throw new Error('malformed-medium')
      return { unit: { name, version: 1 }, global: {}, tables: medium.tables }
    },
    putRecord: async (table, key, value) => {
      writes.push(['put', table, key])
      medium.tables[table] = medium.tables[table] || {}
      medium.tables[table][key] = value
    },
    deleteRecord: async (table, key) => {
      writes.push(['del', table, key])
      if (medium.tables[table]) delete medium.tables[table][key]
    },
    setGlobal: async () => {},
    close: async () => { opened.delete(name) },
  })
  return {
    medium,
    writes,
    descriptors,
    kv: {
      open: async (descriptor) => {
        descriptors.push(descriptor)
        if (options.failOpen) throw new Error('medium-unavailable')
        if (opened.has(descriptor.name)) throw new Error('duplicate-mount')
        opened.add(descriptor.name)
        return unitOf(descriptor.name)
      },
    },
  }
}
