import test from 'node:test'
import assert from 'node:assert/strict'

import { loadClientModule, createHarness, textOf } from './harness.mjs'

const harness = createHarness()
const React = globalThis.__knitReact
const h = React.createElement
const byCls = (nodes, cls) => nodes.filter((n) => String((n.props && n.props.className) || '').split(/\s+/).includes(cls))

test('Local · UI：本会话只列交付文件；单击直接走官方原生预览，不读源码；可切回全局', async () => {
  const calls = []
  const opened = []
  const now = Date.now()
  const localPayload = {
    ok: true, scope: 'local', root: '/p', hostRoot: '/p', sessionId: 's-local', mode: 'deliverables', total: 3, truncated: false,
    docs: [
      { path: '/p/report.html', rel: 'report.html', name: 'report.html', title: 'report.html', kind: 'code', language: 'html', description: '最终报告', size: 120, mtimeMs: now - 2000, presentedAt: now - 2000, turn: 4, score: null },
      { path: '/p/docs/summary.md', rel: 'docs/summary.md', name: 'summary.md', title: 'summary.md', kind: 'md', language: 'markdown', description: '', size: 80, mtimeMs: now - 3000, presentedAt: now - 3000, turn: 3, score: null },
      { path: '/p/方案.docx', rel: '方案.docx', name: '方案.docx', title: '方案.docx', kind: 'md', language: null, previewableByKnit: false, description: 'Word 交付', size: 500, mtimeMs: now - 4000, presentedAt: now - 4000, turn: 2, score: null },
    ],
  }
  const globalPayload = {
    ok: true, root: '/p', hostRoot: '/p', total: 1, mode: 'time', topic: '', docs: [
      { path: '/p/other.md', rel: 'other.md', name: 'other.md', title: 'other.md', kind: 'md', summary: 'global', mtimeMs: now - 5000, score: null },
    ],
  }
  globalThis.fetch = async (url) => {
    const href = String(url)
    calls.push(href)
    if (href.startsWith('/knit/api/local')) return { json: async () => localPayload }
    if (href.startsWith('/knit/api/recent')) return { json: async () => globalPayload }
    if (href.includes('/knit/api/doc')) return { json: async () => ({ ok: true, text: '# should not be requested' }) }
    return { json: async () => ({ ok: true, docs: [] }) }
  }
  const { OfficialTabBody } = loadClientModule().exports.__test
  const props = {
    sessionId: 's-local',
    useTabInfo: () => ({ tab: { id: 't', visible: true, actions: { openResource: (a) => opened.push(a) } } }),
  }
  const render = () => harness.render(h(OfficialTabBody, props))
  harness.reset()
  // notice '', sort relevance, kind local. No extra hook/state slot was introduced.
  harness.seed(['', 'relevance', 'local'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  assert.ok(calls.some((u) => u === '/knit/api/local?sessionId=s-local&limit=200'))
  assert.equal(calls.some((u) => u.startsWith('/knit/api/recent')), false, 'Local 不触发工作区扫描')

  let rows = byCls(nodes, 'knit-doc')
  assert.equal(rows.length, 3, '当前会话的三个交付文档都在，不按 文档/代码/媒体 分栏藏 HTML')
  assert.equal(rows.some((row) => textOf(row).includes('最终报告')), true)
  assert.equal(byCls(nodes, 'knit-seg').length, 0, 'Local 隐藏全局排序控件')
  assert.equal(byCls(nodes, 'knit-types').length, 0, 'Local 隐藏全局类型档控件')
  let scopeBtns = byCls(nodes, 'knit-scope-btn')
  assert.deepEqual(scopeBtns.map((b) => textOf(b)), ['全局', '本会话'])
  assert.equal(scopeBtns[1].props['aria-pressed'], true)
  assert.match(scopeBtns[1].props.title, /s-local/)

  // One click on HTML opens the native rendered preview directly. No source fetch, no inline code preview.
  rows[0].props.onClick()
  await harness.flush()
  nodes = render()
  assert.deepEqual(opened, ['dsh-resource://file/session/s-local/report.html'])
  assert.equal(calls.some((u) => u.includes('/knit/api/doc')), false, 'Local 单击不请求源码正文')
  assert.equal(byCls(nodes, 'knit-preview').length, 0, 'Local 不展开 Knit 源码预览面板')

  rows = byCls(nodes, 'knit-doc')
  rows[1].props.onClick()
  rows[2].props.onClick()
  assert.deepEqual(opened, [
    'dsh-resource://file/session/s-local/report.html',
    'dsh-resource://file/session/s-local/docs/summary.md',
    'dsh-resource://file/session/s-local/%E6%96%B9%E6%A1%88.docx',
  ])
  assert.equal(calls.some((u) => u.includes('/knit/api/doc')), false, 'Markdown / Word 也由官方原生预览直接打开')

  // Switch back to Global: original scan URL and original sort/types come back.
  scopeBtns = byCls(nodes, 'knit-scope-btn')
  scopeBtns[0].props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  assert.ok(calls.some((u) => u.startsWith('/knit/api/recent?sessionId=s-local&')), '切回全局立即拉取原有工作区列表')
  assert.equal(byCls(nodes, 'knit-seg').length, 1)
  assert.equal(byCls(nodes, 'knit-types').length, 1)
  assert.equal(textOf(byCls(nodes, 'knit-doc')[0]).includes('global'), true)
  assert.equal(byCls(nodes, 'knit-scope-btn')[0].props['aria-pressed'], true)
})
