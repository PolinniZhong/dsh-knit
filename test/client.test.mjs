import test from 'node:test'
import assert from 'node:assert/strict'

import { loadClientModule, createHarness, byClass, byExactClass, textOf, makeLocale } from './harness.mjs'

const harness = createHarness()
const React = globalThis.__knitReact
const h = React.createElement


function fakeCtx(available = {}) {
  const log = { tabs: [], bsTabs: [], slots: [], effects: [] }
  const { locale, registered } = makeLocale({ active: available.locale || 'zh' })

  const slots = {
    inject(name, cb) { cb(); return () => {} },
    register(opts, component) { log.slots.push({ opts, component }); return () => {} },
  }

  const services = { slots, locale }
  if (available.sidebarRightTabs) {
    services.sidebarRightTabs = { register(definition) { log.tabs.push(definition); return () => {} } }
  }
  if (available.betterSidebar) {
    services.betterSidebar = { registerTab(descriptor) { log.bsTabs.push(descriptor); return () => {} } }
  }

  const ctx = {
    slots,
    locale,
    effect(fn, label) { log.effects.push(label); return fn() },
    get(name) { return services[name] },
    inject(deps, callback) {
      const face = { ...services }
      for (const dep of deps) {
        if (!services[dep]) return           // 服务缺失 → 子 fiber 保持等待
      }
      face.effect = (fn, label) => { log.effects.push(label); fn() }
      callback(face)
    },
  }

  return { ctx, log, registered }
}

function listPayload(overrides = {}) {
  return {
    ok: true,
    root: '/p',
    total: 2,
    mode: 'time',
    topic: '',
    docs: [
      { path: '/p/技术方案.md', rel: '技术方案.md', name: '技术方案.md', title: '技术方案', summary: '摘要一', mtimeMs: Date.now() - 60000, score: null },
      { path: '/p/sub/需求 文档.md', rel: 'sub/需求 文档.md', name: '需求 文档.md', title: '需求', summary: '摘要二', mtimeMs: Date.now() - 9e7, score: null },
    ],
    ...overrides,
  }
}

function installFetch(responder) {
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(url)
    return { json: async () => responder(url) }
  }
  return { calls }
}


test('注册：有 sidebarRightTabs 时注册类型、body、标题三件套', () => {
  const { ctx, log, services } = fakeCtx({ sidebarRightTabs: true })
  const { exports } = loadClientModule()
  exports.apply(ctx)

  assert.equal(log.tabs.length, 1)
  assert.equal(log.tabs[0].kind, 'knit')
  assert.equal(log.tabs[0].priority, 'extension')
  assert.equal(log.tabs[0].patterns, undefined, 'page 类型不应声明 patterns')
  assert.equal(log.tabs[0].guide.length, 1)
  assert.equal(log.tabs[0].guide[0].order, 30)
})

test('注册：没有 sidebarRightTabs 时静默跳过，不抛错', () => {
  const { ctx, log } = fakeCtx({})
  const { exports } = loadClientModule()
  assert.doesNotThrow(() => exports.apply(ctx))
  assert.equal(log.tabs.length, 0)
})


test('注册：有 betterSidebar 时注册一个 tab descriptor', () => {
  const { ctx, log } = fakeCtx({ betterSidebar: true })
  const { exports } = loadClientModule()
  exports.apply(ctx)

  assert.equal(log.bsTabs.length, 1)
  const d = log.bsTabs[0]
  assert.equal(d.id, 'knit:recent')
  assert.equal(d.single, true, '同类型只开一个')
  assert.equal(d.hidden, true, '不许镜像再挂一条 guide 入口（官方那条已够）')
  assert.equal(typeof d.component, 'function')
  assert.equal(d.title(), 'Knit 最近文档')
})

test('注册：两个宿主都在时互不影响，各注册一份', () => {
  const { ctx, log } = fakeCtx({ sidebarRightTabs: true, betterSidebar: true })
  const { exports } = loadClientModule()
  exports.apply(ctx)

  assert.equal(log.tabs.length, 1, '官方右侧栏注册一份')
  assert.equal(log.bsTabs.length, 1, 'better-sidebar 注册一份')
})

test('注册：better-sidebar 缺失时官方右侧栏照常注册', () => {
  const { ctx, log } = fakeCtx({ sidebarRightTabs: true })
  const { exports } = loadClientModule()
  exports.apply(ctx)

  assert.equal(log.tabs.length, 1)
  assert.equal(log.bsTabs.length, 0)
})


test('渲染：relevance 模式不做任何相关度可视化（排序即答案）', async () => {
  installFetch(() => listPayload({
    mode: 'relevance',
    topic: '相关性、sidebar',
    docs: [
      { path: '/p/a.md', rel: 'a.md', name: 'a.md', title: 'A 文档', summary: 's', mtimeMs: Date.now(), score: 96 },
      { path: '/p/b.md', rel: 'b.md', name: 'b.md', title: 'B 文档', summary: 's', mtimeMs: Date.now(), score: 12 },
    ],
  }))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byClass(nodes, 'knit-rel-num').length, 0, '不该有百分比数字')
  assert.equal(byClass(nodes, 'knit-rel-bar').length, 0, '不该有长条')
  assert.equal(byClass(nodes, 'knit-rel-fill').length, 0, '不该有长条填充')

  const docs = byClass(nodes, 'knit-doc')
  assert.ok(!String(docs[0].props.className).includes('hot'), '不该有相关度高亮边框')
  assert.ok(!String(docs[0].props.className).includes('dim'), '不该有变暗档')

  assert.equal(byClass(nodes, 'knit-time').length, 2, '时间对所有行都一样显示')

  assert.equal(byClass(nodes, 'knit-topic').length, 0, '排序说明行已整体删除')
})

test('渲染：相关度分数只影响顺序，不影响任何一行的渲染', async () => {
  const make = (scores) => listPayload({
    mode: 'relevance',
    topic: 'x',
    docs: scores.map((score, i) => ({
      path: `/p/${i}.md`, rel: `${i}.md`, name: `${i}.md`, title: `文档 ${i}`,
      summary: 's', mtimeMs: Date.now(), score,
    })),
  })

  async function rowsFor(scores) {
    installFetch(() => make(scores))
    const { exports } = loadClientModule()
    const { KnitBody } = exports.__test
    harness.reset()
    let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
    await harness.flush()
    nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
    return byClass(nodes, 'knit-doc').map((n) => ({ cls: String(n.props.className), text: textOf(n) }))
  }

  const high = await rowsFor([96, 12])
  const zero = await rowsFor([80, 0])

  assert.equal(high.length, zero.length)
  assert.deepEqual(
    high.map((r) => r.cls),
    zero.map((r) => r.cls),
    '分数高低不该改变行的 class',
  )
  assert.ok(
    high.every((r) => !/hot|dim|rel/.test(r.cls)),
    `行上不该挂任何相关度 class：${high.map((r) => r.cls).join(' / ')}`,
  )
  assert.ok(high.every((r) => !/\d+%/.test(r.text)), `行内不该出现百分比：${high.map((r) => r.text).join(' | ')}`)
})

test('渲染：分数为 0 的文档与高分文档渲染完全一致（0 不代表"没用"）', async () => {
  installFetch(() => listPayload({
    mode: 'relevance',
    topic: 'x',
    docs: [
      { path: '/p/a.md', rel: 'a.md', name: 'a.md', title: 'A', summary: 's', mtimeMs: Date.now(), score: 80 },
      { path: '/p/b.md', rel: 'b.md', name: 'b.md', title: 'B', summary: 's', mtimeMs: Date.now(), score: 0 },
    ],
  }))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const docs = byClass(nodes, 'knit-doc')
  assert.equal(docs.length, 2)
  assert.equal(docs[0].props.className, docs[1].props.className, '两行 class 必须一致')
  assert.equal(byClass(nodes, 'knit-time').length, 2, '两行都显示时间')
})

test('渲染：time 模式不显示分数，显示相对时间', async () => {
  installFetch(() => listPayload())

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])          // notice='', sort='time'
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byClass(nodes, 'knit-rel-num').length, 0, '时间模式不应有分数')
  assert.equal(byClass(nodes, 'knit-time').length, 2, '应显示相对时间')
  assert.equal(byClass(nodes, 'knit-topic').length, 0, '排序说明行已整体删除')
})

test('渲染：请求 URL 带上当前排序方式', async () => {
  const { calls } = installFetch(() => listPayload())
  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()

  assert.ok(calls[0].includes('sort=time'), `实际 URL: ${calls[0]}`)
  assert.ok(calls[0].includes('sessionId=s1'))
})

test('渲染：点「最新」会记住偏好并重新拉取', async () => {
  const { calls } = installFetch(() => listPayload())
  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const timeBtn = byClass(nodes, 'knit-seg-btn').find((n) => textOf(n) === '最新')
  assert.ok(timeBtn, '应有一个「最新」按钮')
  timeBtn.props.onClick()

  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  assert.ok(calls.some((u) => u.includes('sort=time')), '切换后应带 sort=time 重新请求')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:sort'), 'time', '偏好应被记住')
})


test('渲染：单击展开预览，再点收起', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: '技术方案.md', title: '技术方案', text: '# 技术方案\n\n正文。', truncated: false }
    : listPayload()))

  const { exports, markdownCalls } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const panelOf = (ns) => ns.find((n) => String(n.props.className) === 'knit-preview')
  assert.equal(panelOf(nodes), undefined, '初始不应有预览')

  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(panelOf(nodes), '单击后应出现预览面板')

  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(markdownCalls.length >= 1, '应用原生 MarkdownText 渲染')
  assert.match(markdownCalls.at(-1).text, /正文/)

  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(panelOf(nodes), undefined, '再点同一条应收起')
})

test('渲染：预览头显示路径面包屑（目录 + 文件名），不再重复正文标题', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: 'sub/需求 文档.md', title: '需求', text: '# 需求\n正文', truncated: false }
    : listPayload()))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-doc')[1].props.onClick()      // 第二条是 sub/需求 文档.md
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byExactClass(nodes, 'knit-preview-head').length, 1)
  assert.equal(byExactClass(nodes, 'knit-preview-dir').map(textOf).join(''), '…/')
  assert.equal(byExactClass(nodes, 'knit-preview-name').map(textOf).join(''), '需求 文档.md')
  assert.equal(textOf(byExactClass(nodes, 'knit-preview-path')[0]), '…/需求 文档.md')
  assert.equal(byClass(nodes, 'knit-preview-title').length, 0)
  const pathBtn = byExactClass(nodes, 'knit-preview-path')[0]
  assert.match(String(pathBtn.props.title), /sub\/需求 文档\.md/, 'tooltip 里带完整相对路径')
  assert.equal(pathBtn.props.type, 'button', '路径是可点的')
  assert.ok(pathBtn.props.onClick, '路径带打开本地的回调')
})

test('渲染：无目录时预览头不渲染空的目录段', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: '技术方案.md', title: '技术方案', text: '正文', truncated: false }
    : listPayload()))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-doc')[0].props.onClick()      // 技术方案.md，没有目录
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byExactClass(nodes, 'knit-preview-dir').length, 0)
  assert.equal(byExactClass(nodes, 'knit-preview-name').map(textOf).join(''), '技术方案.md')
})

test('渲染：预览面板一展开就是纯阅读底色（不再「滚动才变白」）', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: 'a.md', title: 'A', text: '正文', truncated: false }
    : listPayload()))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byToken(nodes, 'knit-preview').length, 1)
  assert.equal(byToken(nodes, 'reading').length, 0,
    '不再有「阅读态」这个 class —— 灰变白那套已删')
  assert.equal(byExactClass(nodes, 'knit-preview')[0].props.className, 'knit-preview',
    '预览面板的 class 恒为 knit-preview')

  assert.equal(byExactClass(nodes, 'knit-preview-body')[0].props.onScroll, undefined,
    '正文不许再有 onScroll —— 它只服务于已删除的灰→白过渡')
})

test('渲染：换一篇后预览面板仍是同一套底色（没有「复位回灰」这一步）', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: 'a.md', title: 'A', text: '正文', truncated: false }
    : listPayload()))

  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  const first = byExactClass(nodes, 'knit-preview')[0].props.className

  byClass(nodes, 'knit-doc')[1].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(nodes, 'knit-preview')[0].props.className, first,
    '换一篇不改变面板底色（底色只在 CSS 里，不随文档走）')
})

test('splitRelPath：拆目录与文件名（无目录 / 多级 / 空值）', () => {
  const { splitRelPath } = loadClientModule().exports.__test
  assert.deepEqual(splitRelPath('技术方案.md'), { dir: '', name: '技术方案.md' })
  assert.deepEqual(splitRelPath('sub/需求 文档.md'), { dir: 'sub/', name: '需求 文档.md' })
  assert.deepEqual(splitRelPath('a/b/c.md'), { dir: 'a/b/', name: 'c.md' })
  assert.deepEqual(splitRelPath(''), { dir: '', name: '' })
  assert.deepEqual(splitRelPath(null), { dir: '', name: '' })
  assert.deepEqual(splitRelPath(undefined), { dir: '', name: '' })
})

test('渲染：拿不到 ui-primitives 时降级为 pre 并**显式说明**', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: '技术方案.md', title: '技术方案', text: '纯文本正文', truncated: false }
    : listPayload()))

  const { exports, markdownCalls } = loadClientModule({ primitives: false })
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(markdownCalls.length, 0, '不应调用 MarkdownText')
  assert.equal(byClass(nodes, 'knit-raw').length, 1, '应退回 <pre>')
  assert.match(byClass(nodes, 'knit-preview-note').map(textOf).join(''), /原生 Markdown 渲染不可用/, '降级必须显式说明')
})

test('渲染：MarkdownText 以 React.memo 形态（对象而非函数）提供时也必须用上', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: '技术方案.md', title: '技术方案', text: '# 标题\n\n正文', truncated: false }
    : listPayload()))

  const { exports, markdownCalls } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(markdownCalls.length, 1, 'memo 形态的 MarkdownText 必须被用上')
  assert.equal(byClass(nodes, 'knit-raw').length, 0, '不该走纯文本降级')
})


async function renderAdapter(adapter, props) {
  harness.reset()
  let nodes = harness.render(h(adapter, props))
  await harness.flush()
  nodes = harness.render(h(adapter, props))
  const cards = byClass(nodes, 'knit-doc')
  return {
    nodes,
    openFirst: async () => {
      cards[0].props.onDoubleClick()
      let next = harness.render(h(adapter, props))
      await harness.flush()
      next = harness.render(h(adapter, props))
      return next
    },
  }
}

test('适配：官方宿主双击走 tab.actions.openResource，地址编码正确', async () => {
  const opened = []
  const { exports } = loadClientModule()
  const { OfficialTabBody } = exports.__test
  installFetch(() => listPayload())

  const props = {
    sessionId: 's-1',
    useTabInfo: () => ({
      tab: { id: 't', visible: true, actions: { openResource: (a) => opened.push(a) } },
    }),
  }
  const { openFirst } = await renderAdapter(OfficialTabBody, props)
  await openFirst()

  assert.equal(opened.length, 1, '应调用一次 openResource')
  assert.equal(opened[0], 'dsh-resource://file/session/s-1/%E6%8A%80%E6%9C%AF%E6%96%B9%E6%A1%88.md')
})

test('适配：官方宿主缺 tab.actions 时给出可见提示，不静默失败', async () => {
  const { exports } = loadClientModule()
  const { OfficialTabBody } = exports.__test
  installFetch(() => listPayload())

  const props = { sessionId: 's-1', useTabInfo: () => ({ tab: { id: 't', visible: true } }) }
  const { openFirst } = await renderAdapter(OfficialTabBody, props)
  const nodes = await openFirst()

  assert.match(byClass(nodes, 'knit-notice').map(textOf).join(''), /openResource/)
})

test('适配：better-sidebar 双击走 ctx.betterSidebar.openTab，传绝对路径', async () => {
  const opened = []
  const fakeBs = { openTab: (seed) => opened.push(seed), isTabEnabled: () => true }
  const { exports } = loadClientModule()
  const { BetterSidebarTabBody } = exports.__test
  installFetch(() => listPayload())

  const props = { ctx: { get: () => fakeBs }, scope: { sessionId: 's-9' } }
  const { openFirst } = await renderAdapter(BetterSidebarTabBody, props)
  await openFirst()

  assert.equal(opened.length, 1, '应调用一次 openTab')
  assert.equal(opened[0].type, 'editor')
  assert.equal(opened[0].path, '/p/技术方案.md', '要传绝对路径，better-sidebar 按它读文件')
  assert.equal(opened[0].title, '技术方案.md')
})

test('适配：better-sidebar 的编辑器 tab 被禁用时说明原因，不硬闯', async () => {
  const opened = []
  const fakeBs = { openTab: (seed) => opened.push(seed), isTabEnabled: () => false }
  const { exports } = loadClientModule()
  const { BetterSidebarTabBody } = exports.__test
  installFetch(() => listPayload())

  const props = { ctx: { get: () => fakeBs }, scope: { sessionId: 's-9' } }
  const { openFirst } = await renderAdapter(BetterSidebarTabBody, props)
  const nodes = await openFirst()

  assert.equal(opened.length, 0, '禁用时不该硬闯')
  assert.match(byClass(nodes, 'knit-notice').map(textOf).join(''), /禁用/)
})

test('适配：better-sidebar 服务不可用时不崩', async () => {
  const { exports } = loadClientModule()
  const { BetterSidebarTabBody } = exports.__test
  installFetch(() => listPayload())

  const props = { ctx: { get: () => undefined }, scope: { sessionId: 's-9' } }
  const { openFirst } = await renderAdapter(BetterSidebarTabBody, props)
  const nodes = await openFirst()
  assert.match(byClass(nodes, 'knit-notice').map(textOf).join(''), /不可用/)
})


test('渲染：没有 sessionId 时给出明确错误而不是空白', async () => {
  installFetch(() => listPayload())
  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  let nodes = harness.render(h(KnitBody, {}))
  await harness.flush()
  nodes = harness.render(h(KnitBody, {}))
  const msg = byClass(nodes, 'knit-msg').map(textOf).join('')
  assert.match(msg, /sessionId/)
})

test('渲染：宿主返回失败时把错误码翻成当前语言的文案', async () => {
  installFetch(() => ({ ok: false, code: 'knit/outside-workspace' }))
  const { exports } = loadClientModule()
  const { KnitBody } = exports.__test
  harness.reset()
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.match(byClass(nodes, 'knit-msg').map(textOf).join(''), /路径越出工作区/)
})


function mediaPayload(overrides = {}) {
  const now = Date.now()
  return {
    ok: true, root: '/p', total: 2, mode: 'time', topic: '', kind: 'media',
    docs: [
      { path: '/p/a.png', rel: 'a.png', name: 'a.png', title: 'a', kind: 'image', summary: '', size: 1024, mtimeMs: now - 60000, score: null },
      { path: '/p/demo.mp4', rel: 'demo.mp4', name: 'demo.mp4', title: 'demo', kind: 'video', summary: '', size: 99999, mtimeMs: now - 9e7, score: null },
    ],
    ...overrides,
  }
}

function mixedPayload(overrides = {}) {
  const now = Date.now()
  return {
    ok: true, root: '/p', total: 3, mode: 'time', topic: '', kind: 'media',
    docs: [
      { path: '/p/方案.md', rel: '方案.md', name: '方案.md', title: '方案', kind: 'md', summary: '文档摘要', size: 500, mtimeMs: now - 30000, score: null },
      { path: '/p/a.png', rel: 'a.png', name: 'a.png', title: 'a', kind: 'image', summary: '', size: 1024, mtimeMs: now - 60000, score: null },
      { path: '/p/demo.mp4', rel: 'demo.mp4', name: 'demo.mp4', title: 'demo', kind: 'video', summary: '', size: 99999, mtimeMs: now - 9e7, score: null },
    ],
    ...overrides,
  }
}

function kindResponder(map) {
  return (url) => {
    if (url.includes('/api/doc')) {
      return { ok: true, rel: 'x.md', title: 'x', text: '正文', truncated: false }
    }
    const m = url.match(/[?&]kind=([a-z]+)/)
    return (map && map[m ? m[1] : 'doc']) || listPayload()
  }
}

function byToken(nodes, token) {
  return nodes.filter((n) => String(n.props.className || '').split(/\s+/).includes(token))
}

test('媒体：fmtDuration 格式化 m:ss / h:mm:ss，非法值回落', () => {
  const { fmtDuration } = loadClientModule().exports.__test
  assert.equal(fmtDuration(0), '0:00')
  assert.equal(fmtDuration(5), '0:05')
  assert.equal(fmtDuration(65), '1:05')
  assert.equal(fmtDuration(3725), '1:02:05')
  assert.equal(fmtDuration(NaN), '0:00')
})

test('媒体：mediaUrl 拼同源 raw 地址并编码相对路径', () => {
  const { mediaUrl } = loadClientModule().exports.__test
  const u = mediaUrl('s1', 'sub/a b.png')
  assert.match(u, /^\/knit\/api\/raw\?/)
  assert.ok(u.includes('sessionId=s1'))
  assert.ok(u.includes('rel=sub%2Fa%20b.png'), `实际: ${u}`)
})

test('媒体：isMedia 只认 image/video', () => {
  const { isMedia } = loadClientModule().exports.__test
  assert.equal(isMedia({ kind: 'image' }), true)
  assert.equal(isMedia({ kind: 'video' }), true)
  assert.equal(isMedia({ kind: 'md' }), false)
  assert.equal(isMedia(null), false)
})

test('媒体：类型偏好默认 doc，合法值保留，老值 all 回落到 doc', () => {
  const { readKindPref } = loadClientModule().exports.__test
  assert.equal(readKindPref(), 'doc')
  globalThis.window.localStorage.setItem('dsh-knit:kind', 'media')
  assert.equal(readKindPref(), 'media')
  globalThis.window.localStorage.setItem('dsh-knit:kind', 'code')
  assert.equal(readKindPref(), 'code')
  globalThis.window.localStorage.setItem('dsh-knit:kind', 'all')
  assert.equal(readKindPref(), 'doc')
  globalThis.window.localStorage.setItem('dsh-knit:kind', 'garbage')
  assert.equal(readKindPref(), 'doc')
})

test('媒体：默认文档视图有**四个**类型按钮（文档/代码/媒体/变更），但不出现媒体网格，计数仍按文档', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const btns = byClass(nodes, 'knit-type-btn')
  assert.equal(btns.length, 4)
  assert.deepEqual(btns.map(textOf), ['文档', '代码', '媒体', '变更'])
  assert.ok(!btns.some((btn) => textOf(btn) === '全部'), '界面上不许再有「全部」这一档')
  assert.equal(btns.find((b) => textOf(b) === '文档').props['aria-selected'], true)
  assert.equal(byClass(nodes, 'knit-media-grid').length, 0)
  assert.equal(byClass(nodes, 'knit-doc').length, 2)
  assert.equal(byClass(nodes, 'knit-multicol').length, 0, '1 列不该有网格容器')
  assert.match(byClass(nodes, 'knit-count').map(textOf).join(''), /^2$/,
    'v0.21.x：计数只剩阿拉伯数字，量词只留在 title 里')
})

test('变更：第四档列出未提交的 Markdown/代码，带状态与 +N −N', async () => {
  const statusPayload = {
    ok: true,
    mode: 'status',
    git: {
      available: true,
      reason: null,
      filesTotal: 3,
      truncated: false,
      statsAvailable: true,
      files: [
        { rel: 'src/a.ts', kind: 'code', kinds: ['modified'], added: 5, removed: 2, mtimeMs: Date.now() },
        { rel: 'docs/b.md', kind: 'md', kinds: ['untracked'], added: 3, removed: 0, untracked: true, mtimeMs: Date.now() - 1000 },
        { rel: 'img/c.png', kind: 'image', kinds: ['modified'], added: null, removed: null, mtimeMs: Date.now() - 2000 },
      ],
    },
  }
  const diffPayload = {
    ok: true, rel: 'src/a.ts', kind: 'code', added: 2, removed: 1, binary: false, truncated: false,
    lines: [
      { type: 'context', oldNo: 1, newNo: 1, text: 'one' },
      { type: 'del', oldNo: 2, newNo: null, text: 'two' },
      { type: 'add', oldNo: null, newNo: 2, text: 'TWO' },
      { type: 'add', oldNo: null, newNo: 3, text: 'three' },
    ],
  }
  installFetch((url) => (url.includes('/api/status') ? statusPayload
    : url.includes('/api/diff') ? diffPayload : listPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const changeTab = byClass(nodes, 'knit-type-btn').find((btn) => textOf(btn) === '变更')
  assert.ok(changeTab, '第四档「变更」在')
  changeTab.props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byClass(nodes, 'knit-type-btn').find((b) => textOf(b) === '变更').props['aria-selected'], true)
  const rows = byClass(nodes, 'knit-doc')
  assert.equal(rows.length, 2, '只列 Markdown / 代码；图片变更不计入可列行')
  assert.deepEqual(byClass(nodes, 'knit-change-badge').map(textOf), ['修改', '新文件'])
  const counts = byClass(nodes, 'knit-change-count').map(textOf)
  assert.ok(counts.some((text) => text.includes('+5') && text.includes('−2')), '修改行带 +5 −2')
  assert.ok(counts.some((text) => text.includes('+3')), '未跟踪文件按行数补 +3')
  assert.equal(textOf(byExactClass(nodes, 'knit-count')[0]), '3', '计数是全部变更文件数（含图片）')
  assert.ok(byClass(nodes, 'knit-seg-btn').every((btn) => btn.props.disabled === true),
    '变更档固定按时间，排序按钮禁用')

  rows[0].props.onClick()
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(nodes, 'knit-diff').length, 1, '变更行打开逐行 diff')
  const diffLines = byClass(nodes, 'knit-diff-line')
    .filter((node) => String(node.props.className || '').split(' ').includes('knit-diff-line'))
  assert.equal(diffLines.length, 4)
  assert.equal(diffLines.filter((node) => String(node.props.className).split(' ').includes('add')).length, 2)
  assert.equal(diffLines.filter((node) => String(node.props.className).split(' ').includes('del')).length, 1)
  assert.ok(byClass(nodes, 'knit-diff-add').some((node) => textOf(node) === '+2'))
})

test('v0.21.x 顶行计数：可见的只有阿拉伯数字，量词只留在 title 里', async () => {
  const mounted = await mountWithPayload(listPayload())

  const count = byExactClass(mounted.nodes, 'knit-count')[0]
  assert.ok(count, '顶行应有一个计数')
  assert.equal(textOf(count), '2', '可见文本只有数字')
  assert.equal(count.props.title, '2 篇', '整句退到 title')
  assert.match(textOf(count), /^[\d\s/]+$/, '可见计数里不许出现中文或字母')

  byClass(mounted.nodes, 'knit-filter')[0].props.onChange({ target: { value: '技术' } })
  const filtered = byExactClass(mounted.render(), 'knit-count')[0]
  assert.equal(textOf(filtered), '1 / 2')
  assert.equal(filtered.props.title, '1 / 2 篇')
  assert.match(textOf(filtered), /^[\d\s/]+$/)
})

test('媒体：媒体视图渲染方形网格，图片出 img、视频出首帧 video 与播放三角', async () => {
  const { calls } = installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.ok(calls[0].includes('kind=media'), `实际 URL: ${calls[0]}`)
  assert.equal(byClass(nodes, 'knit-media-grid').length, 1)
  assert.equal(byClass(nodes, 'knit-media-card').length, 2)
  assert.equal(byClass(nodes, 'knit-media-grid')[0].props.style.maxHeight, undefined,
    '媒体档的网格不设高度上限，滚动交给列表')
  assert.equal(byClass(nodes, 'knit-doc').length, 0, '媒体视图不该有文档行')
  assert.equal(nodes.filter((n) => n.type === 'img').length, 1, '一张图片缩略图')
  const videos = nodes.filter((n) => n.type === 'video')
  assert.equal(videos.length, 1, '一个视频首帧')
  assert.equal(videos[0].props.preload, 'metadata')
  assert.ok(String(videos[0].props.src).includes('#t=0.5'), '用 #t=0.5 取首帧')
  assert.equal(byClass(nodes, 'knit-thumb-play').length, 1, '视频有中央播放三角')
  assert.match(byClass(nodes, 'knit-count').map(textOf).join(''), /^2$/,
    'v0.21.x：媒体档也只剩阿拉伯数字（不再「个媒体」）')
})

test('媒体：**单击图片只移光标**（就地预览 2026-10-22 已撤掉），双击才进全屏查看器', async () => {
  const { calls } = installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-media-card')[0].props.onClick()   // 第一张是图片
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byExactClass(nodes, 'knit-preview').length, 0, '单击图片不该弹就地预览')
  assert.equal(byExactClass(nodes, 'knit-preview-media').length, 0, '更不该出现媒体预览体')
  assert.ok(!calls.some((u) => u.includes('/api/doc')), '图片不应触发正文请求')
  assert.ok(String(byClass(nodes, 'knit-media-card')[0].props.className).includes('cursor'), '单击只移光标')

  byClass(nodes, 'knit-media-card')[0].props.onDoubleClick()
  const after = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(after, 'knit-lightbox').length, 1, '双击应进查看器')
})

test('媒体：**单击视频不弹预览**，双击才就地预览（播放器 controls 且静音自动播放）', async () => {
  const { calls } = installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const videoOf = (n) => byClass(n, 'knit-media-card').find((c) => String(c.props['data-knit-rel']).endsWith('.mp4'))
  videoOf(nodes).props.onClick()                          // 单击：2026-10-22 起不再弹预览
  assert.equal(byExactClass(harness.render(h(KnitBody, { sessionId: 's1' })), 'knit-preview').length, 0,
    '单击视频不该弹就地预览')

  videoOf(harness.render(h(KnitBody, { sessionId: 's1' }))).props.onDoubleClick()   // 双击才弹
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const pm = byClass(nodes, 'knit-preview-media')
  assert.equal(pm.length, 1)
  assert.equal(pm[0].type, 'video')
  assert.equal(pm[0].props.controls, true)
  assert.equal(pm[0].props.autoPlay, true)
  assert.equal(pm[0].props.muted, true, '自动播放必须配静音以满足浏览器策略')
  assert.equal(pm[0].props.playsInline, true)
  assert.ok(!calls.some((u) => u.includes('/api/doc')), '视频不应触发正文请求')
})


test('v0.23.1：「全部」档在**源码里整体删除**（KIND_ALL / allRows / allMedia / 它的 i18n 键 / 分区特例）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  for (const dead of [
    'KIND_ALL', 'allRows', 'allMedia', 'flatRows',
    "'kind.all'", "'count.all'", "'count.all.filtered'",
    'knit-section', 'ALL_DOC_CAP', 'ALL_CODE_CAP', 'MOTION_TIER_ALL',
  ]) {
    assert.ok(!source.includes(dead), `「全部」必须整体删除，源码里不该再有 ${dead}`)
  }
  assert.ok(
    source.includes("[[KIND_DOC, 'kind.doc'], [KIND_CODE, 'kind.code'], [KIND_MEDIA, 'kind.media'], [KIND_CHANGES, 'kind.changes']]"),
    '类型档就是四档',
  )
})

test('媒体：条目不多时卡片正常带文件名与时间，不让文字让位', async () => {
  const pool = mixedPayload().docs
  const docs = pool.slice(0, 1).concat(pool.filter((d) => d.kind !== 'md').slice(0, 4))
  installFetch(kindResponder({ media: mixedPayload({ total: docs.length, docs }) }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const grid = byExactClass(nodes, 'knit-media-grid')[0]
  assert.equal(grid.props.style['--knit-media-label'], undefined, '不缩小就保留文件名/时间')
  assert.equal(byExactClass(nodes, 'knit-media-meta').length, docs.filter((d) => d.kind !== 'md').length,
    '每个媒体都有文字区')
})

test('媒体：mediaLayoutFor —— 列数只跟可用宽度走，格子基准固定、与条目数无关', () => {
  const {
    mediaLayoutFor, MEDIA_TRACK_PX, MEDIA_LABEL_MIN_PX, MEDIA_GAP_PX,
  } = loadClientModule().exports.__test

  assert.equal(MEDIA_TRACK_PX, 104, '格子基准由「响应区间」定，不由条目数定')

  assert.deepEqual(mediaLayoutFor(0), { min: 104, columns: 5, cell: 118, scaled: false })

  for (const width of [120, 240, 320, 375, 500, 632, 900, 1400]) {
    const l = mediaLayoutFor(width)
    const expected = Math.max(1, Math.floor((width + MEDIA_GAP_PX) / (MEDIA_TRACK_PX + MEDIA_GAP_PX)))
    assert.equal(l.columns, expected, `${width}px：列数口径要与 CSS 一致`)
    assert.equal(l.min, MEDIA_TRACK_PX, `${width}px：下发的基准宽始终是常量`)
    assert.equal(l.cell, Math.floor((width - (l.columns - 1) * MEDIA_GAP_PX) / l.columns),
      `${width}px：单格宽按列数现算`)
  }

  for (const width of [320, 420, 632, 900, 1200]) {
    const a = mediaLayoutFor(width)
    assert.deepEqual(mediaLayoutFor(width, 120), a, `${width}px：120 个条目不该改变列数`)
    assert.ok(a.cell >= MEDIA_TRACK_PX, `${width}px：格子不低于基准宽（实际 ${a.cell}px）`)
    assert.ok(a.cell <= 160, `${width}px：格子不越过响应区间上限（实际 ${a.cell}px）`)
  }

  for (let width = 200; width <= 1600; width += 120) {
    const here = mediaLayoutFor(width).columns
    const next = mediaLayoutFor(width + 120).columns
    assert.ok(next >= here, `${width}→${width + 120}px：列数不该变少（${here}→${next}）`)
    assert.ok(next >= here + 1, `${width}→${width + 120}px：出现了平台期（${here}→${next}）`)
    assert.ok(next <= here + 2, `${width}→${width + 120}px：跳得太猛（${here}→${next}）`)
  }

  assert.equal(mediaLayoutFor(320).columns, 2, '320px 面板：2 列，而不是硬塞 5 列 48px')
  assert.ok(mediaLayoutFor(900).columns >= 7, '900px 面板：至少 7 列')
  assert.ok(mediaLayoutFor(1200).columns >= 10, '1200px 面板：至少 10 列——真的是「铺满」')

  for (const width of [200, 240, 320, 632, 900, 920, 1020, 1060, 1140, 1200, 1400]) {
    const l = mediaLayoutFor(width)
    assert.equal(l.scaled, false, `${width}px：格宽 ${l.cell}px，文件名放得下，不该让位`)
  }
  assert.equal(MEDIA_LABEL_MIN_PX, 96, '兜底阈值：只有真实格宽 < 96 才让位')

  assert.equal(mediaLayoutFor(632).maxHeight, undefined, '布局函数不再返回 maxHeight')
  assert.ok(!('maxHeight' in mediaLayoutFor(632)), '连这个键都不该存在')
})

test('文档：列表永远单列 —— 多列那套（docLayoutFor / .knit-multicol）已整体删除', () => {
  const client = loadClientModule().exports.__test

  assert.equal(client.docLayoutFor, undefined, 'docLayoutFor 该删掉，不是留着不用')
  assert.equal(client.DOC_TRACK_PX, undefined, 'DOC_TRACK_PX 该删掉（只为算格子宽而存在）')
  assert.equal(client.DOC_GRID_MAX_COLS, undefined, 'DOC_GRID_MAX_COLS 该删掉')
  assert.equal(client.DOC_SUMMARY_MIN_PX, undefined, 'DOC_SUMMARY_MIN_PX 该删掉')
})

test('文档：序号是最左边一列，行一＝「点 + 标题 + 时间」（时间靠右）', async () => {
  const { nodes } = await mountWithPayload(contextPayload())

  const docs = byClass(nodes, 'knit-doc')
  assert.ok(docs.length > 0, '要有文档行')
  const numbered = docs.filter((d) => classesUnder(d).includes('knit-num'))
  assert.ok(numbered.length > 0, '这个包里得有带序号的行')
  for (const doc of numbered) {
    assert.deepEqual(
      doc.children.slice(0, 2).map((c) => String((c && c.props && c.props.className) || '')),
      ['knit-num', 'knit-body'],
      '一行＝最左边一列序号 + 右边一列其余数据',
    )
  }
  const unnumbered = docs.filter((d) => !classesUnder(d).includes('knit-num'))
  assert.ok(unnumbered.length > 0, '这个 payload 里有不编号的条目')
  for (const doc of unnumbered) {
    assert.deepEqual(
      doc.children.slice(0, 2).map((c) => String((c && c.props && c.props.className) || '')),
      ['knit-gapmark', 'knit-body'],
      '没号的行用同列的占位标记顶住，正文仍然落在第二列',
    )
  }

  const rows = byExactClass(nodes, 'knit-row1')
  assert.ok(rows.length > 0, '要有行一')
  for (const row of rows) {
    const cls = classesUnder(row)
    assert.ok(cls.some((c) => c.includes('knit-title')), '标题就在行一里')
    assert.ok(cls.some((c) => c.includes('knit-time')), '时间也在行一里（靠右）')
    assert.equal(cls.some((c) => c.includes('knit-sum')), false, '摘要不在行一里')
    const kids = (row.children || []).map((c) => String((c && c.props && c.props.className) || ''))
    assert.equal(kids.filter((c) => c === 'knit-title').length, 1, '行一里恰好一个标题')
    assert.equal(kids.filter((c) => c === 'knit-time').length, 1, '行一里恰好一个时间')
    assert.ok(kids.indexOf('knit-title') < kids.indexOf('knit-time'), '标题在时间左边')
  }

  assert.equal(byClass(nodes, 'knit-meta').length, 0, '列表里不该再有路径节点')
  assert.equal(nodes.every((n) => !String(n.className || '').includes('knit-meta')), true,
    'knit-meta 这个类名应该整体消失，不是留在某处隐藏')
  assert.equal(byClass(nodes, 'knit-doc').every((d) => typeof d.props['data-knit-rel'] === 'string'), true,
    '每行仍要带 data-knit-rel')

  for (const doc of docs) {
    assert.equal(classesUnder(doc).filter((c) => c === 'knit-title').length, 1, '恰好一个标题')
  }
})

test('样式：类型切换是下划线式页签，选中态不用品牌色也不用灰底', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  const rule = source.match(/\.knit-type-btn\.active\{([^}]*)\}/)
  assert.ok(rule, '必须还有 .knit-type-btn.active 这条规则')
  assert.ok(!rule[1].includes('--knit-accent'), `选中态不许再出现品牌色：${rule[1]}`)
  assert.match(rule[1], /border-bottom-color:/, '选中态靠下划线表达层级')
  assert.ok(!rule[1].includes('background:var(--knit-active-bg'),
    '下划线式页签不许再退回灰底按钮——两者叠加会同时占用两种「选中」表达')
  assert.ok(!/\.knit-types\{[^}]*border/.test(source), '页签条不再画底边')
})

test('样式：列表行的「正在预览」只有灰底，描边已整体删除', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  const rule = source.match(/\.knit-doc\.active\{([^}]*)\}/)
  assert.ok(rule, '必须还有 .knit-doc.active 这条规则')
  assert.ok(!rule[1].includes('--knit-accent'),
    `列表行选中态不许再出现品牌色：${rule[1]}`)
  assert.ok(!rule[1].includes('border'),
    `选中态不许再有描边（2026-09-30 用户裁决）：${rule[1]}`)
  assert.match(rule[1], /background:var\(--knit-active-bg/,
    '选中态保留灰底——现在它是唯一的分层信号')
})

test('样式：这一轮的「去线 / 去描边」都不许回潮（2026-09-30 用户裁决）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.ok(!css.includes('border:.5px solid transparent'), '那条 .5px 透明边框占位已删')
  assert.ok(!/\.knit-doc:hover\{[^}]*border-color/.test(css), '悬停态没有描边')
  assert.ok(!/\.knit-doc\.active\{[^}]*border-color/.test(css), '选中态没有描边')
  assert.match(css, /\.knit-doc\{[^}]*padding:10\.5px 11\.5px/,
    'padding 要把删掉的边框补回来')
  assert.ok(!/\.knit-links\{[^}]*border/.test(css), '引用条不画线')
  for (const key of ['topic.relevancePlain', 'topic.relevanceTerms', 'topic.needsConversation', 'topic.time']) {
    assert.ok(!source.includes(`'${key}'`), `${key} 已随那一行删除`)
  }
  assert.match(source, /'filter\.placeholder': '过滤文档'/)
  assert.match(source, /'filter\.placeholder': 'Filter docs'/)
})

test('样式：灰底三档从 DSH 官方交互令牌按固定比例推，两个主题各一套，且不引用 DSH 没有的令牌', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.match(css, /--knit-hover-bg:rgba\(38,49,72,\.024\)/, '浅色悬停 = 官方 5.88% × 0.41')
  assert.match(css, /--knit-active-bg:rgba\(38,49,72,\.061\)/, '浅色选中 = 官方 10.20% × 0.60')
  assert.match(css, /--knit-chip-bg:rgba\(38,49,72,\.092\)/, '浅色命中段 = 官方 10.20% × 0.90')
  const dark = css.match(/body\[data-ds-dark-theme\] \.knit-root\{([^}]*)\}/)
  assert.ok(dark, '暗色主题必须也覆盖这三个令牌，否则暗色下不跟着降')
  assert.match(dark[1], /--knit-hover-bg:rgba\(255,255,255,\.028\)/, '暗色悬停 = 官方 7.84% × 浅色比例 0.41 × 0.9')
  assert.match(dark[1], /--knit-active-bg:rgba\(255,255,255,\.076\)/, '暗色选中 = 官方 14.12% × 浅色比例 0.60 × 0.9')
  assert.match(dark[1], /--knit-chip-bg:rgba\(255,255,255,\.114\)/, '暗色命中段 = 官方 14.12% × 浅色比例 0.90 × 0.9')
  const chip = Number(dark[1].match(/--knit-chip-bg:rgba\(255,255,255,\.(\d+)\)/)[1])
  const active = Number(dark[1].match(/--knit-active-bg:rgba\(255,255,255,\.(\d+)\)/)[1])
  assert.ok(chip > active, '命中段的底必须比行选中更深')
  assert.ok(chip < 141, '暗色命中段不得亮过 DSH 官方 active（14.12%）')
  assert.ok(!/--dsw-alias-text-/.test(css), '不许引用 DSH 里不存在的令牌：--dsw-alias-text-* 未定义')

  assert.match(css, /\.knit-doc:hover\{background:var\(--knit-hover-bg/)
  assert.match(css, /\.knit-doc\.active\{[^}]*background:var\(--knit-active-bg/)
  assert.match(css, /\.knit-media-thumbbox\{[^}]*background:var\(--dsw-alias-interactive-bg-hover/)
})

test('样式：文档列表没有网格 —— 多列那套已整体删除，容器类名不与 knit-doc 撞前缀', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

  assert.ok(!css.includes('knit-multicol'), '文档多列的容器规则该删干净')
  assert.ok(!/cols-[234]\b/.test(css), '列数类（cols-2 / cols-3 / cols-4）该删干净')
  assert.ok(!css.includes('auto-fit') || css.includes('.knit-media-grid'),
    'auto-fit 只许留给媒体网格')
  assert.ok(!code.includes('knit-doc-grid'), '容器类名不许是 knit-doc* 前缀（会被 byClass 误命中）')
  assert.ok(!/\.knit-list\.cols-/.test(css),
    '列数类只许加在文档容器上 —— .knit-list 是唯一滚动容器，媒体档与「全部」都在它里面')
  assert.ok(!code.includes('docLayoutFor'), '源码里不该再有 docLayoutFor')
  assert.ok(!/DOC_TRACK_PX|DOC_SUMMARY_MIN_PX|DOC_GRID_(MIN|MAX)_COLS/.test(code),
    '只为多列存在的常量该删干净')

  assert.ok(!/\.knit-sum[^{]*\{[^}]*display:none/.test(css), '摘要不再有「让位」这条路')
  assert.ok(!code.includes('knit-meta'), '路径那一行应该整体消失，不是换个方式藏起来')
  assert.match(code, /className: 'knit-preview-path'/, '预览头必须还有路径面包屑')
  assert.match(code, /className: 'knit-preview-name'/, '面包屑里要有文件名')
  assert.ok(!/\.knit-title\{[^}]*-webkit-line-clamp/.test(css), '标题不再折两行')

  assert.match(css, /\.knit-row1\{display:flex;align-items:center;gap:8px;margin-bottom:5px\}/)
  assert.ok(!/\.knit-title\{[^}]*margin-bottom/.test(css), '间距归行一，不在标题上')
  assert.match(css, /\.knit-title\{flex:1 1 auto;min-width:0;font-weight:600;font-size:14px;line-height:1\.4;/)
  assert.match(css, /\.knit-num,\.knit-gapmark\{grid-column:1;font-size:11px;line-height:19\.6px;/)

  assert.match(css, /\.knit-doc\{[^}]*background:transparent/,
    '行的静止态要露出面板底色（暗色下 bg-layer-1 比底色亮，每行都会像卡片）')
  assert.ok(!/\.knit-doc\{[^}]*background:var\(--dsw-alias-bg-layer-1/.test(css),
    '静止态别再走 bg-layer-1')
  assert.match(css, /\.knit-doc\.active\{[^}]*background:var\(--knit-active-bg/,
    '选中态必须仍然有底色 —— 它是一屏灰里唯一的分层信号')

  assert.match(css, /\.knit-doc\{display:grid;grid-template-columns:22px minmax\(0,1fr\)/)
  assert.match(css, /\.knit-num,\.knit-gapmark\{grid-column:1;/)
  assert.match(css, /\.knit-body\{grid-column:2;min-width:0\}/,
    '第二列的位置与 min-width:0 都要写死 —— 少一个长标题就会把行撑宽')
})

test('样式：媒体网格靠 auto-fill 连续加列，格子基准与 JS 常量同源', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  assert.ok(!source.includes('grid-template-columns:1fr 1fr'), '不能再写死两列')
  assert.ok(!source.includes('minmax(160px,1fr)'), '160px 下限已按用户要求改掉')
  assert.ok(!source.includes('--knit-media-cols'), '列数不该由 JS 下发')
  assert.match(source, /grid-template-columns:repeat\(3,1fr\);/, '旧内核的 3 列兜底要留在前面')
  assert.match(source,
    /grid-template-columns:repeat\(auto-fill,minmax\(var\(--knit-media-track,\d+px\),1fr\)\)/,
    'auto-fill + 基准下限 + 1fr')
  assert.match(source, /--knit-media-track:\$\{MEDIA_TRACK_PX\}px/, '基准宽直接由 JS 常量插入，不许各写一套')
  assert.match(source, /const MEDIA_TRACK_PX = 104/)
  assert.match(source, /const MEDIA_GAP_PX = 10/)
  assert.ok(!source.includes('MEDIA_ROWS'), '不再有「一屏两行」这个常量')
  assert.ok(!/mediaLayout\.maxHeight/.test(source), '渲染处不许再读 maxHeight')
  const gridRule = source.match(/\.knit-media-grid\{[^}]*\}/)
  assert.ok(gridRule, '.knit-media-grid 规则必须在')
  assert.ok(!gridRule[0].includes('overflow-y'), '媒体网格自己不滚（交给 .knit-list）')
  assert.ok(!gridRule[0].includes('max-height'), '媒体网格不设高度上限')
  assert.match(source, /function mediaLayoutFor\(width\) \{/, '签名里不许再有 count')
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  for (const m of code.matchAll(/mediaLayoutFor\(/g)) {
    let depth = 1
    let topLevelComma = false
    for (let i = m.index + m[0].length; i < code.length && depth > 0; i += 1) {
      const ch = code[i]
      if (ch === '(') depth += 1
      else if (ch === ')') depth -= 1
      else if (ch === ',' && depth === 1) topLevelComma = true
    }
    assert.ok(!topLevelComma, '调用处不该再传第二个参数（条目数）')
  }
  assert.match(source, /height:var\(--knit-media-cell/)
})

test('样式：交互强调色走 DSH 品牌令牌，源码里不再有硬编码的紫/蓝强调色', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  assert.ok(!source.includes('rgba(124,108,240'), '紫色强调色必须清掉')
  assert.ok(!source.includes('rgba(79,140,255'), '另一套硬编码蓝也要清掉')
  assert.match(source, /--knit-accent:var\(--dsw-alias-brand-primary-new-colorprimary-new-color/)
  assert.match(source, /\.knit-media-card\.active \.knit-media-thumbbox\{\s*\n\s*border-color:var\(--knit-accent\)/)
})

test('样式：每个 --knit-* 引用都必须有定义或 fallback', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start))
  assert.ok(css.length > 1000, 'CSS 块没取到')

  const defined = new Set([...css.matchAll(/(--knit-[a-z-]+)\s*:/g)].map((m) => m[1]))

  const missing = []
  for (const m of css.matchAll(/var\((--knit-[a-z-]+)\s*(,)?/g)) {
    if (!m[2] && !defined.has(m[1])) missing.push(m[1])
  }

  assert.deepEqual([...new Set(missing)], [],
    '这些变量没定义又没 fallback，会让整条声明失效')
  assert.ok(defined.has('--knit-accent'), '品牌色变量必须定义在 .knit-root 上')
})

test('样式：滚动条交给 DSH 的全局样式，只覆盖令牌、不重写伪元素', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.ok(!css.includes('::-webkit-scrollbar'),
    '不要重写滚动条伪元素，交给 DSH 全局样式')
  assert.match(css, /--dsh-scrollbar-thumb:var\(--dsw-alias-scrollbar-bg-l2\)/)
  assert.match(css, /--dsh-scrollbar-thumb-hover:var\(--dsw-alias-scrollbar-hover-l2\)/)
})

test('样式：预览面板底色恒为纯阅读底色，不靠底色分层；头部对齐官方预览', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.match(css, /\.knit-preview\{[^}]*background:var\(--dsw-alias-bg-base/,
    '预览面板底色走 bg-base（浅色纯白 / 暗色最深的阅读底色）')
  assert.ok(!/\.knit-preview\{[^}]*background:#fff/.test(css),
    '底色不能硬编码 #fff —— 要走 bg-base 让暗色主题跟着走')
  assert.ok(!css.includes('.knit-preview.reading'),
    '「滚动才变白」那套（.knit-preview.reading）已删，不要再加回来')
  assert.ok(!/\.knit-preview\{[^}]*transition:background/.test(css),
    '没有背景过渡了，transition 也该去掉')
  assert.ok(!/\.knit-preview\{[^}]*bg-layer-2/.test(css),
    '别用 bg-layer-2 分层：浅色主题下它和 bg-layer-1 都是 #fff')
  assert.match(css, /\.knit-preview\{[^}]*border-top-left-radius:12px/)
  assert.match(css, /\.knit-preview\{[^}]*box-shadow:0 -8px 24px/)
  assert.match(css, /\.knit-preview-head\{[^}]*height:38px/)
  assert.ok(!/\.knit-preview-head\{[^}]*border-bottom/.test(css), '预览头不再画底边')
  assert.match(css, /\.knit-root\.fullscreen \.knit-preview\{[^}]*border-radius:0/)
  assert.ok(!css.includes('.knit-preview.reading'))
  assert.ok(!css.includes('transition:background-color'))
})

test('全屏：隐藏名单必须覆盖「列表之外还在正常流里」的每一块 —— 漏一块预览就被挤一次', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  const hidden = new Set()
  for (const rule of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!/display\s*:\s*none/.test(rule[2])) continue
    for (const sel of rule[1].matchAll(/\.knit-root\.fullscreen\s+(\.[\w-]+)/g)) hidden.add(sel[1])
  }
  assert.ok(hidden.size > 0, '全屏必须有一条 display:none 的隐藏名单')

  for (const section of ['.knit-head', '.knit-bar', '.knit-types', '.knit-usage', '.knit-list']) {
    assert.ok(hidden.has(section), `全屏必须藏掉 ${section}（它是列表上方的正常流块，不藏就挤压预览）`)
  }

  installFetch(kindResponder({ doc: listPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  const seeded = ['', 'time']
  seeded[15] = true
  harness.seed(seeded)
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byToken(nodes, 'knit-btn').find((b) => textOf(b) === '全屏').props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const root = nodes.find((n) => String(n.props.className || '').startsWith('knit-root'))
  assert.match(String(root.props.className), /fullscreen/, '点过全屏后根节点要带 fullscreen')
  const present = new Set(nodes.map((n) => '.' + String(n.props.className || '').split(/\s+/)[0]))
  for (const section of ['.knit-usage', '.knit-list', '.knit-preview']) {
    assert.ok(present.has(section), `${section} 应当出现在全屏树里（靠 CSS 藏，不是不渲染）`)
  }
  assert.ok(!hidden.has('.knit-preview'), '全屏当然不能把预览自己藏掉')
})

test('媒体：点类型按钮切到「媒体」会带 kind=media 重拉并记住偏好', async () => {
  const { calls } = installFetch(kindResponder({ doc: listPayload(), media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-type-btn').find((b) => textOf(b) === '媒体').props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.ok(calls.some((u) => u.includes('kind=media')), '切换后应带 kind=media 重拉')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:kind'), 'media')
  assert.equal(byClass(nodes, 'knit-media-grid').length, 1)
})

test('媒体：媒体视图一个媒体都没有时给出专属空态', async () => {
  installFetch(kindResponder({ media: mediaPayload({ total: 0, docs: [] }) }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.match(byClass(nodes, 'knit-msg').map(textOf).join(''), /还没有图片或视频/)
})


function linksResponder(linksPayload) {
  return (url) => {
    if (url.includes('/api/links')) return linksPayload
    if (url.includes('/api/doc')) {
      return { ok: true, rel: '技术方案.md', title: '技术方案', text: '# 技术方案\n\n正文。', truncated: false }
    }
    return listPayload()
  }
}

const LINKS_PAYLOAD = {
  ok: true,
  rel: '技术方案.md',
  incoming: [{ rel: 'sub/需求 文档.md', title: '需求' }],
  outgoing: [{ rel: 'CHANGELOG.md', title: '变更' }],
  incomingTotal: 3,
  outgoingTotal: 1,
  limited: false,
}

async function openFirstDoc(nodes) {
  let ns = nodes
  ns = harness.render(h(KnitBodyForLinks(), { sessionId: 's1' }))
  await harness.flush()
  ns = harness.render(h(KnitBodyForLinks(), { sessionId: 's1' }))
  byClass(ns, 'knit-doc')[0].props.onClick()
  ns = harness.render(h(KnitBodyForLinks(), { sessionId: 's1' }))
  await harness.flush()
  return harness.render(h(KnitBodyForLinks(), { sessionId: 's1' }))
}

function KnitBodyForLinks() {
  harness.reset()
  harness.seed(['', 'time'])
  return loadClientModule().exports.__test.KnitBody
}

test('引用条：打开一篇会请求 /api/links，默认折叠只给计数', async () => {
  const { calls } = installFetch(linksResponder(LINKS_PAYLOAD))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const linksCall = calls.find((u) => u.includes('/api/links'))
  assert.ok(linksCall, '应请求引用关系')
  assert.ok(linksCall.includes(encodeURIComponent('技术方案.md')), `rel 应被编码：${linksCall}`)
  assert.equal(byClass(nodes, 'knit-link-row').length, 0, '默认折叠，不该有列表项')
  const summary = byClass(nodes, 'knit-links-summary').map(textOf).join('')
  assert.match(summary, /被引用 3/)
  assert.match(summary, /引用了 1/)
})

test('引用条：展开后列出两侧，超出的给「还有 N 篇」', async () => {
  installFetch(linksResponder(LINKS_PAYLOAD))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-links-head')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.equal(byClass(nodes, 'knit-link-row').length, 2, '被引用 1 条 + 引用 1 条')
  assert.deepEqual(byClass(nodes, 'knit-link-name').map(textOf), ['需求', '变更'])
  assert.deepEqual(byClass(nodes, 'knit-link-path').map(textOf),
    ['sub/需求 文档.md', 'CHANGELOG.md'], '副行给相对路径，方便认人')
  assert.match(byClass(nodes, 'knit-links-note').map(textOf).join(''), /还有 2 篇/)
})

test('引用条：点一项就切到那一篇，且**不重新拉列表**（订阅制，不走轮询）', async () => {
  const { calls } = installFetch(linksResponder(LINKS_PAYLOAD))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-links-head')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-link-row')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.match(
    byClass(nodes, 'knit-preview-name').map(textOf).join(''),
    /需求 文档\.md/,
    '点完立刻切到那一篇，中间不该有 fetch（AGENTS.md §6.4：即时信号别藏在轮询里）',
  )

  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(
    calls.some((u) => u.includes('/api/doc') && u.includes(encodeURIComponent('sub/需求 文档.md'))),
    '随后应真的去取那一篇的正文',
  )
})

test('引用条：「没有被引用」与「读取失败」是两句不同的话（不都显示成空白）', async () => {
  installFetch(linksResponder({
    ok: true, rel: '技术方案.md', incoming: [], outgoing: [],
    incomingTotal: 0, outgoingTotal: 0, limited: false,
  }))
  let { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-links-head')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  const emptyText = byClass(nodes, 'knit-links-empty').map(textOf).join('')
  assert.match(emptyText, /没有被引用/)
  assert.match(emptyText, /没有引用别的文档/)

  installFetch(linksResponder({ ok: false, code: 'knit/not-found' }))
  ;({ KnitBody } = loadClientModule().exports.__test)
  harness.reset()
  harness.seed(['', 'time'])
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-doc')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byClass(nodes, 'knit-links-head').length, 0, '失败态没有可展开的头')
  assert.match(byClass(nodes, 'knit-links').map(textOf).join(''), /引用关系读取失败/)
})

test('引用条：图片/视频不请求 /api/links（图里只有 .md，请求必然 404）', async () => {
  const { calls } = installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  byClass(nodes, 'knit-media-card')[0].props.onClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.ok(!calls.some((u) => u.includes('/api/links')), '媒体不该请求引用关系')
  assert.equal(byClass(nodes, 'knit-links').length, 0, '媒体不显示引用条')
})


function contextPayload(overrides = {}) {
  const at = Date.now()
  const item = (rel, title, reason) => ({
    rel,
    path: `/p/${rel}`,
    name: rel.split('/').pop(),
    title,
    summary: `摘要 ${title}`,
    mtimeMs: at,
    kind: 'md',
    source: 'doc',
    reason,
  })
  return {
    ok: true,
    root: '/p',
    total: 5,
    mode: 'relevance',
    topic: 'BM25、排序',
    keywords: ['bm25', '排序'],
    docs: [
      { path: '/p/docs/algo.md', rel: 'docs/algo.md', name: 'algo.md', title: '排序算法', summary: '摘要', mtimeMs: at, score: 100 },
      { path: '/p/docs/eval.md', rel: 'docs/eval.md', name: 'eval.md', title: '排序评测', summary: '摘要', mtimeMs: at, score: 40 },
      { path: '/p/CHANGELOG.md', rel: 'CHANGELOG.md', name: 'CHANGELOG.md', title: '变更记录', summary: '摘要', mtimeMs: at, score: 12 },
      { path: '/p/README.md', rel: 'README.md', name: 'README.md', title: 'Knit', summary: '摘要', mtimeMs: at, score: 0 },
      { path: '/p/docs/other.md', rel: 'docs/other.md', name: 'other.md', title: '无关文档', summary: '摘要', mtimeMs: at, score: 0 },
    ],
    context: {
      mode: 'relevance',
      topic: 'BM25、排序',
      task: '',
      primary: [item('docs/algo.md', '排序算法', { code: 'titleMatch', terms: ['排序'], fields: 2 })],
      supporting: [
        item('docs/eval.md', '排序评测', { code: 'bodyMatch', terms: ['bm25'], fields: 1 }),
        item('CHANGELOG.md', '变更记录', { code: 'linkSource', terms: [], fields: 0 }),
      ],
      related: [item('README.md', 'Knit', { code: 'related', terms: [], fields: 0 })],
      totals: { primary: 1, supporting: 2, related: 1, matched: 3, total: 5 },
      summary: { primary: 1, supporting: 2, related: 1, shown: 4, matched: 3, total: 5 },
    },
    ...overrides,
  }
}

async function mountWithPayload(payload, kind = 'doc') {
  installFetch((url) => (url.includes('/api/links')
    ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
    : payload))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance', kind])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  return { nodes, render, renderAgain: async () => { nodes = render(); await harness.flush(); return render() } }
}

test('上下文：分层视图渲染三档 + 极短提示（右栏那块标题 / 计数已删）', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  const tiers = byExactClass(nodes, 'knit-tier')
  assert.equal(tiers.length, 4, '三层 + 「其他相关文档」')
  const titles = byExactClass(nodes, 'knit-tiername').map(textOf)
  assert.deepEqual(titles, ['主要上下文', '辅助上下文', '相关上下文', '其他相关文档'])
  assert.ok(
    byExactClass(nodes, 'knit-tierhint').map(textOf).join(' ').includes('先看'),
    '主要上下文要有一句「先看」的提示',
  )
  assert.deepEqual(
    byExactClass(nodes, 'knit-tierhint').map(textOf),
    ['先看', '辅助', '背景'],
    '组后面的解释只能两三个字',
  )
  assert.equal(byClass(nodes, 'knit-pack-title').length, 0)
})

test('上下文：分组顺序就是宿主给的顺序，客户端不重排', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  const rels = byClass(nodes, 'knit-doc').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, [
    'docs/algo.md',
    'docs/eval.md',
    'CHANGELOG.md',
    'README.md',
    'docs/other.md',
  ])
  const sections = byExactClass(nodes, 'knit-tier')
  const last = sections[sections.length - 1]
  assert.match(textOf(last), /其他相关文档/)
  assert.match(textOf(last), /无关文档/)
})

test('上下文：每一条都带「为什么在这里」，且理由来自宿主给的码', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  const why = byClass(nodes, 'knit-why').map(textOf)
  assert.equal(why.length, 4, 'Context Pack 的四个条目各一行；「其他」区那篇没有理由')
  assert.match(why[0], /标题命中 排序/)
  assert.match(why[1], /正文命中 bm25/)
  assert.match(why[2], /引用了主要上下文/)
  assert.match(why[3], /与当前任务相关/)
  const all = why.join(' ')
  assert.ok(!all.includes('当前话题'), '「命中当前话题」那套调试口吻已删')
  for (const banned of ['AI', '智能', '推荐', '置信', '%']) {
    assert.ok(!all.includes(banned), `理由里不该出现「${banned}」：${all}`)
  }
})

test('上下文：没有 reason 的条目不出「为什么在这里」这一行', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  const other = byClass(nodes, 'knit-doc').find((n) => n.props['data-knit-rel'] === 'docs/other.md')
  assert.ok(other, '「其他相关文档」里应当有 docs/other.md')
  assert.ok(byClass(nodes, 'knit-why').length >= 4)
})

test('上下文：宿主没给 context 时退回平铺列表（与 v0.13 逐字一致）', async () => {
  const flat = contextPayload()
  delete flat.context
  const { nodes } = await mountWithPayload(flat)
  assert.equal(byExactClass(nodes, 'knit-tier').length, 0, '不该有空的分区')
  assert.equal(byClass(nodes, 'knit-why').length, 0, '平铺列表不编造理由')
  assert.equal(byClass(nodes, 'knit-doc').length, 5, '五篇照常列出')
})

test('上下文：时间序 / 媒体档即使给了 context 也不分层', async () => {
  const { nodes } = await mountWithPayload(contextPayload({ mode: 'time' }))
  assert.equal(byExactClass(nodes, 'knit-tier').length, 0, '时间序不假装分了层')
})

test('上下文：过滤框在当前上下文里做子集化，不会把非命中项漏掉', async () => {
  const mounted = await mountWithPayload(contextPayload())
  byClass(mounted.nodes, 'knit-filter')[0].props.onChange({ target: { value: '无关' } })
  const after = mounted.render()
  const rels = byClass(after, 'knit-doc').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, ['docs/other.md'], `过滤后应当只剩那一篇，实际 ${JSON.stringify(rels)}`)
})

test('上下文：过滤到前三层里的某一篇时，只留它所在的那一档', async () => {
  const mounted = await mountWithPayload(contextPayload())
  byClass(mounted.nodes, 'knit-filter')[0].props.onChange({ target: { value: '排序评测' } })
  const after = mounted.render()
  const rels = byClass(after, 'knit-doc').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, ['docs/eval.md'])
  const titles = byExactClass(after, 'knit-tiername').map(textOf)
  assert.deepEqual(titles, ['辅助上下文'], '只剩有命中的那一档')
})

test('上下文：键盘按屏幕顺序穿过三档（↓ 跨区不断链）', async () => {
  const mounted = await mountWithPayload(contextPayload())
  const first = byClass(mounted.nodes, 'knit-doc')[0]
  assert.ok(String(first.props.className).includes('cursor'), 'cursor 初始在第一项')
  byClass(mounted.nodes, 'knit-list')[0].props.onKeyDown({ key: 'ArrowDown', preventDefault() {} })
  const after = await mounted.renderAgain()
  const second = byClass(after, 'knit-doc')[1]
  assert.ok(String(second.props.className).includes('cursor'), '↓ 走到第二条（跨层也不断链）')
})


function flattenUnder(node) {
  const acc = []
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) { n.forEach(walk); return }
    const type = n.type
    if (type && typeof type === 'object' && typeof type.type === 'function') { walk(type.type(n.props)); return }
    if (typeof type === 'function') { walk(type(n.props)); return }
    acc.push(n)
    ;(n.children || []).forEach(walk)
  }
  walk(node)
  return acc
}

function classesUnder(node) {
  return flattenUnder(node)
    .map((n) => (n.props && n.props.className ? String(n.props.className) : ''))
    .filter(Boolean)
}

function nodeUnder(node, token) {
  return flattenUnder(node)
    .find((n) => String((n.props && n.props.className) || '').split(/\s+/).includes(token)) || null
}

test('单栏：即使给了 Context Pack，DOM 里也没有任何右栏骨架', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  for (const dead of ['knit-context-layout', 'knit-col-list', 'knit-context-column',
    'knit-pack', 'knit-pack-title', 'knit-grip', 'knit-evrow', 'knit-ev-hint']) {
    assert.equal(byClass(nodes, dead).length, 0, `${dead} 不该再出现（右栏已整体删除）`)
  }
  assert.equal(byExactClass(nodes, 'knit-tier').length, 4)
  assert.equal(byClass(nodes, 'knit-doc').length, 5)
  assert.equal(byExactClass(nodes, 'knit-list').length, 1)
})

test('单栏：过滤后分组随之收窄，只剩有命中的那一档', async () => {
  const mounted = await mountWithPayload(contextPayload())
  byClass(mounted.nodes, 'knit-filter')[0].props.onChange({ target: { value: '排序评测' } })
  const after = mounted.render()
  assert.deepEqual(byClass(after, 'knit-doc').map((n) => n.props['data-knit-rel']), ['docs/eval.md'])
  assert.deepEqual(byExactClass(after, 'knit-tiername').map(textOf), ['辅助上下文'])
})

test('上下文：行首序号跨三档连续，且「其他相关文档」不编号', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  assert.deepEqual(byExactClass(nodes, 'knit-num').map(textOf), ['01', '02', '03', '04'])
  const docs = byClass(nodes, 'knit-doc')
  assert.equal(docs.length, 5)
  assert.equal(docs[4].props['data-knit-rel'], 'docs/other.md', '最后一档是「其他相关文档」')
  assert.equal(byExactClass(nodes, 'knit-num').length, 4, '它不在这个包里，所以不编号')
  assert.deepEqual(byExactClass(nodes, 'knit-gapmark').map(textOf), ['·'])
  assert.equal(classesUnder(docs[4]).includes('knit-num'), false, '占位标记不许被当成序号')
})

test('上下文：占位标记跟「这一屏有没有号」走 —— 混着才有，整屏没号就一个都没有', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  assert.equal(byExactClass(nodes, 'knit-num').length, 4)
  assert.deepEqual(byExactClass(nodes, 'knit-gapmark').map(textOf), ['·'])
  const mounted = await mountWithPayload(contextPayload())
  byClass(mounted.nodes, 'knit-filter')[0].props.onChange({ target: { value: '无关' } })
  const after = mounted.render()
  assert.equal(byExactClass(after, 'knit-num').length, 0, '只剩包外那一档 ⇒ 没有号')
  assert.equal(byExactClass(after, 'knit-gapmark').length, 0, '没有号的一屏里也不放占位标记')
})

test('上下文：Primary 那颗点是位置信号，只有主上下文那一行有', async () => {
  const { nodes } = await mountWithPayload(contextPayload())
  assert.equal(byExactClass(nodes, 'knit-dot').length, 1, 'Primary 只有一篇 ⇒ 点只有一个')
  const dots = classesUnder(byClass(nodes, 'knit-doc')[0])
  assert.ok(dots.includes('knit-dot'), '点落在第一条（主上下文）上')
  assert.ok(
    classesUnder(byClass(nodes, 'knit-doc')[1]).includes('knit-dot') === false,
    '辅助那一档不许出现点',
  )
})

test('上下文：时间序不分层，行首也不编号（平铺列表照旧）', async () => {
  const { nodes } = await mountWithPayload(contextPayload({ mode: 'time' }))
  assert.equal(byExactClass(nodes, 'knit-tier').length, 0, '时间序不分层')
  assert.equal(byExactClass(nodes, 'knit-num').length, 0, '平铺列表不编号')
  assert.equal(byExactClass(nodes, 'knit-gapmark').length, 0,
    '整屏都没号时一个占位标记都不渲染 —— 一屏里要么都有、要么都没有')
  assert.equal(byExactClass(nodes, 'knit-dot').length, 0, '平铺列表没有主上下文点')
  assert.equal(byClass(nodes, 'knit-doc').length, 5, '文档本身照常列全')
})


test('单栏：源码里不再有任何右栏 CSS 规则 / 函数 / 常量', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  for (const rule of ['.knit-context-layout', '.knit-col-list', '.knit-context-column',
    '.knit-pack', '.knit-grip', '.knit-evrow', '.knit-pack-btn', '.knit-undocked']) {
    assert.ok(!new RegExp(`\\${rule}\\s*[{,:]`).test(source), `${rule} 的规则必须删干净`)
  }
  assert.ok(!/--knit-pack-w/.test(source), '右栏宽度变量必须删干净')
  for (const call of ['clampPackW', 'clampFloatPos', 'nearRightEdge', 'setPackWidth']) {
    assert.ok(!new RegExp(`${call}\\s*\\(`).test(source), `${call} 不该再被调用`)
  }
  assert.ok(!/const PACK_W_DEFAULT/.test(source), 'PACK_W_DEFAULT 已删')
  assert.ok(!/const PACK_SNAP_PX/.test(source), 'PACK_SNAP_PX 已删')
  assert.ok(!source.includes('dsh-knit:pack'), '几何不落盘：没有 pack 的 localStorage 键')
})

test('样式：组与组之间只靠 16px 空间（不再画横线），序号与标题行等高', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  assert.match(source, /\.knit-tier \+ \.knit-tier\{margin-top:16px\}/)
  assert.ok(!/\.knit-tier \+ \.knit-tier\{[^}]*border-top/.test(source), '组之间不该再有横线')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')
  assert.ok(!css.includes('.knit-topic'), '排序依据那一行的样式已整体删除')
  assert.ok(!source.includes("'knit-topic'"), '排序依据那一行的节点已整体删除')
  assert.match(source, /\.knit-title\{flex:1 1 auto;min-width:0;font-weight:600;font-size:14px;line-height:1\.4;/)
  assert.match(source, /\.knit-num,\.knit-gapmark\{grid-column:1;font-size:11px;line-height:19\.6px;/)
  assert.match(source, /\.knit-sum\{font-size:12px;line-height:18px;/)
})


function usagePayload() {
  return contextPayload({
    usage: {
      at: 1_700_000_000_000,
      epochId: 4,
      stats: {
        reads: 7,
        distinct: 3,
        outside: 2,
        outsideReads: ['knit/src/host/index.js'],
        firstReadTier: 'primary',
        firstReadRel: 'docs/algo.md',
        firstReadAt: 1,
        primaryRel: 'docs/algo.md',
        primaryFollowThrough: true,
        byTier: {
          primary: { total: 1, read: 1 },
          supporting: { total: 2, read: 1 },
          related: { total: 1, read: 0 },
        },
        supportingCoverage: 0.5,
        churn: { snapshots: 2, deltas: 2, retained: 2, appeared: 1, disappeared: 0, moved: 0, taskChanged: 0 },
      },
      delta: { appeared: ['docs/eval.md'], disappeared: [], moved: [], taskChanged: false },
    },
  })
}

test('使用情况：默认关 —— 请求里没有 usage=1，DOM 里也没有那一行', async () => {
  const { calls } = installFetch(() => usagePayload())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.ok(!calls.some((url) => url.includes('usage=1')), '默认关：一个会话事件都不该被读')
  assert.equal(byExactClass(nodes, 'knit-usage').length, 0, '默认关：不显示那一行')
})

test('v0.18 使用情况：打开后请求带 usage=1，Lens 只报事实（没有分数 / 百分比）', async () => {
  const { calls } = installFetch(() => usagePayload())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const toggle = byExactClass(nodes, 'knit-btn').find((node) => textOf(node) === '使用情况')
  assert.ok(toggle, '头部必须有「使用情况」按钮')
  assert.equal(toggle.props['aria-pressed'], false, '默认关')
  toggle.props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.ok(calls.some((url) => url.includes('usage=1')), '打开后必须带 usage=1')
  const line = byExactClass(nodes, 'knit-usage')[0]
  assert.ok(line, '打开后必须出现 Usage Lens')
  const text = textOf(line)
  assert.match(text, /使用情况/, 'Lens 标题')
  assert.match(text, /Epoch 4/, '当前上下文的编号要如实说出来')
  assert.match(text, /7 次读取/)
  assert.match(text, /2 篇包外/)
  assert.match(text, /上下文变化 2 次/)
  assert.ok(!text.includes('%'), '不许有百分比')
  assert.ok(!/评分|置信|分数/.test(text), '不许有评分 / 置信度这类词')
  assert.deepEqual(byExactClass(nodes, 'knit-cov-num').map(textOf), ['0 / 1', '0 / 2', '0 / 1'])
  const dots = dotsOf(nodes)
  assert.equal(dots.length, 4, '每一篇正文都要有一个状态点')
  assert.ok(dots.every((dot) => !String(dot.props.className).includes('on')), '没有记录就是未读')
})

test('样式：使用情况那一行是弱化文字 —— 没有卡片 / 进度条 / 品牌色', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  assert.match(source, /\.knit-usage\{[^}]*font-size:12px/)
  assert.ok(!/\.knit-usage\{[^}]*background/.test(source), '不画卡片底色')
  assert.ok(!/\.knit-usage\{[^}]*knit-accent/.test(source), '不用品牌色')
  assert.ok(!/\.knit-usage\{[^}]*width:\s*\d/.test(source), '不是进度条')
  assert.ok(!/\.knit-btn\.active\{[^}]*knit-accent/.test(source), '开关的选中态走中性灰')
})


test('可见性：宿主说看不见时一次都不取数，也不挂轮询', async () => {
  const { calls } = installFetch(() => listPayload())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = (visible) => harness.render(h(KnitBody, { sessionId: 's1', visible }))
  const listCalls = () => calls.filter((url) => url.includes('/knit/api/recent'))
  const timers = () => harness.pendingTimers()
  const timersBefore = timers()

  render(false)
  await harness.flush()
  assert.equal(listCalls().length, 0, '看不见就不该敲宿主 —— 折叠期间身体仍然挂着')
  assert.equal(timers() - timersBefore, 0, '看不见就不该挂轮询')

  let nodes = render(true)
  await harness.flush()
  assert.equal(listCalls().length, 1, '重新可见必须立刻取一次')
  assert.equal(timers() - timersBefore, 1, '看得见才挂下一次轮询')
  nodes = render(true)
  await harness.flush()
  assert.equal(byClass(nodes, 'knit-doc').length, 2, '列表照常渲染')

  const before = listCalls().length
  render(false)
  await harness.flush()
  assert.equal(listCalls().length, before, '再次折叠就该停手')
})

test('可见性：官方座位把契约的 `tab.visible` 一路传到 KnitBody', async () => {
  const { ctx, log } = fakeCtx({ sidebarRightTabs: true })
  const { exports } = loadClientModule()
  exports.apply(ctx)

  const body = log.slots.find((s) => s.opts && s.opts.name === 'sidebar.right.pane.tab')
  assert.ok(body, '官方座位必须注册 body')

  const seat = (visible) => ({
    sessionId: 's1',
    useTabInfo: () => ({ tab: { visible, actions: { openResource() {} } } }),
  })
  const listCalls = (calls) => calls.filter((url) => url.includes('/knit/api/recent'))

  let { calls } = installFetch(() => listPayload())
  harness.reset()
  harness.seed(['', 'relevance'])
  harness.render(h(body.component, seat(false)))
  await harness.flush()
  assert.equal(listCalls(calls).length, 0, '收起时不该取数（座位说了 visible=false）')

  ;({ calls } = installFetch(() => listPayload()))
  harness.reset()
  harness.seed(['', 'relevance'])
  harness.render(h(body.component, seat(true)))
  await harness.flush()
  assert.equal(listCalls(calls).length, 1, '展开时必须取数')

  ;({ calls } = installFetch(() => listPayload()))
  harness.reset()
  harness.seed(['', 'relevance'])
  harness.render(h(body.component, { sessionId: 's1' }))
  await harness.flush()
  assert.equal(listCalls(calls).length, 1, '拿不到 visible 时要照旧取数')
})


function kidsOf(node, className) {
  return (node.children || []).filter((n) => n && n.props && String(n.props.className || '') === className)
}

function lifecyclePayload(overrides = {}) {
  const delta = overrides.delta || {
    appeared: [{ rel: 'docs/algo.md', tier: 'primary', rank: 1 }],
    disappeared: [{ rel: 'README.md', tier: 'related', rank: 4 }],
    moved: [{ rel: 'docs/eval.md', from: 'supporting', to: 'related' }],
    taskChanged: false,
  }
  return contextPayload({
    usage: {
      at: 1_700_000_000_000,
      epochId: 4,
      stats: {
        reads: 7,
        distinct: 3,
        outside: 2,
        outsideReads: ['docs/old-plan.md', 'docs/test-case.md'],
        firstReadTier: 'primary',
        firstReadRel: 'docs/algo.md',
        firstReadAt: 1,
        primaryRel: 'docs/algo.md',
        primaryFollowThrough: true,
        byTier: {
          primary: { total: 1, read: 1 },
          supporting: { total: 2, read: 1 },
          related: { total: 1, read: 0 },
        },
        supportingCoverage: 0.5,
        churn: { snapshots: 2, deltas: 2, retained: 2, appeared: 1, disappeared: 1, moved: 1, taskChanged: 0 },
      },
      delta,
      latestDelta: delta,
      recentRead: {
        rel: 'docs/eval.md',
        at: Date.now() - 12 * 60_000,
        seq: 42,
        epochId: 4,
        tier: 'supporting',
        rank: 2,
        inside: true,
      },
      outsideDocs: overrides.outsideDocs || [
        { rel: 'docs/old-plan.md', count: 3, lastReadAt: 1, seq: 10 },
        { rel: 'docs/test-case.md', count: 1, lastReadAt: 2, seq: 20 },
      ],
      lifecycle: {
        'docs/algo.md': { status: 'read', count: 3, lastReadAt: 1 },
        'docs/eval.md': { status: 'reread_after_update', count: 2, lastReadAt: 2 },
        'CHANGELOG.md': { status: 'updated_after_read', count: 1, lastReadAt: 3 },
        'README.md': { status: 'unread', count: 0, lastReadAt: 0 },
        'docs/old-plan.md': { status: 'read', count: 3, lastReadAt: 4 },
        'docs/test-case.md': { status: 'read', count: 1, lastReadAt: 5 },
      },
    },
  })
}

const LIFE_EXPECTED = ['×3', '修改后已重新读取', '读后已更新', '未读', '未读']

const GLYPH_EXPECTED = ['read', 'reread', 'updated', 'unread', 'unread']

function openNameOf(nodes) {
  const name = byExactClass(nodes, 'knit-preview-name')[0]
  return name ? textOf(name) : ''
}

function dotsOf(nodes) {
  return nodes.filter((node) => node && node.props
    && String(node.props.className || '').split(' ').includes('knit-cov-dot'))
}


async function mountUsage(payload) {
  const { calls } = installFetch(() => payload)
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  const toggle = byExactClass(nodes, 'knit-btn').find((node) => textOf(node) === '使用情况')
  assert.ok(toggle, '头部必须有「使用情况」按钮')
  toggle.props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  return { nodes: render(), render, calls }
}

test('v0.17 生命周期：使用情况关着 —— 一个状态节点都不出现', async () => {
  const { calls } = installFetch(() => lifecyclePayload())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  render()
  await harness.flush()
  const nodes = render()

  assert.ok(!calls.some((url) => url.includes('usage=1')), '关着就不该开闸')
  assert.equal(byExactClass(nodes, 'knit-life').length, 0, '关着不许有状态文字')
  assert.equal(byExactClass(nodes, 'knit-usage-more').length, 0, '关着不许有折叠区')
  assert.equal(byExactClass(nodes, 'knit-more-btn').length, 0, '关着不许有展开按钮')
  const rowText = byExactClass(nodes, 'knit-row1').map(textOf).join(' ')
  assert.ok(!/未读|已读|读后已更新|修改后已重新读取/.test(rowText), '关着时行里只有标题与时间')
})

test('v0.18 生命周期：四种状态都落在文档行里，且只是一枚 glyph + 一段极短文字', async () => {
  const { nodes } = await mountUsage(lifecyclePayload())

  const lives = byExactClass(nodes, 'knit-life')
  assert.deepEqual(lives.map(textOf), LIFE_EXPECTED, '四档事实状态按屏幕顺序逐行显示')
  for (const node of lives) {
    assert.deepEqual(Object.keys(node.props).sort(), ['className'], '状态文字只是一个 span')
  }
  const glyphs = byExactClass(nodes, 'knit-glyph')
  const marks = byExactClass(nodes, 'knit-glyph-mark')
  assert.deepEqual(marks.map((node) => node.props['data-mark']), GLYPH_EXPECTED,
    '每一行正好一枚状态点，四档各归其位')
  assert.deepEqual(marks.map((node) => node.props['aria-hidden']), ['true', 'true', 'true', 'true', 'true'],
    '状态点本身是装饰 —— 「哪一档」由 aria-label 说出来，不让读屏念两遍')
  assert.deepEqual(glyphs.map(textOf), ['', '↻', '', '', ''],
    'CSS 圆之后只有 reread 还带字符')
  for (const node of glyphs) {
    assert.equal(node.props.type, 'button', '状态点可点 → 必须是真 button')
    assert.ok(node.props['aria-label'], '状态点必须有 aria-label')
    assert.ok(node.props.title, '状态点必须有 tooltip')
    assert.equal(node.props.style, undefined, '状态点不带内联颜色')
  }
  assert.deepEqual(glyphs.map((node) => node.props['aria-label']), [
    '已读 ×3', '修改后已重新读取', '读后已更新', '未读', '未读',
  ], 'tooltip / aria-label 把这一档状态解释清楚')
  const allText = textOf(byExactClass(nodes, 'knit-usage')[0])
  assert.ok(!allText.includes('%'), '不许有百分比')
  assert.ok(!/评分|置信|分数|质量|命中率|漏召回/.test(allText), '不许把事实写成评分')
  assert.equal(byExactClass(nodes, 'knit-dot').length, 0, 'usage 开着时不再画 Primary 黑点')
})

test('v0.18 生命周期：状态点在标题之前，行结构不变', async () => {
  const { nodes } = await mountUsage(lifecyclePayload())

  const rows = byExactClass(nodes, 'knit-row1')
  assert.equal(rows.length, 5, '五行文档各一条 row1')
  for (const row of rows) {
    assert.equal(kidsOf(row, 'knit-title').length, 1, '一行只有一个标题')
    assert.equal(kidsOf(row, 'knit-time').length, 1, '一行只有一个时间')
    assert.equal(kidsOf(row, 'knit-life').length, 1, '一行只有一个状态文字')
    assert.equal(kidsOf(row, 'knit-glyph').length, 1, '一行只有一个状态点')
    const order = row.children.map((n) => String(n.props.className || ''))
    assert.ok(
      order.indexOf('knit-glyph') < order.indexOf('knit-title')
        && order.indexOf('knit-title') < order.indexOf('knit-life')
        && order.indexOf('knit-life') < order.indexOf('knit-time'),
      `状态点 / 标题 / 状态 / 时间的顺序不能乱：${order.join(' / ')}`,
    )
  }
  for (const doc of byClass(nodes, 'knit-doc')) {
    const classes = doc.children.map((n) => String(n.props.className || ''))
    assert.ok(
      classes[0] === 'knit-num' || classes[0] === 'knit-gapmark',
      `行首必须是号或占位符：${classes.join(' / ')}`,
    )
    assert.equal(classes[1], 'knit-body', '第二个直接子节点必须是正文')
  }
})

test('v0.18 最近读取：一行可点的事实（谁 · 多久前 ›），不说「正在阅读」', async () => {
  const { nodes, render, calls } = await mountUsage(lifecyclePayload())

  const rows = byExactClass(nodes, 'knit-read-row')
  assert.equal(rows.length, 1, '最近读取是**可点的一行**')
  const text = textOf(rows[0])
  assert.match(text, /docs\/eval\.md/, '最近一次**成功** read 的文件要如实说出来')
  assert.match(text, /12分钟前/, '多久前也要如实说')
  assert.equal(rows[0].props.type, 'button', '整行可点 → 真 button')
  assert.ok(!/正在阅读|当前正在|正在读/.test(text), 'Knit 证明不了「此刻正在读」')
  const allText = textOf(byExactClass(nodes, 'knit-usage')[0])
  assert.match(allText, /Epoch 4/)
  assert.match(allText, /7 次读取/)
  const before = calls.length
  rows[0].props.onClick()
  assert.equal(calls.length, before, '点它不直接请求列表')
  await harness.flush()
  const opened = render()
  assert.equal(openNameOf(opened), 'eval.md', '点最近读取就打开那一篇')
})

test('v0.18 上下文外读取：默认折叠，展开才逐篇列出（按读得最多的排）', async () => {
  const { nodes, render } = await mountUsage(lifecyclePayload())

  const buttons = byExactClass(nodes, 'knit-more-btn')
  const gapBtn = buttons.find((node) => textOf(node).includes('上下文外读取'))
  assert.ok(gapBtn, '包外读取要有一行可展开的统计')
  assert.equal(textOf(kidsOf(gapBtn, 'knit-more-label')[0]), '上下文外读取')
  assert.equal(textOf(kidsOf(gapBtn, 'knit-more-meta')[0]), '2', '数量是事实，单独一列')
  assert.equal(gapBtn.props['aria-expanded'], 'false', '默认折叠')
  assert.equal(byExactClass(nodes, 'knit-gap-list').length, 0, '折叠时不渲染明细节点')
  assert.equal(byExactClass(nodes, 'knit-out-row').length, 0, '折叠时一行明细都不许有')

  gapBtn.props.onClick()
  const open = render()
  const list = byExactClass(open, 'knit-gap-list')
  assert.equal(list.length, 1, '展开后出现明细区')
  const rows = byExactClass(open, 'knit-out-row')
  assert.equal(rows.length, 2, '两篇包外文档各一行')
  assert.deepEqual(rows.map((row) => textOf(kidsOf(row, 'knit-out-rel')[0])),
    ['docs/old-plan.md', 'docs/test-case.md'], '读得多的（×3）排前面')
  assert.deepEqual(rows.map((row) => textOf(kidsOf(row, 'knit-out-count')[0])), ['×3', '×1'])
  assert.deepEqual(rows.map((row) => textOf(kidsOf(row, 'knit-out-num')[0])), ['01', '02'],
    '行首序号从左到右两位补齐')
  assert.deepEqual(rows.map((row) => textOf(kidsOf(row, 'knit-life')[0])), ['已读', '已读'])
  for (const row of rows) {
    const shown = textOf(row).match(/×\d+/g) || []
    assert.equal(new Set(shown).size, shown.length, `次数在同一行里不许说两遍：${textOf(row)}`)
  }
  for (const row of rows) assert.equal(row.props.type, 'button', '每一行都是可点对象 → 真 button')
  const openText = textOf(rows[0]) + textOf(byExactClass(open, 'knit-usage')[0])
  assert.ok(!/漏掉|推荐错|绕过|不认可|低质量|命中率/.test(openText), '包外读取不是「Knit 漏了」')
})

test('v0.18 上下文外读取：排序在客户端（count DESC），不是宿主给的阅读顺序', async () => {
  const payload = lifecyclePayload({
    outsideDocs: [
      { rel: 'docs/test-case.md', count: 1, lastReadAt: 2, seq: 20 },
      { rel: 'docs/old-plan.md', count: 3, lastReadAt: 1, seq: 10 },
    ],
  })
  const { nodes, render } = await mountUsage(payload)
  byExactClass(nodes, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文外读取')).props.onClick()
  const open = render()
  assert.deepEqual(
    byExactClass(open, 'knit-out-row').map((row) => textOf(kidsOf(row, 'knit-out-rel')[0])),
    ['docs/old-plan.md', 'docs/test-case.md'],
    '读得多的排前面 —— 即使宿主把它放在后面',
  )
})

test('v0.18 Context Delta：只展示最近一次，符号只有 + / - / ↔', async () => {
  const { nodes, render } = await mountUsage(lifecyclePayload())

  const deltaBtn = byExactClass(nodes, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文变化'))
  assert.ok(deltaBtn, '有变化就要有一行摘要')
  assert.equal(textOf(kidsOf(deltaBtn, 'knit-more-label')[0]), '上下文变化')
  assert.equal(textOf(kidsOf(deltaBtn, 'knit-more-meta')[0]), '最近一次')
  assert.equal(deltaBtn.props['aria-expanded'], 'false', '默认折叠')
  const digest = byExactClass(nodes, 'knit-delta-row')
  assert.deepEqual(digest.map(textOf), [
    '+ docs/algo.md',
    '- README.md',
    '↔ docs/eval.md · 辅助 → 相关',
  ])
  assert.equal(new Set(digest.map((row) => row.props.className)).size, 1)
  assert.equal(byExactClass(nodes, 'knit-delta-head').length, 0, '折叠时没有分组标题')

  deltaBtn.props.onClick()
  const open = render()
  assert.deepEqual(byExactClass(open, 'knit-delta-head').map(textOf), ['进入', '离开', '换层'])
  const openRows = byExactClass(open, 'knit-delta-row').map(textOf)
  assert.deepEqual(openRows, ['+ docs/algo.md', '- README.md', '↔ docs/eval.md · 辅助 → 相关'])
  assert.equal(new Set(openRows).size, openRows.length, '展开后同一行不许出现两次')
  assert.ok(!openRows.some((row) => /还有/.test(row)), '展开后不再有折叠尾巴')
  const openText = textOf(byExactClass(open, 'knit-usage')[0])
  assert.ok(!/\d{2}:\d{2}/.test(openText), '不许出现时间线')
})

test('v0.17 Context Delta：超过三条折叠成「还有 N 条」，任务变化只说一句', async () => {
  const many = {
    appeared: [
      { rel: 'a.md', tier: 'primary', rank: 1 },
      { rel: 'b.md', tier: 'related', rank: 2 },
      { rel: 'c.md', tier: 'related', rank: 3 },
      { rel: 'd.md', tier: 'related', rank: 4 },
    ],
    disappeared: [],
    moved: [],
    taskChanged: false,
  }
  const folded = await mountUsage(lifecyclePayload({ delta: many }))
  assert.deepEqual(byExactClass(folded.nodes, 'knit-delta-row').map(textOf), [
    '+ a.md', '+ b.md', '+ c.md', '还有 1 条',
  ])
  byExactClass(folded.nodes, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文变化')).props.onClick()
  const opened = folded.render()
  assert.deepEqual(byExactClass(opened, 'knit-delta-row').map(textOf),
    ['+ a.md', '+ b.md', '+ c.md', '+ d.md'], '展开后四条各出现一次，没有折叠尾巴')

  const task = await mountUsage(lifecyclePayload({
    delta: { appeared: [{ rel: 'docs/algo.md', tier: 'primary', rank: 1 }], disappeared: [], moved: [], taskChanged: true },
  }))
  const text = byExactClass(task.nodes, 'knit-delta-row').map(textOf)
  assert.deepEqual(text, ['+ docs/algo.md', '任务上下文已更新'], '任务变化也是一句事实，不是时间线')
  const taskBtn = byExactClass(task.nodes, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文变化'))
  assert.equal(taskBtn.props['aria-expanded'], 'false', '默认折叠')
  taskBtn.props.onClick()
  assert.deepEqual(byExactClass(task.render(), 'knit-delta-row').map(textOf),
    ['+ docs/algo.md', '任务上下文已更新'], '展开后任务变化仍在，还是只出现一次')
})

test('v0.18 Context Delta：展开后的行 + 组内尾巴必须说清**全部**变化', async () => {
  const moved = Array.from({ length: 8 }, (_, i) => ({
    rel: `docs/m${i + 1}.md`,
    from: { tier: 'related', rank: i + 2 },
    to: { tier: 'supporting', rank: i + 1 },
  }))
  const { nodes, render } = await mountUsage(lifecyclePayload({
    delta: {
      appeared: [
        { rel: 'docs/algo.md', tier: 'primary', rank: 1 },
        { rel: 'docs/new.md', tier: 'related', rank: 9 },
      ],
      disappeared: [],
      moved,
      taskChanged: true,
    },
  }))
  const deltaBtn = byExactClass(nodes, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文变化'))
  assert.ok(!/\d/.test(textOf(deltaBtn)), '菜单行上不许再出现条数（数字）')
  const total = 2 + moved.length + 1

  deltaBtn.props.onClick()
  const opened = render()
  const rows = byExactClass(opened, 'knit-delta-row').map(textOf)
  const tailOf = (row) => (row.match(/^还有 (\d+) 条$/) || [])[1]
  const tails = rows.map(tailOf).filter(Boolean).map(Number)
  const listed = rows.filter((row) => !tailOf(row))
  assert.deepEqual(byExactClass(opened, 'knit-delta-head').map(textOf), ['进入', '换层'],
    '这份夹具没有「离开」，所以不画空的「离开」标题')
  assert.deepEqual(tails, [3], '换层 8 条、组内只列 5 条 ⇒ 尾巴写「还有 3 条」')
  assert.ok(listed.some((row) => /任务上下文已更新/.test(row)),
    '任务变化没有分组标题可挂，但必须真的列出来')
  assert.equal(
    listed.length + tails.reduce((sum, n) => sum + n, 0),
    total,
    `列出的行 + 尾巴里的数字必须等于变化总数（实际列出 ${JSON.stringify(listed)}）`,
  )
})

test('v0.17 样式：状态与折叠区只用语义 token —— 没有卡片 / 固定色 / 边框', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  assert.match(source, /\.knit-life\{[^}]*color:var\(--dsw-alias-label-caption/)
  assert.ok(!/\.knit-life\{[^}]*color:\s*#[0-9a-fA-F]{3,6}/.test(source), '不许写死颜色')
  assert.ok(!/\.knit-life\{[^}]*background/.test(source), '状态不画底色')
  assert.match(source, /\.knit-more-btn\{[^}]*border:0/)
  assert.match(source, /\.knit-more-btn\{[^}]*background:none/)
  assert.match(source, /\.knit-gap-row,\.knit-delta-row\{[^}]*color:var\(--dsw-alias-label-caption/)
  assert.ok(!/\.knit-gap-row,\.knit-delta-row\{[^}]*border/.test(source), '不要全宽分割线')
})

test('v0.17 生命周期：英文环境下状态与折叠文案都是英文', async () => {
  installFetch(() => lifecyclePayload())
  const { exports } = loadClientModule()
  exports.apply(fakeCtx({ sidebarRightTabs: true, locale: 'en' }).ctx)
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  const toggle = byExactClass(nodes, 'knit-btn').find((node) => textOf(node) === 'Usage')
  assert.ok(toggle, '英文环境下开关文案是 Usage')
  toggle.props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.deepEqual(
    byExactClass(nodes, 'knit-life').map(textOf),
    ['×3', 'Re-read after update', 'Updated after read', 'Unread', 'Unread'],
    '四档状态文字在英文下也是英文',
  )
  assert.deepEqual(
    byExactClass(nodes, 'knit-glyph').map((node) => node.props['aria-label']),
    ['Read ×3', 'Re-read after update', 'Updated after read', 'Unread', 'Unread'],
    '状态点的 tooltip 也要翻译',
  )
  const gapBtn = byExactClass(nodes, 'knit-more-btn')
    .find((node) => textOf(kidsOf(node, 'knit-more-label')[0]).includes('Reads outside context'))
  assert.ok(gapBtn, '包外明细的按钮文案也要翻译')
  assert.equal(textOf(kidsOf(gapBtn, 'knit-more-meta')[0]), '2', '数量与文案分开两段')
  const deltaBtn = byExactClass(nodes, 'knit-more-btn').find((node) => textOf(node).includes('Context changes'))
  assert.ok(deltaBtn, '变化摘要的按钮文案也要翻译')
  deltaBtn.props.onClick()
  const open = render()
  assert.deepEqual(byExactClass(open, 'knit-delta-head').map(textOf), ['Entered', 'Left', 'Moved tier'])

  const allText = byExactClass(open, 'knit-usage').map(textOf).join(' ')
  assert.match(allText, /docs\/eval\.md/)
  assert.match(allText, /12 min ago/)
  assert.ok(!/[\u4e00-\u9fff]/.test(allText), '英文环境里一个汉字都不许有')
})


test('v0.18 纯函数：Coverage 派生、包外排序、Delta 分组', () => {
  const { coverageOf, groupOutsideDocs, groupDelta, lifeStatusOf, LIFE_GLYPH } =
    loadClientModule().exports.__test

  const cov = coverageOf(
    { primary: [{ rel: 'a.md' }], supporting: ['b.md', 'c.md'], related: [] },
    { 'a.md': { status: 'read', count: 3 } },
  )
  assert.deepEqual(cov.primary, { total: 1, read: 1, rels: [{ rel: 'a.md', read: true }] })
  assert.deepEqual(cov.supporting, {
    total: 2,
    read: 0,
    rels: [{ rel: 'b.md', read: false }, { rel: 'c.md', read: false }],
  })
  assert.deepEqual(cov.related, { total: 0, read: 0, rels: [] }, '没有那一层就是 0 / 0，不编')
  assert.equal(lifeStatusOf(null, 'a.md'), 'unread', '没有记录就是未读')
  assert.equal(lifeStatusOf({ 'a.md': { status: '天外飞仙' } }, 'a.md'), 'unread', '认不出的状态退回未读')
  assert.deepEqual(Object.keys(LIFE_GLYPH).sort(),
    ['read', 'reread_after_update', 'unread', 'updated_after_read'])

  assert.deepEqual(groupOutsideDocs([
    { rel: 'x.md', count: 1, lastReadAt: 100, seq: 1 },
    { rel: 'y.md', count: 3, lastReadAt: 50, seq: 2 },
    { rel: 'z.md', count: 1, lastReadAt: 200, seq: 3 },
  ]).map((row) => row.rel), ['y.md', 'z.md', 'x.md'])
  assert.deepEqual(groupOutsideDocs(null), [], '没有数据就是空列表')

  const grouped = groupDelta({ appeared: ['a.md'], disappeared: [{ rel: 'b.md' }], moved: [] })
  assert.deepEqual(grouped.enter, [{ rel: 'a.md' }])
  assert.deepEqual(grouped.leave, [{ rel: 'b.md' }])
  assert.deepEqual(grouped.move, [])
  assert.deepEqual(groupDelta(null), { enter: [], leave: [], move: [] })
})

test('v0.18 Coverage：三层各自的「已读 ÷ 本层总数」，点它定位到那一层', async () => {
  const { nodes, render } = await mountUsage(lifecyclePayload())

  const cols = byExactClass(nodes, 'knit-cov-col')
  assert.deepEqual(cols.map((node) => textOf(kidsOf(node, 'knit-cov-name')[0])), ['主要', '辅助', '相关'])
  assert.deepEqual(cols.map((node) => textOf(kidsOf(node, 'knit-cov-num')[0])), ['1 / 1', '2 / 2', '0 / 1'])
  const dotStates = cols.map((node) => kidsOf(node, 'knit-cov-dots')[0].children
    .filter((dot) => dot && dot.props)
    .map((dot) => String(dot.props.className).includes(' on')))
  assert.deepEqual(dotStates, [[true], [true, true], [false]],
    '实心 = 这一篇读过、空心 = 没读过')
  assert.deepEqual(dotStates.map((flags) => flags.length), [1, 2, 1], '每层圆点数 = 本层篇数')
  assert.deepEqual(dotStates.map((flags) => flags.filter(Boolean).length), [1, 2, 0], '……其中实心几个')
  assert.deepEqual(cols.map((node) => node.props['aria-label']),
    ['主要上下文：1 / 1 篇已读', '辅助上下文：2 / 2 篇已读', '相关上下文：0 / 1 篇已读'],
    '读屏听到完整一句（md §六十三），但屏幕上不显示这句话')
  assert.ok(!textOf(byExactClass(nodes, 'knit-usage')[0]).includes('篇已读'),
    '无障碍文案不许出现在视觉里')
  for (const node of cols) assert.equal(node.props.type, 'button', '可点就必须是真 button')

  cols[1].props.onClick()
  const flashed = byClass(render(), 'knit-tier')
    .filter((node) => String(node.props.className).includes('flash'))
  assert.equal(flashed.length, 1, '点一层只点亮那一层')
  assert.equal(flashed[0].props['data-knit-tier'], 'supporting', '点的哪一层就亮哪一层')

  await harness.flush()
  harness.tick()
  assert.equal(
    byClass(render(), 'knit-tier').filter((n) => String(n.props.className).includes('flash')).length,
    0,
  )
})

test('v0.18 Coverage：一份包可以没有 Primary —— 不画「0 / 0」的假层', async () => {
  const base = lifecyclePayload()
  const { nodes } = await mountUsage({ ...base, context: { ...base.context, primary: [] } })
  assert.deepEqual(
    byExactClass(nodes, 'knit-cov-col').map((node) => textOf(kidsOf(node, 'knit-cov-name')[0])),
    ['辅助', '相关'],
    'Primary 缺席就整列不显示，而不是画一个 0 / 0 的假层',
  )
})

test('v0.18 Lens 展开 / 收起：收起只收起细节，统计照样开着', async () => {
  const { nodes, render } = await mountUsage(lifecyclePayload())

  const head = byExactClass(nodes, 'knit-lens-head')
  assert.equal(head.length, 1, 'Lens 有一行可点的标题')
  assert.equal(head[0].props.type, 'button', '标题行是真 button')
  assert.equal(head[0].props['aria-expanded'], 'true', '默认展开')
  assert.equal(byExactClass(nodes, 'knit-lens-body').length, 1)

  head[0].props.onClick()
  const closed = render()
  assert.equal(byExactClass(closed, 'knit-lens-head')[0].props['aria-expanded'], 'false')
  assert.equal(byExactClass(closed, 'knit-lens-body').length, 0, '收起后不渲染细节')
  const text = textOf(byExactClass(closed, 'knit-usage')[0])
  assert.match(text, /使用情况/, '标题还在')
  assert.match(text, /Epoch 4/, 'Epoch 还在')
  assert.match(text, /7 次读取/, '摘要行还在 —— 收起的是细节，不是统计')
  assert.equal(byExactClass(closed, 'knit-cov-col').length, 0, '细节收起来了')
})

test('v0.18 空使用情况：不画「0%」大卡，只报事实', async () => {
  const payload = lifecyclePayload()
  const empty = {
    ...payload,
    usage: {
      at: 1,
      epochId: 1,
      stats: {
        reads: 0,
        distinct: 0,
        outside: 0,
        outsideReads: [],
        firstReadTier: 'outside',
        firstReadRel: null,
        firstReadAt: null,
        primaryRel: null,
        primaryFollowThrough: false,
        byTier: { primary: { total: 1, read: 0 }, supporting: { total: 2, read: 0 }, related: { total: 1, read: 0 } },
        supportingCoverage: 0,
        churn: { snapshots: 0, deltas: 0, retained: 0, appeared: 0, disappeared: 0, moved: 0, taskChanged: 0 },
      },
      delta: null,
      latestDelta: null,
      recentRead: null,
      outsideDocs: [],
      lifecycle: {},
    },
  }
  const { nodes } = await mountUsage(empty)
  const text = textOf(byExactClass(nodes, 'knit-usage')[0])
  assert.match(text, /0 次读取/, '零就写零')
  assert.ok(!text.includes('%'), '不许有百分比')
  assert.match(text, /暂无记录/, '没有读取记录 = 一句「暂无记录」，不是一块空状态卡')
  assert.deepEqual(byExactClass(nodes, 'knit-cov-num').map(textOf), ['0 / 1', '0 / 2', '0 / 1'])
  assert.equal(byExactClass(nodes, 'knit-more-btn').length, 0, '没有包外、没有变化：一个折叠区都不出现')
})

test('v0.18 小高度面板：矮下来不铺细节，滚动仍然只交给列表', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  const { COMPACT_PANEL_PX } = loadClientModule().exports.__test
  assert.equal(COMPACT_PANEL_PX, 420, '降级阈值是 420px')
  const compactAt = source.indexOf('const compact = panelH > 0 && panelH < COMPACT_PANEL_PX')
  const linesAt = source.indexOf('const previewLines = compact ? [] :')
  assert.ok(compactAt > 0, '矮面板必须有明确的降级判据')
  assert.ok(linesAt > compactAt, 'compact 必须先算出来再用（TDZ + 先判后用）')
  assert.match(source, /const COMPACT_PANEL_PX = 420/)
})

test('v0.18 点状态点 / 包外行：打开那一篇，不重新请求列表', async () => {
  const { nodes, render, calls } = await mountUsage(lifecyclePayload())

  const before = calls.length
  byExactClass(nodes, 'knit-glyph')[0].props.onClick()
  assert.equal(calls.length, before, '点状态点不直接请求列表')
  await harness.flush()
  const opened = render()
  assert.equal(openNameOf(opened), 'algo.md', '点哪一篇的状态点就打开哪一篇')
  byExactClass(opened, 'knit-glyph')[0].props.onClick()
  await harness.flush()
  const again = render()
  assert.equal(openNameOf(again), 'algo.md')
  assert.equal(byExactClass(again, 'knit-preview').length, 1, '预览没有被关掉也没有重开')

  byExactClass(again, 'knit-more-btn')
    .find((node) => textOf(node).includes('上下文外读取')).props.onClick()
  const expanded = render()
  const beforeRow = calls.length
  byExactClass(expanded, 'knit-out-row')[0].props.onClick()
  assert.equal(calls.length, beforeRow, '点包外行不直接请求列表')
  await harness.flush()
  const outside = render()
  assert.equal(openNameOf(outside), 'old-plan.md', '点包外行就打开那一篇')
})

test('v0.18 动效：数据没变，轮询不许让 Lens 重播任何动画', async () => {
  const { nodes, render } = await mountUsage(lifecyclePayload())
  const dots = (list) => dotsOf(list).map((node) => String(node.props.className))
  const before = dots(nodes)
  harness.tick()
  await harness.flush()
  harness.tick()
  await harness.flush()
  assert.deepEqual(dots(render()), before, '同样的数据 → 同样的 class → 补间不会被重播')
})

test('v0.18 样式：Lens 只用语义 token、自己不滚动、减弱动效时不动', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  const covDotSize = source.match(/\.knit-cov-dot\{[^}]*width:(\d+)px;height:(\d+)px;border-radius:50%/)
  const glyphMarkSize = source.match(/\.knit-glyph-mark\{[^}]*width:(\d+)px;height:(\d+)px;border-radius:50%/)
  assert.ok(covDotSize, 'Coverage 的状态点必须是真圆（有宽高 + 50% 圆角）')
  assert.ok(glyphMarkSize, '文档行的状态点必须是真圆（有宽高 + 50% 圆角）')
  assert.deepEqual([glyphMarkSize[1], glyphMarkSize[2]], [covDotSize[1], covDotSize[2]],
    '两处状态点必须是同一个直径（两处各画各的时候，1px 的差异人眼很难发现）')
  assert.equal(covDotSize[1], '6', '圆点直径是 6px（2026-10-06 用户定：9px 改成 6px）')
  assert.match(source, /\.knit-cov-dot\{[^}]*border:1px solid var\(--dsw-alias-label-caption/)
  assert.match(source, /\.knit-cov-dot\.on\{[^}]*background:var\(--dsw-alias-label-caption/)
  assert.match(source, /\.knit-glyph-mark\{[^}]*border:1px solid var\(--dsw-alias-label-caption/)
  assert.match(source, /\[data-mark="read"\]\{[^}]*background:var\(--dsw-alias-label-caption/,
    '「已读」在文档行里也是实心')
  assert.ok(!/\.knit-cov-dot\{[^}]*opacity/.test(source), '不再靠透明度表达状态')
  assert.ok(!/\.knit-cov-dot\{[^}]*transform/.test(source), '不再靠缩放表达状态')
  assert.ok(!/#(?:0f9d58|34a853|ea4335|db4437|f9ab00|fbbc04|4285f4|1a73e8)/i.test(source),
    '四态不许用绿 / 红 / 黄 / 蓝强调（读没读过不是好 / 坏）')
  assert.ok(!/\.knit-cov[^{]*\{[^}]*color:\s*#[0-9a-fA-F]{3,6}/.test(source), '不许写死颜色')
  assert.ok(!/\.knit-out-row[^{]*\{[^}]*color:\s*#[0-9a-fA-F]{3,6}/.test(source), '不许写死颜色')
  assert.match(source, /\.knit-glyph\{[^}]*color:var\(--dsw-alias-label-caption/, '状态点也是中性灰')
  assert.ok(!/\.knit-glyph\{[^}]*background:(?!none)/.test(source), '状态点不画底色 / 不加徽章')
  assert.ok(!/\.knit-usage[^{]*\{[^}]*overflow-y:\s*(auto|scroll)/.test(source), 'Lens 自己不滚动')
  assert.ok(!/\.knit-lens[^{]*\{[^}]*overflow-y:\s*(auto|scroll)/.test(source), '细节区也不自己滚动')
  assert.ok(!/\.knit-lens-body\{[^}]*animation/.test(source))
  assert.match(source, /prefers-reduced-motion: reduce\)\{[\s\S]*?\.knit-cov-dot\{transition:none/)
  assert.match(source, /prefers-reduced-motion: reduce\)\{[\s\S]*?\.knit-tier\.flash\{transition:none/)
})

test('v0.18 定位手感：高亮时长与 CSS 同步；对比控件描边用官方分割线那一档', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  const flash = source.match(/const FLASH_MS = (\d+)/)
  assert.ok(flash, 'FLASH_MS 必须还在（高亮时长是它的唯一出处）')
  assert.equal(flash[1], '1200', '高亮 1200ms（2026-10-06 用户定：原 650ms 改成 1200ms）')
  const tierTransition = source.match(/\.knit-tier\{transition:background ([\d.]+)s/)
  assert.ok(tierTransition, '高亮背景必须有 transition（否则是硬闪一下）')
  assert.equal(Math.round(Number(tierTransition[1]) * 1000), Number(flash[1]),
    'CSS transition 的秒数必须等于 FLASH_MS —— 改一个忘另一个只在真机上看得见')
  assert.match(source, /\.knit-seg\{[^}]*border:0\.5px solid var\(--dsw-alias-border-l3/,
    '「相关 / 最新」的外框用 border-l3、0.5px')
  assert.match(source,
    /\.knit-seg-btn \+ \.knit-seg-btn\{border-left:0\.5px solid var\(--dsw-alias-border-l3/,
    '「相关 / 最新」之间的分隔线也是同一档同粗（色或粗细差一点就会看得出来）')
  assert.match(source, /\.knit-searchwrap\{[^}]*border:0\.5px solid var\(--dsw-alias-border-l3/,
    '搜索框描边用 border-l3、0.5px')
  assert.ok(!/\.knit-(?:seg|searchwrap)\{[^}]*border[^;]*--dsw-alias-border-l4/.test(source),
    '这两个控件不许再退回 l4')
  assert.ok(!/\.knit-seg(-btn \+ \.knit-seg-btn)?\{[^}]*border[^;]*:1px solid var\(--dsw-alias-border-l3/
    .test(source), '这三个描边要么一起 0.5px，要么一起改 —— 不许只把其中一处写回 1px')
})

test('v0.18 键盘与 aria：Lens 里每个可点元素都是真 button，且各自都有焦点环', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(
    fileURLToPath(new URL('../src/client/client.js', import.meta.url)),
    'utf8',
  )
  const clickable = ['knit-lens-head', 'knit-cov-col', 'knit-read-row', 'knit-out-row', 'knit-more-btn', 'knit-glyph']
  for (const cls of clickable) {
    const at = source.indexOf(`className: '${cls}'`)
    assert.ok(at > 0, `${cls} 没渲染出来（改过类名？）`)
    const before = source.slice(Math.max(0, at - 160), at)
    const call = before.slice(before.lastIndexOf("h('"))
    assert.ok(call.startsWith("h('button'"), `${cls} 不是真 button（键盘到不了）：${JSON.stringify(call.slice(0, 24))}`)
    assert.match(source.slice(at, at + 90), /type: 'button'/, `${cls} 缺少 type:'button'`)
    assert.match(
      source,
      new RegExp(`\\.${cls}:focus-visible\\{[^}]*outline:`),
      `${cls} 能 Tab 到却没有焦点环（看不见焦点在哪）`,
    )
  }
  for (const flag of ['lensOpen', 'gapOpen', 'deltaOpen']) {
    assert.match(
      source,
      new RegExp(`'aria-expanded': ${flag} \\? 'true' : 'false'`),
      `${flag} 的折叠开关没有报 aria-expanded`,
    )
  }
  assert.match(source, /className: 'knit-glyph'[\s\S]{0,220}?'aria-label': glyph\.title/)
})


function motionRow(rel, tierKey, index, title) {
  return { rel, tierKey, index, doc: { rel, title: title || rel } }
}

test('v0.17 动效：首屏与「换屏」都不播 —— 只有同一屏里多出来的行才算新来的', () => {
  const { planRowMotion } = loadClientModule().exports.__test
  const rows = [{ rel: 'a.md' }, { rel: 'b.md' }]
  assert.deepEqual(planRowMotion(null, 'doc|relevance|', rows), { entered: [], left: [] })
  const prev = { view: 'doc|relevance|', rows: [motionRow('a.md', 'primary', 0)] }
  assert.deepEqual(planRowMotion(prev, 'all|relevance|', rows), { entered: [], left: [] })
})

test('v0.17 动效：新来的行按屏幕顺序交错飞入，交错有上限', () => {
  const T = loadClientModule().exports.__test
  const prev = { view: 'v', rows: [motionRow('a.md', 'primary', 0)] }
  assert.deepEqual(
    T.planRowMotion(prev, 'v', [{ rel: 'a.md' }, { rel: 'b.md' }, { rel: 'c.md' }, { rel: 'd.md' }]).entered,
    [
      { rel: 'b.md', delay: 0 },
      { rel: 'c.md', delay: T.MOTION_STAGGER_MS },
      { rel: 'd.md', delay: T.MOTION_STAGGER_MS * 2 },
    ],
    '交错的序号只数新来的行（第一篇的 delay 就是 0，不能当成「没排」）',
  )
  const many = Array.from({ length: 14 }, (_, i) => ({ rel: `m${i}.md` }))
  const delays = T.planRowMotion(prev, 'v', many).entered.map((row) => row.delay)
  assert.equal(delays.length, 14)
  assert.equal(Math.max(...delays), T.MOTION_STAGGER_MS * T.MOTION_STAGGER_MAX)
  assert.equal(
    delays.filter((d) => d === T.MOTION_STAGGER_MS * T.MOTION_STAGGER_MAX).length,
    14 - T.MOTION_STAGGER_MAX,
    '封顶之后的都落在同一拍',
  )
})

test('v0.17 动效：走了的行要带着它原来的位置与内容', () => {
  const { planRowMotion } = loadClientModule().exports.__test
  const prev = {
    view: 'v',
    rows: [motionRow('a.md', 'primary', 0, 'A'), motionRow('b.md', 'supporting', 0, 'B')],
  }
  const plan = planRowMotion(prev, 'v', [{ rel: 'a.md' }])
  assert.deepEqual(plan.entered, [])
  assert.deepEqual(plan.left.map((row) => row.rel), ['b.md'])
  assert.equal(plan.left[0].tierKey, 'supporting', '要知道它原来在哪个区')
  assert.equal(plan.left[0].index, 0, '要知道它原来在第几行')
  assert.equal(plan.left[0].doc.title, 'B', '幽灵行要用上一帧那份文档对象，不是只留个路径')
})

test('v0.17 动效：同一篇只是换了层 —— 既不算飞入，也不算离开', () => {
  const { planRowMotion } = loadClientModule().exports.__test
  const prev = { view: 'v', rows: [motionRow('a.md', 'supporting', 1)] }
  assert.deepEqual(planRowMotion(prev, 'v', [motionRow('a.md', 'primary', 0)]), { entered: [], left: [] })
})

test('v0.17 动效：幽灵行插回原位；还活着的不造幽灵；别的区一个都不插', () => {
  const { mergeGhostRows } = loadClientModule().exports.__test
  const docs = [{ rel: 'a.md' }, { rel: 'b.md' }]
  const ghost = (rel, index, tierKey) =>
    ({ rel, index, tierKey: tierKey || 'primary', doc: { rel, title: rel } })

  assert.deepEqual(
    mergeGhostRows(docs, [ghost('x.md', 1)], 'primary').map((d) => d.rel),
    ['a.md', 'x.md', 'b.md'],
    '插回原来的位置 —— 否则看起来像「这篇跳到末尾才消失」',
  )
  assert.equal(mergeGhostRows(docs, [ghost('x.md', 1)], 'primary')[1].knitLeaving, true,
    '幽灵行要打上标记，DocRow 才会演离开')
  assert.deepEqual(
    mergeGhostRows([{ rel: 'a.md' }], [ghost('x.md', 0), ghost('y.md', 1)], 'primary').map((d) => d.rel),
    ['x.md', 'y.md', 'a.md'],
    '同一拍走掉两篇时各按上一帧的位置插回',
  )
  assert.deepEqual(mergeGhostRows(docs, [ghost('x.md', 9)], 'primary').map((d) => d.rel),
    ['a.md', 'b.md', 'x.md'], 'index 超出这一帧长度时落在末尾')
  assert.deepEqual(mergeGhostRows(docs, [ghost('a.md', 0)], 'primary').map((d) => d.rel),
    ['a.md', 'b.md'], '还活着的那篇不造幽灵（它只是换了层）')
  assert.equal(mergeGhostRows(docs, [ghost('x.md', 0, 'related')], 'primary'), docs,
    '别的区的幽灵不许插进这一区（没得插就原样返回）')
  assert.equal(mergeGhostRows(docs, [], 'primary'), docs, '没有幽灵时原样返回')
  assert.equal(mergeGhostRows(docs, null, 'primary'), docs, '没传幽灵也照样出数据')
})

test('v0.17 动效：这套补间只在真机上跑 —— 测试进程里恒被挡掉', () => {
  const T = loadClientModule().exports.__test
  assert.equal(T.motionAllowed(), false,
    '替身没有 document ⇒ 一律不播（渲染树里不会多出 entering / leaving）')
  assert.ok(T.MOTION_EXIT_MS < T.MOTION_ENTER_MS, '离开要比进入利落：收起不能拖')
  assert.equal(T.MOTION_EASE, 'cubic-bezier(.22,1,.36,1)',
    '缓动照抄原型，不许在真客户端另调一套')
})

test('v0.17 动效：CSS 里只有静态那两笔 —— 补间在 JS 里，不留第二套真相', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  const leaving = css.match(/\.knit-doc\.leaving\{([^}]*)\}/)
  assert.ok(leaving, '必须有 .knit-doc.leaving 这条规则')
  assert.match(leaving[1], /pointer-events:none/, '幽灵行不吃指针事件（它已经在走了）')
  assert.match(leaving[1], /overflow:hidden/, '收起高度时要能裁掉内容')
  assert.ok(!leaving[1].includes('animation'),
    'CSS 不许自己播关键帧：高度要按量出来的自然高度补间，写死会跳')
  assert.ok(!/@keyframes/.test(css), 'CSS 里不留 @keyframes —— 只有一套真相')
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*?\.knit-doc\{transition:none\}/,
    '系统要求减弱动态效果 ⇒ 连底色过渡一起去掉')
})

test('v0.17 动效：换层 / 重排的位移按 FLIP 算 —— 亚像素抖动不当成「动过」', () => {
  const T = loadClientModule().exports.__test
  const { motionShift } = T

  assert.equal(motionShift({ left: 10, top: 40 }, { left: 10, top: 40 }), null, '没动就不补间')
  assert.equal(motionShift({ left: 10, top: 40 }, { left: 10, top: 40.3 }), null,
    '亚像素抖动（浏览器缩放 / 滚动残留）不该让整屏一直在微微地飘')
  assert.deepEqual(motionShift({ left: 12, top: 120 }, { left: 12, top: 40 }),
    { dx: 0, dy: 80 },
    '正数＝上一帧更靠右下：先把行往下拉回老位置，再补间归位')
  assert.deepEqual(motionShift({ left: 60, top: 40 }, { left: 12, top: 40 }),
    { dx: 48, dy: 0 }, '横向也是同一套：分栏里换列同样要飞过去')
  assert.equal(motionShift(null, { left: 0, top: 0 }), null, '没有上一帧（新行）不归 FLIP 管')
  assert.equal(motionShift({ left: 0, top: 0 }, null), null, '量不到这一帧就不敢补')
  assert.equal(motionShift({ left: 0, top: 0 }, { left: 0, top: 3 }, 4), null,
    '阈值可传：小于它一律算没动')
  assert.deepEqual(motionShift({ left: 0, top: 0 }, { left: 0, top: 3 }, 2), { dx: 0, dy: -3 },
    '超过阈值就照实补（负值＝上一帧更靠左上）')
  assert.equal(motionShift({ left: 0, top: NaN }, { left: 0, top: 0 }), null,
    '矩形里出现 NaN（节点刚卸载）时宁可不播，也别补出一段乱飞')
  assert.ok(T.MOTION_MOVE_MS > 0 && T.MOTION_MOVE_EPS > 0 && T.MOTION_MOVE_EPS <= 1,
    'FLIP 的时长与死区都得是正常量级')
})

test('v0.17 动效：FLIP 给挪过位置的幸存行排补间 —— 进 / 出的行跳过，只补 transform', () => {
  const T = loadClientModule().exports.__test
  const { applyRowFlips } = T

  const row = (rel, top, left) => ({
    rel,
    played: [],
    getAttribute: () => rel,
    getBoundingClientRect: () => ({ left: left || 0, top }),
    animate(frames, opts) {
      this.played.push({ frames, opts })
      return { finished: Promise.resolve() }
    },
  })
  const host = (...els) => ({ querySelectorAll: () => els })

  const moved = row('a.md', 40)
  const prev = new Map([['a.md', { left: 0, top: 120 }]])
  const after = applyRowFlips(host(moved), prev, new Set())
  assert.equal(moved.played.length, 1, '挪了位置就该补一段')
  assert.deepEqual(moved.played[0].frames, [
    { transform: 'translate(0px, 80px)' },
    { transform: 'translate(0px, 0px)' },
  ], '正数＝上一帧更靠下：先把行拉到老位置，再补回新位置')
  assert.equal(moved.played[0].opts.duration, T.MOTION_MOVE_MS, '时长用同一个常量')
  assert.equal(moved.played[0].opts.easing, T.MOTION_EASE, '缓动与进 / 出补间同一套')
  assert.deepEqual([...after], [['a.md', { left: 0, top: 40 }]], '这一帧的矩形要留给下一帧')

  const entering = row('b.md', 40)
  const ghost = row('c.md', 40)
  const skipped = applyRowFlips(host(entering, ghost), new Map([
    ['b.md', { left: 0, top: 120 }], ['c.md', { left: 0, top: 120 }],
  ]), new Set(['b.md', 'c.md']))
  assert.equal(entering.played.length + ghost.played.length, 0, '进 / 出的行一个都不补')
  assert.equal(skipped.size, 0,
    '进 / 出的行连位置都不记 —— 那一刻量到的是补间中间态，记下来下一帧会凭空飘一下')

  const jitter = row('d.md', 40.3)
  const brandNew = row('e.md', 90)
  const quiet = applyRowFlips(host(jitter, brandNew), new Map([['d.md', { left: 0, top: 40 }]]), new Set())
  assert.equal(jitter.played.length, 0, '零点几像素不补 —— 否则整屏一直在微微地飘')
  assert.equal(brandNew.played.length, 0, '第一次出现的行归「飞入」管，FLIP 不接手')
  assert.deepEqual([...quiet.keys()], ['d.md', 'e.md'], '两行的位置都要记')

  assert.equal(applyRowFlips(null, new Map(), new Set()).size, 0, '没有列表容器就什么都不做')
  assert.equal(applyRowFlips({}, null, null).size, 0, '容器不会查节点也照样返回空表')
  const noAnim = { getAttribute: () => 'f.md', getBoundingClientRect: () => ({ left: 0, top: 10 }) }
  const onlyMeasure = applyRowFlips({ querySelectorAll: () => [noAnim] },
    new Map([['f.md', { left: 0, top: 90 }]]), new Set())
  assert.equal(onlyMeasure.size, 1, '节点不认 WAAPI 时只记位置、不补间，不抛错')
})

test('v0.17 动效：FLIP 量的是布局坐标 —— 滚动 / 悬停 / 容器变高都不算「行挪了位置」', () => {
  const T = loadClientModule().exports.__test
  const { applyRowFlips, rowLayoutPoint } = T

  const row = (rel, top, left, viewTop, viewLeft) => ({
    rel,
    offsetTop: top,
    offsetLeft: left,
    played: [],
    getAttribute: () => rel,
    getBoundingClientRect: () => ({ left: viewLeft, top: viewTop }),
    animate(frames) { this.played.push(frames); return { finished: Promise.resolve() } },
  })
  const host = (...els) => ({
    querySelectorAll: () => els,
    getBoundingClientRect: () => ({ left: 0, top: 100 }),
  })

  const scrolled = row('a.md', 120, 0, 40, 0)
  const after = applyRowFlips(host(scrolled), new Map([['a.md', { left: 0, top: 120 }]]), new Set())
  assert.equal(scrolled.played.length, 0, '滚动不是「行换了位置」—— 拿视口矩形量会让整屏凭空补一段')
  assert.deepEqual([...after], [['a.md', { left: 0, top: 120 }]], '存下来的也必须是布局坐标')

  const hovered = row('b.md', 200, 0, 200, -2)
  applyRowFlips(host(hovered), new Map([['b.md', { left: 0, top: 200 }]]), new Set())
  assert.equal(hovered.played.length, 0, '悬停的 2px 不算位移')

  const moved = row('c.md', 160, 0, 40, -2)
  applyRowFlips(host(moved), new Map([['c.md', { left: 0, top: 120 }]]), new Set())
  assert.equal(moved.played.length, 1, '真挪了就补')
  assert.deepEqual(moved.played[0][0], { transform: 'translate(0px, -40px)' },
    '差值取自 offsetTop（120→160）；取视口矩形（120→40）会补出 80px 的乱飞')

  const noOffset = { getAttribute: () => 'd.md', getBoundingClientRect: () => ({ left: 0, top: 40 }) }
  const box = {
    querySelectorAll: () => [noOffset],
    getBoundingClientRect: () => ({ left: 0, top: 100 }),
    scrollTop: 80,
  }
  assert.deepEqual(rowLayoutPoint(box, noOffset), { left: 0, top: 20 },
    '视口 40 − 容器 100 + 滚动 80 = 20：还是布局坐标')
  assert.equal(rowLayoutPoint(box, null), null, '没有节点就是量不到')
  assert.equal(rowLayoutPoint({}, {}), null, '两套坐标都拿不到时宁可不补')
})

test('v0.17 动效：FLIP 真的接在提交之后 —— 跳过进 / 出、落盘位置', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const mark = source.indexOf('/* ── 活下来的行换了位置：FLIP')
  assert.ok(mark > 0, 'KnitBody 的提交后 layout effect 里必须接上 FLIP')
  const code = source.slice(mark, source.indexOf('const withGhosts', mark))
    .replace(/\/\*[\s\S]*?\*\//g, '')

  assert.match(code, /const skip = new Set\(\[\.\.\.motion\.entered\.keys\(\), \.\.\.motion\.ghosts\.keys\(\)\]\)/,
    '正在进 / 出的 rel 组成跳过表')
  assert.match(code, /store\.tweenUntil = Date\.now\(\) \+ MOTION_ENTER_MS \+ MOTION_STAGGER_MS/,
    '进 / 出补间在飞的那几百毫秒留一个「别量」的窗口（量到的是中间态）')
  assert.match(code, /const settled = motionOn[\s\S]*?store\.view === motionView/,
    '换屏（视图签名变了）/ 补间还在飞 / 没有行的时候，一个都不量 —— 换屏照补就是「整屏一起飞」')
  assert.match(code, /store\.positions = settled && rowSig !== store\.sig[\s\S]*?applyRowFlips\(listRef\.current, store\.positions, skip\)/,
    '量的是真列表容器，位置表跨帧传递；**行签名没变就一行都不量**（v0.20 性能治理：轮询 / 悬停 / 选中都会走到这里）')
  assert.match(code, /: \(settled \? store\.positions : new Map\(\)\)/,
    '不量分两种：同签名沿用旧表，换屏 / 补间中清空 —— 别拿上一帧的旧坐标去比')
  assert.match(code, /store\.sig = rowSig/, '签名要落盘，下一帧拿它比对')
  assert.match(code, /row\.rel[\s\S]*?row\.tierKey[\s\S]*?row\.doc\.matches[\s\S]*?mtimeMs \|\| row\.doc\.mtime \|\| row\.doc\.size/,
    '签名里要有 rel / 层级 / 命中片段数 / 内容时间戳')
})

test('v0.17 交互审：列表只在光标真的换了（且焦点在列表上）时跟手滚 —— 刷新不许动列表', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const mark = source.indexOf('/* 键盘焦点跟手滚进视口')
  assert.ok(mark > 0, 'KnitBody 里必须有「光标跟手滚进视口」那条 effect')
  const end = source.indexOf('// 预览高度：拖完就记住', mark)
  assert.ok(end > mark, '切片终点应是「预览高度」那条 effect 的注释')
  const code = source.slice(mark, end).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.match(code, /\}, \[cursor, query\]\)/, '依赖里只许有 cursor / query')
  assert.ok(!/state\.docs/.test(code),
    '不许依赖 state.docs：那是每 5 秒一次的新数组，会把列表每 5 秒拽回光标行一次'
    + '（用户的原话：「我没有输入任何的对话……文档列表就开始跳动」）')
  assert.match(code, /document\.activeElement/, '只在列表自己拿着键盘焦点时滚 —— 这条服务的是键盘导航')
  assert.match(code, /scrollIntoView\(\{ block: 'nearest' \}\)/, '滚的是最小距离，不是把行顶到最上面')
})



function codePayload(overrides = {}) {
  const now = Date.now()
  return {
    ok: true, root: '/p', total: 2, mode: 'time', topic: '', kind: 'code',
    docs: [
      {
        path: '/p/src/context-manager.ts', rel: 'src/context-manager.ts', name: 'context-manager.ts',
        title: 'context-manager.ts', kind: 'code', summary: 'src/', size: 2400,
        mtimeMs: now - 30000, score: null,
      },
      {
        path: '/p/plugin-loader.js', rel: 'plugin-loader.js', name: 'plugin-loader.js',
        title: 'plugin-loader.js', kind: 'code', summary: '', size: 900,
        mtimeMs: now - 60000, score: null,
      },
    ],
    ...overrides,
  }
}

function codeWithMatch(range = [{ startLine: 1, endLine: 2 }]) {
  const list = codePayload()
  list.docs[0] = { ...list.docs[0], matches: range }
  return list
}

test('v0.19 代码：「代码」档请求 kind=code，代码行带语言徽章而文档行不带', async () => {
  const { calls } = installFetch(kindResponder({ code: codePayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  assert.ok(calls.some((u) => u.includes('kind=code')), `实际 URL：${calls.join(' ')}`)
  assert.equal(byToken(nodes, 'knit-doc').length, 2, '两条代码候选各一行')
  assert.deepEqual(byExactClass(nodes, 'knit-lang').map(textOf), ['TS', 'JS'])
  assert.equal(byExactClass(nodes, 'knit-media-grid').length, 0, '代码档没有媒体网格')
  assert.match(byClass(nodes, 'knit-count').map(textOf).join(''), /^2$/,
    'v0.21.x：代码档也只剩阿拉伯数字（不再「个代码文件」）')
})

test('v0.19 代码：文档行的语言徽章不出场 —— 整列都是 Markdown，挂 MD 是纯噪声', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  assert.equal(byToken(nodes, 'knit-doc').length, 2)
  assert.equal(byExactClass(nodes, 'knit-lang').length, 0, '文档行一个徽章都不加')
})

test('v0.19 代码：点代码行就地渲染行号 + 正文，绝不落到 Markdown 渲染', async () => {
  const { calls } = installFetch((url) => {
    if (url.includes('/api/doc')) {
      return {
        ok: true, rel: 'src/context-manager.ts', kind: 'code', language: 'typescript',
        title: 'context-manager.ts',
        text: '# not a heading\nexport class A {}\n',
        truncated: false,
      }
    }
    return codePayload()
  })
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.ok(calls.some((u) => u.includes('/api/doc')), '选中代码行必须读正文')
  assert.equal(byExactClass(nodes, 'knit-codepane').length, 1, '代码走 CodePane')
  assert.equal(byExactClass(nodes, 'knit-code-gutter').length, 1, '有独立行号列')
  assert.equal(byExactClass(nodes, 'knit-code-src').length, 1, '有正文列')
  assert.equal(textOf(byExactClass(nodes, 'knit-code-gutter')[0]), '1\n2')
  assert.equal(textOf(byExactClass(nodes, 'knit-code-src')[0]), '# not a heading\nexport class A {}')
  assert.equal(byExactClass(nodes, 'knit-raw').length, 0, '代码不许走纯文本降级那条路')
})

test('v0.20 语法高亮：逐 token 上色走 DSH 官方高亮器，颜色只来自 --shiki-*', async () => {
  const { calls } = installFetch((url) => {
    if (url.includes('/api/doc')) {
      return {
        ok: true, rel: 'src/context-manager.ts', kind: 'code', language: 'typescript',
        title: 'context-manager.ts',
        text: 'export const a = 1\nconst b = 2\n',
        truncated: false,
      }
    }
    return codeWithMatch()
  })
  const { exports: mod, highlightCalls } = loadClientModule()
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  for (let i = 0; i < 5 && byExactClass(nodes, 'knit-code-src').length === 0; i += 1) {
    await harness.flush()
    nodes = render()
  }
  assert.equal(byExactClass(nodes, 'knit-code-src').length, 1, '选中代码行必须读到正文')

  assert.ok(calls.some((u) => u.includes('/api/doc')), '选中代码行必须读正文')
  assert.ok(highlightCalls.includes('typescript'),
    '必须把宿主给的 language 原样交给官方高亮器（客户端不许自己判扩展名）')
  const src = byExactClass(nodes, 'knit-code-src')[0]
  const spans = nodes.filter((n) => n.type === 'span' && n.props && n.props.style)
  assert.ok(spans.length >= 4, '逐 token 上色 —— 词与空白各算一个片段')
  for (const span of spans) {
    assert.match(String(span.props.style.color), /^var\(--shiki-[a-z-]+\)$/,
      'token 颜色必须引用主题包的自定义属性，不许写死色值')
  }
  assert.equal(textOf(src), 'export const a = 1\nconst b = 2')
  assert.equal(byExactClass(nodes, 'knit-code-gutter').length, 1)
  assert.equal(textOf(byExactClass(nodes, 'knit-code-gutter')[0]), '1\n2')
})

test('v0.20 语法高亮：宿主没导出高亮器时静默回落纯文本（旧版 DSH / 缺包）', async () => {
  installFetch((url) => {
    if (url.includes('/api/doc')) {
      return {
        ok: true, rel: 'src/context-manager.ts', kind: 'code', language: 'typescript',
        title: 'context-manager.ts',
        text: 'export const a = 1\nconst b = 2\n',
        truncated: false,
      }
    }
    return codeWithMatch()
  })
  const { exports: mod, highlightCalls } = loadClientModule({ noHighlighter: true })
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  for (let i = 0; i < 5 && byExactClass(nodes, 'knit-code-src').length === 0; i += 1) {
    await harness.flush()
    nodes = render()
  }

  assert.equal(highlightCalls.length, 0, '包在、但没导出高亮器 —— 一个调用都不该有')
  assert.equal(byExactClass(nodes, 'knit-code-src').length, 1, '预览照旧（只是没有颜色）')
  assert.equal(nodes.filter((n) => n.type === 'span' && n.props && n.props.style).length, 0,
    '纯文本兜底：一个上色片段都没有')
  assert.equal(textOf(byExactClass(nodes, 'knit-code-src')[0]), 'export const a = 1\nconst b = 2',
    '正文一字不差')
})

test('v0.20 语法高亮：没有命中段就一个 token 都不上色（其余行保持默认正文色）', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? {
      ok: true, rel: 'src/context-manager.ts', kind: 'code', language: 'typescript',
      title: 'context-manager.ts', text: 'const a = 1\nconst b = 2\n', truncated: false,
    }
    : codePayload()))
  const { exports: mod, highlightCodes } = loadClientModule()
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  for (let i = 0; i < 5 && byExactClass(nodes, 'knit-code-src').length === 0; i += 1) {
    await harness.flush()
    nodes = render()
  }

  const src = byExactClass(nodes, 'knit-code-src')[0]
  assert.equal(highlightCodes.length, 0, '没有命中段：一个 token 都不上色')
  assert.equal(textOf(src), 'const a = 1\nconst b = 2', '正文照常一字不差')
})

test('v0.20 语法高亮：只给命中段前后各 CODE_HL_PAD 行上色，且窗口不超过 CODE_HL_MAX_LINES', async () => {
  const lines = []
  for (let i = 1; i <= 2100; i += 1) lines.push(`const v${i} = ${i}`)
  const text = `${lines.join('\n')}\n`
  const list = codeWithMatch([{ startLine: 100, endLine: 1600 }])
  installFetch((url) => (url.includes('/api/doc')
    ? {
      ok: true, rel: 'src/context-manager.ts', kind: 'code', language: 'typescript',
      title: 'context-manager.ts', text, truncated: false,
    }
    : list))
  const { exports: mod, highlightCodes } = loadClientModule()
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  for (let i = 0; i < 5 && byExactClass(nodes, 'knit-code-src').length === 0; i += 1) {
    await harness.flush()
    nodes = render()
  }

  const src = byExactClass(nodes, 'knit-code-src')[0]
  assert.equal(highlightCodes.length, 1, '正文只上色一次（useMemo 记忆化）')
  assert.equal(highlightCodes[0].split('\n').length, 800,
    '窗口：命中段前 60 行起，被 CODE_HL_MAX_LINES 截到 800 行（不许按命中段长度膨胀）')
  const body = src.children
  assert.ok(Array.isArray(body), '有颜色时正文树是片段数组')
  assert.equal(typeof body[0], 'string', '窗口之前是纯文本')
  assert.ok(String(body[0]).endsWith('const v39 = 39'), '窗口上边界 = 命中段首行 - CODE_HL_PAD')
  assert.equal(typeof body[body.length - 1], 'string', '窗口之后是纯文本')
  assert.ok(String(body[body.length - 1]).startsWith('const v840 = 840'), '窗口下边界 = 上边界 + 800 行')
  assert.ok(String(body[body.length - 1]).endsWith('const v2100 = 2100'), '最后一行仍在')
  assert.equal(textOf(src), lines.join('\n'), '正文一字不差（变的只是颜色）')
})

test('v0.20 性能：同一篇代码收起再打开不再重新分词（按文件缓存）', async () => {
  installFetch((url) => (url.includes('/api/doc')
    ? {
      ok: true, rel: 'src/a.ts', kind: 'code', language: 'typescript', title: 'a.ts',
      text: 'const a = 1\nconst b = 2\n', truncated: false,
    }
    : codeWithMatch()))
  const { exports: mod, highlightCodes } = loadClientModule()
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time', 'code'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const open = async () => {
    byToken(nodes, 'knit-doc')[0].props.onClick()
    await harness.flush()
    for (let i = 0; i < 5 && byExactClass(nodes, 'knit-code-src').length === 0; i += 1) {
      nodes = render()
      await harness.flush()
    }
  }

  await open()
  assert.equal(byExactClass(nodes, 'knit-code-src').length, 1, '选中代码行必须读到正文')
  assert.equal(highlightCodes.length, 1, '第一次打开要分词一次')

  byToken(nodes, 'knit-doc')[0].props.onClick()
  await harness.flush()
  nodes = render()
  await open()
  assert.equal(highlightCodes.length, 1,
    '同一篇重开必须走缓存 —— 别再让「收起再点开」重付一次分词')
})

test('v0.20 性能：载荷一字没变时，轮询不再落状态（不整屏重渲染）', async () => {
  const frozen = listPayload()
  const { calls } = installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: '技术方案.md', title: '技术方案', text: '# 技术方案\n\n正文。', truncated: false }
    : frozen))
  const { exports: mod, markdownCalls } = loadClientModule()
  const { KnitBody } = mod.__test
  harness.reset()
  harness.seed(['', 'time'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  byClass(nodes, 'knit-doc')[0].props.onClick()
  for (let i = 0; i < 5 && markdownCalls.length === 0; i += 1) {
    nodes = render()
    await harness.flush()
  }
  nodes = render()
  assert.ok(markdownCalls.length >= 1, '先打开一篇 Markdown 预览')
  assert.ok(calls.filter((url) => url.includes('/api/recent')).length >= 1, '列表已取过一轮')

  const writes = harness.stateWrites()
  for (let i = 0; i < 2; i += 1) {
    assert.ok(harness.tick() > 0, '轮询定时器必须一轮一轮地续上')
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.equal(harness.stateWrites(), writes,
    '同样的载荷一次状态都不该写（旧代码每 5 s 落一个新对象 ⇒ 整屏重渲染 + 一轮 FLIP 强制布局）')
})

test('v0.19 代码：同名 source map 才给「Source map」入口，没有就不给', async () => {
  const docResponder = (mapRel) => (url) => {
    if (url.includes('/api/doc')) {
      return {
        ok: true, rel: 'plugin-loader.js', kind: 'code', language: 'javascript',
        title: 'plugin-loader.js', text: 'export const x = 1\n', truncated: false,
        ...(mapRel ? { mapRel } : {}),
      }
    }
    return codePayload()
  }
  const { KnitBody } = loadClientModule().exports.__test

  installFetch(docResponder('plugin-loader.js.map'))
  harness.reset()
  harness.seed(['', 'time', 'code'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byToken(nodes, 'knit-doc')[1].props.onClick()
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const mapBtn = byToken(nodes, 'knit-btn-quiet').find((b) => textOf(b) === 'Source map')
  assert.ok(mapBtn, '有 .map 时必须给「Source map」入口')
  assert.ok(!byToken(nodes, 'knit-doc').some((r) => String(r.props['data-knit-rel']).endsWith('.map')),
    '.map 不许作为独立行出现在代码列表里')
  mapBtn.props.onClick()
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(byExactClass(nodes, 'knit-codepane').length === 1,
    '.map 也走同一个 CodePane（以纯文本 / JSON 看）')

  installFetch(docResponder(''))
  harness.reset()
  harness.seed(['', 'time', 'code'])
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byToken(nodes, 'knit-doc')[1].props.onClick()
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byToken(nodes, 'knit-btn-quiet').filter((b) => textOf(b) === 'Source map').length, 0,
    '没有同名 .map 就不许画这个按钮')
})

test('v0.19 网页预览：只有 HTML 给这个入口，点了走官方标签页，读正文前后都在', async () => {
  const opened = []
  const now = Date.now()
  const htmlRow = {
    path: '/p/02_方案与 Demo/knit-demo.html', rel: '02_方案与 Demo/knit-demo.html',
    name: 'knit-demo.html', title: 'knit-demo.html', kind: 'code',
    summary: '02_方案与 Demo/', size: 1200, mtimeMs: now - 30000, score: null,
  }
  const tsRow = {
    path: '/p/src/context-manager.ts', rel: 'src/context-manager.ts',
    name: 'context-manager.ts', title: 'context-manager.ts', kind: 'code',
    summary: 'src/', size: 2400, mtimeMs: now - 60000, score: null,
  }
  let language = 'html'
  installFetch((url) => {
    if (String(url).includes('/api/doc')) {
      return {
        ok: true, rel: htmlRow.rel, kind: 'code', language,
        title: 'knit-demo.html', text: '<!DOCTYPE html>\n<h1>hi</h1>\n', truncated: false,
      }
    }
    return { ok: true, root: '/p', total: 2, mode: 'time', topic: '', kind: 'code', docs: [htmlRow, tsRow] }
  })

  const { OfficialTabBody } = loadClientModule().exports.__test
  const props = {
    sessionId: 's-1',
    useTabInfo: () => ({
      tab: { id: 't', visible: true, actions: { openResource: (a) => opened.push(a) } },
    }),
  }
  const render = () => harness.render(h(OfficialTabBody, props))

  harness.reset()
  let nodes = render()
  await harness.flush()
  nodes = render()
  language = 'html'
  byToken(nodes, 'knit-doc')[0].props.onClick()
  nodes = render()
  const beforeLoad = byToken(nodes, 'knit-btn').find((b) => textOf(b) === '网页预览')
  assert.ok(beforeLoad, '正文还没到手时「网页预览」就该在场（否则头会长高一下）')

  await harness.flush()
  nodes = render()
  const webBtn = byToken(nodes, 'knit-btn').find((b) => textOf(b) === '网页预览')
  assert.ok(webBtn, '读完正文后「网页预览」仍在')
  assert.notEqual(webBtn.props.disabled, true, '有 openResource 时不禁用')
  assert.match(String(webBtn.props.title), /knit-demo\.html/, 'tooltip 里带相对路径')

  webBtn.props.onClick()
  await harness.flush()
  assert.deepEqual(opened, ['dsh-resource://file/session/s-1/02_%E6%96%B9%E6%A1%88%E4%B8%8E%20Demo/knit-demo.html'],
    '「网页预览」必须与双击同一条 openResource 通道')

  language = 'typescript'
  harness.reset()
  nodes = render()
  await harness.flush()
  nodes = render()
  byToken(nodes, 'knit-doc')[1].props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  assert.equal(byToken(nodes, 'knit-btn').filter((b) => textOf(b) === '网页预览').length, 0,
    '非 HTML 的代码不许出现「网页预览」')
  assert.ok(byExactClass(nodes, 'knit-codepane').length === 1, '它照旧走就地代码预览')
})

test('v0.19 代码：Usage Lens 里的代码路径照常显示（读的是一份事实、不是两套）', async () => {
  installFetch(() => contextPayload({
    usage: {
      at: 1_700_000_000_000,
      epochId: 4,
      stats: {
        reads: 5,
        distinct: 2,
        outside: 1,
        outsideReads: ['src/util.ts'],
        firstReadTier: 'primary',
        firstReadRel: 'src/context-manager.ts',
        firstReadAt: 1,
        primaryRel: 'src/context-manager.ts',
        primaryFollowThrough: true,
        byTier: {
          primary: { total: 1, read: 1 },
          supporting: { total: 1, read: 1 },
          related: { total: 1, read: 0 },
        },
        supportingCoverage: 1,
        churn: { snapshots: 2, deltas: 1, retained: 2, appeared: 1, disappeared: 0, moved: 0, taskChanged: 0 },
      },
      delta: { appeared: ['src/context-manager.ts'], disappeared: [], moved: [], taskChanged: false },
      recentRead: { rel: 'src/context-manager.ts', at: 1_700_000_000_000, status: 'updated_after_read' },
      outsideDocs: [{ rel: 'src/util.ts', count: 2, lastReadAt: 1_699_000_000_000 }],
    },
  }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const toggle = byExactClass(nodes, 'knit-btn').find((node) => textOf(node) === '使用情况')
  assert.ok(toggle, '头部必须有「使用情况」按钮')
  toggle.props.onClick()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const line = byExactClass(nodes, 'knit-usage')[0]
  assert.ok(line, '打开后必须出现 Usage Lens')
  assert.match(textOf(line), /src\/context-manager\.ts/, '最近读取的代码路径要出现')
  const gapBtn = byToken(nodes, 'knit-more-btn').find((b) => textOf(b).includes('上下文外读取'))
  assert.ok(gapBtn, '必须有「上下文外读取」这一块')
  gapBtn.props.onClick()
  await harness.flush()
  nodes = render()
  const text = textOf(byExactClass(nodes, 'knit-usage')[0])
  assert.match(text, /src\/util\.ts/, '包外读取的代码路径也要出现')
  assert.ok(!/分|%|score/i.test(text), `Usage Lens 里不许出现分数或百分比：${text}`)
})

test('v0.19 代码：样式守卫 —— 行号/正文各归各的滚动，语言徽章不是胶囊', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  const pane = css.match(/\.knit-codepane\{([^}]*)\}/)
  const src = css.match(/\.knit-code-src\{([^}]*)\}/)
  assert.ok(pane && src, '必须有 .knit-codepane 与 .knit-code-src 两条规则')
  assert.ok(!/overflow-[xy]/.test(pane[1]), 'CodePane 自己不滚动 —— 别开第二个滚动容器')
  assert.match(src[1], /overflow-x:auto/, '正文列负责横向滚动')
  assert.match(src[1], /min-width:0/, 'flex 子项没有 min-width:0 就永远滚不动')
  assert.match(css.match(/\.knit-code-gutter\{([^}]*)\}/)[1], /white-space:pre/, '行号靠 pre 换行，不做逐行节点')

  const lang = css.match(/\.knit-lang\{([\s\S]*?)\}/)[0]
  assert.ok(!/background/.test(lang), `徽章不许有底色：${lang}`)
  assert.ok(!/border/.test(lang), `徽章不许有边框：${lang}`)
  assert.ok(!/border-radius/.test(lang), `徽章不许有圆角：${lang}`)
  assert.match(lang, /flex:none/, '窄侧边栏里压缩的是标题，不是徽章')

  for (const rule of [lang, css.match(/\.knit-code-gutter\{([^}]*)\}/)[0]]) {
    for (const token of rule.match(/var\(--dsw-[a-z0-9-]+[^)]*\)/g) || []) {
      assert.ok(token.includes(','), `DSH 令牌必须带回落值：${token}`)
    }
  }
})


function passagePayload(overrides = {}) {
  const now = Date.now()
  return {
    ok: true, root: '/p', total: 2, mode: 'relevance', topic: 'sidebar', kind: 'doc',
    docs: [
      {
        path: '/p/README.md', rel: 'README.md', name: 'README.md',
        title: 'README', kind: 'md', summary: '侧栏说明', size: 4200,
        mtimeMs: now - 30000, score: 1.2,
        matches: [
          { startLine: 147, endLine: 163, startOffset: 4000, endOffset: 4400, terms: ['sidebar'], snippet: '侧栏渲染在这里' },
          { startLine: 900, endLine: 912, startOffset: 30000, endOffset: 30400, terms: ['sidebar'], snippet: '第二段' },
        ],
      },
      {
        path: '/p/docs/notes.md', rel: 'docs/notes.md', name: 'notes.md',
        title: '随手记', kind: 'md', summary: '杂记', size: 800,
        mtimeMs: now - 60000, score: 0.4,
      },
    ],
    ...overrides,
  }
}

test('v0.20 命中片段：行号区间是纯算术（fmtRange / firstMatchOf）', () => {
  const { fmtRange, firstMatchOf } = loadClientModule().exports.__test
  assert.equal(fmtRange({ startLine: 147, endLine: 163 }), '147–163', '区间用 en dash 连起来')
  assert.equal(fmtRange({ startLine: 147, endLine: 147 }), '147', '单行不写成 147–147')
  assert.equal(fmtRange({ startLine: 147 }), '147', '没有 endLine 时按单行算')
  assert.equal(fmtRange(null), '', '拿不到行号就返回空串 —— 不编造一个行号')
  assert.equal(fmtRange({}), '')
  assert.equal(fmtRange({ startLine: 0, endLine: 3 }), '1–3', '0 夹到第一行，不是返回空串')
  assert.equal(fmtRange({ startLine: 2.7, endLine: 1 }), '2', 'endLine 小于 startLine 时按单行')

  assert.equal(firstMatchOf({ matches: [{ startLine: 3 }, { startLine: 9 }] }).startLine, 3, '只认第一段')
  assert.equal(firstMatchOf({ matches: [] }), null)
  assert.equal(firstMatchOf({}), null)
  assert.equal(firstMatchOf(null), null)
})

test('v0.20 命中片段：代码行锚点的几何（anchorBandFor）', () => {
  const { anchorBandFor } = loadClientModule().exports.__test
  const layout = { total: 4000, lineHeight: 18.4, offsetTop: 0 }
  const box = anchorBandFor({ startLine: 147, endLine: 163 }, layout)
  assert.equal(box.top, 146 * 18.4, '第 147 行在第 146 行之后')
  assert.equal(box.height, 17 * 18.4, '17 行高（含首尾）')
  assert.equal(box.scrollTop, 146 * 18.4 - 18.4 * 2, '上方留两行')

  assert.equal(anchorBandFor({ startLine: 4001 }, layout), null, '文件里没有第 4001 行')
  assert.equal(anchorBandFor({ startLine: 4000, endLine: 9999 }, layout).height, 18.4, '夹到末尾那一行')
  assert.equal(anchorBandFor(null, layout), null, '没有锚点 ⇒ 不高亮')
  assert.equal(anchorBandFor({ startLine: 10 }, { total: 100, lineHeight: 0 }), null, '量不到行高 ⇒ 什么都不做')
  assert.equal(anchorBandFor({ startLine: 1 }, layout).scrollTop, 0, '第一行不滚（不留负值）')
  assert.equal(anchorBandFor({ startLine: 3, endLine: 2 }, layout).height, 18.4, 'endLine 反了按单行')
  assert.equal(anchorBandFor({ startLine: 9 }, { total: 0, lineHeight: 18.4 }), null, '空文件')
})

test('v0.20 命中片段：带片段的行渲染「命中段 147–163」，没有的不渲染', async () => {
  installFetch((url) => {
    if (url.includes('/api/doc')) return { ok: true, rel: 'README.md', title: 'README', text: '# README\n', truncated: false }
    return passagePayload()
  })
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const hits = byExactClass(nodes, 'knit-hit')
  assert.equal(hits.length, 1, '只有带片段的那一行有这个按钮')
  assert.equal(textOf(hits[0]), '命中段 147–163')
  assert.ok(!/900/.test(textOf(hits[0])), '第二段不在列表里显示')
  assert.ok(!/命中片段/.test(textOf(byToken(nodes, 'knit-doc')[1])), '没有片段就没有那一行')
  assert.ok(!/分|%|score/i.test(textOf(hits[0])), `命中片段行里不许有分数：${textOf(hits[0])}`)
})

test('v0.20 命中片段：三层（Primary/Supporting/Related）的行也要有片段行', async () => {
  const now = Date.now()
  const payload = passagePayload({
    context: {
      primary: [{
        rel: 'README.md', title: 'README', summary: '侧栏说明', mtimeMs: now - 30000,
        kind: 'md', source: 'md', reason: { code: 'bodyMatch', terms: ['sidebar'], fields: 1, term: 'sidebar' },
      }],
      supporting: [], related: [],
    },
  })
  installFetch((url) => {
    if (url.includes('/api/doc')) return { ok: true, rel: 'README.md', title: 'README', text: '# README\n', truncated: false }
    return payload
  })
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const rows = byToken(nodes, 'knit-doc')
  const primary = rows.find((r) => /README/.test(textOf(r)))
  assert.ok(primary, 'Primary 那一行在屏幕上')
  const hits = byExactClass(nodes, 'knit-hit')
  assert.equal(hits.length, 1, 'README 在三层里，也必须有片段行')
  assert.equal(textOf(hits[0]), '命中段 147–163', '片段来自 docs 里同一篇的 matches')
  assert.ok(textOf(primary).includes('命中段 147–163'), '而且挂在 Primary 那一行上')
})

test('v0.20 命中片段：点它就地预览并带锚点；同一篇已打开时只换锚点、不重拉', async () => {
  const { calls } = installFetch((url) => {
    if (url.includes('/api/doc')) {
      const text = Array.from({ length: 100 }, (_, i) => `const line${i + 1} = ${i + 1}`).join('\n')
      return { ok: true, rel: 'src/app.ts', kind: 'code', language: 'typescript', title: 'app.ts', text, truncated: false }
    }
    return passagePayload({
      docs: [{
        path: '/p/src/app.ts', rel: 'src/app.ts', name: 'app.ts', title: 'app.ts',
        kind: 'code', summary: 'src/', size: 2400, mtimeMs: Date.now() - 30000, score: 2,
        matches: [{ startLine: 60, endLine: 62, startOffset: 100, endOffset: 200, terms: ['sidebar'], snippet: '命中' }],
      }],
    })
  })
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byExactClass(nodes, 'knit-hit')[0].props.onClick({ stopPropagation() {} })
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const docCalls = calls.filter((u) => u.includes('/api/doc'))
  assert.equal(docCalls.length, 1, `点片段要打开预览读一次正文：${calls.join(' ')}`)
  assert.equal(byExactClass(nodes, 'knit-codepane').length, 1, '走的是既有的代码预览，不是新预览')
  assert.equal(textOf(byExactClass(nodes, 'knit-code-gutter')[0]).split('\n').length, 100, '行号仍在')

  byExactClass(nodes, 'knit-hit')[0].props.onClick({ stopPropagation() {} })
  await harness.flush()
  nodes = render()
  assert.equal(calls.filter((u) => u.includes('/api/doc')).length, 1, '已打开时再点片段不许重拉')
  assert.equal(byExactClass(nodes, 'knit-codepane').length, 1, '预览仍然开着（没被切成关闭）')
})

test('v0.20 命中段：与「直接命中」合成一条 metadata 行（命中段在前，中间竖线）', async () => {
  const now = Date.now()
  const payload = passagePayload({
    context: {
      primary: [{
        rel: 'README.md', title: 'README', summary: '侧栏说明', mtimeMs: now - 30000,
        kind: 'md', source: 'md', reason: { code: 'bodyMatch', terms: ['sidebar'], fields: 1, term: 'sidebar' },
      }],
      supporting: [], related: [],
    },
  })
  installFetch((url) => (url.includes('/api/doc')
    ? { ok: true, rel: 'README.md', title: 'README', text: '# README\n', truncated: false }
    : payload))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const row = byToken(nodes, 'knit-doc').find((r) => /README/.test(textOf(r)))
  assert.equal(
    classesUnder(row).filter((c) => c.split(/\s+/).includes('knit-subrow')).length, 1,
    '两条 metadata 共用一个行容器',
  )
  const txt = textOf(row)
  assert.ok(txt.includes('正文命中 sidebar'), `理由仍然在：${txt}`)
  assert.ok(txt.indexOf('命中段') < txt.indexOf('正文命中'), `命中段在理由前面：${txt}`)
  assert.ok(txt.includes('命中段 147–163'), `命中段要渲染出来：${txt}`)
  assert.equal(byExactClass(nodes, 'knit-subrow-sep').length, 1, '两者都在时：有且只有一条竖线分隔')
})

test('v0.20 命中段：点整行（不是只点那行字）也要直接定位到这一段', async () => {
  const { calls } = installFetch((url) => {
    if (url.includes('/api/doc')) {
      const text = Array.from({ length: 100 }, (_, i) => `const line${i + 1} = ${i + 1}`).join('\n')
      return { ok: true, rel: 'src/app.ts', kind: 'code', language: 'typescript', title: 'app.ts', text, truncated: false }
    }
    return passagePayload({
      docs: [{
        path: '/p/src/app.ts', rel: 'src/app.ts', name: 'app.ts', title: 'app.ts',
        kind: 'code', summary: 'src/', size: 2400, mtimeMs: Date.now() - 30000, score: 2,
        matches: [{ startLine: 60, endLine: 62, startOffset: 100, endOffset: 200, terms: ['sidebar'], snippet: '命中' }],
      }],
    })
  })
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const openBlock = source.slice(source.indexOf('const openPreview = React.useCallback'), source.indexOf('const togglePreview = React.useCallback'))
  const toggleBlock = source.slice(source.indexOf('const togglePreview = React.useCallback'), source.indexOf('const closePreview = React.useCallback'))
  assert.match(openBlock, /previewFor\(doc, firstMatchOf\(doc\)\)/, '方向键 / glyph 打开预览时也要带第一段命中')
  assert.match(toggleBlock, /previewFor\(doc, firstMatchOf\(doc\)\)/, '点整行（togglePreview）必须带第一段命中')

  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  byToken(nodes, 'knit-doc')[0].props.onClick({})
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.equal(calls.filter((u) => u.includes('/api/doc')).length, 1, '点整行要打开预览（读一次正文）')
  assert.equal(byExactClass(nodes, 'knit-codepane').length, 1, '走的是既有的代码预览')
  assert.equal(textOf(byExactClass(nodes, 'knit-code-gutter')[0]).split('\n').length, 100, '整篇正文都在，锚点只是滚动位置')
})

test('v0.20 命中片段：样式纪律 —— 中性灰横带、可点但不像按钮、不用品牌色', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  const hit = css.match(/\.knit-code-hit\{([^}]*)\}/)[1]
  assert.match(hit, /position:absolute/, '横带是叠上去的一层，不改 DOM 结构')
  assert.match(hit, /pointer-events:none/, '横带不许挡选择 / 滚动 / 点击')
  assert.match(hit, /--knit-active-bg/, '用既有中性灰令牌 —— 不用品牌色，也不是荧光笔')
  assert.ok(!/#|rgb|hsl/.test(hit.replace(/var\([^)]*\)/g, '')), `不许写死颜色：${hit}`)

  const row = css.match(/\.knit-hit\{([^}]*)\}/)[1]
  assert.match(row, /background:var\(--knit-chip-bg/, '灰底走中性令牌（--knit-chip-bg）')
  assert.match(css.match(/\.knit-root\{([^}]*)\}/)[1], /--knit-chip-bg:/, '令牌必须先在 .knit-root 里定义')
  assert.match(css.match(/body\[data-ds-dark-theme\] \.knit-root\{([^}]*)\}/)[1], /--knit-chip-bg:/, '暗色主题也要有一套值')
  assert.match(row, /cursor:pointer/, '可点这件事仍然要说出来')
  assert.match(row, /border-radius:6px/, '圆角 6px —— 用户要的胶囊感（原话「圆角再增加 2 倍」，盒子高 17px）')
  assert.ok(!/color:var\(--dsw-alias-brand|--knit-brand/.test(row), '不用品牌色强调')
  assert.match(row, /outline:none/, '选中 / 聚焦都不许画环（白描边）')
  assert.ok(!/border:(?!0)/.test(row), '这一格不许有描边（border:0 除外）')
  assert.match(css.match(/\.knit-hit:hover,\.knit-hit:focus-visible\{([^}]*)\}/)[1], /text-decoration:underline/,
    '键盘焦点靠下划线表达，不再靠环')
  assert.match(hit, /opacity:\.5/, '横带背景降到一半强度')
  const sep = css.match(/\.knit-subrow-sep\{([^}]*)\}/)[1]
  assert.match(sep, /width:1px/, '分隔线是 1px')
  assert.ok(!/dashed|linear-gradient/.test(sep), '不是虚线 / 渐变的分隔带')
  const sub = css.match(/\.knit-subrow\{([^}]*)\}/)[1]
  assert.match(sub, /display:flex/, '两条 metadata 共用一个 flex 行')
  assert.match(sub, /flex-wrap:nowrap/, '不许折行 —— 一行就是一行（用户 2026-10-07 明确要求）')

  assert.match(css.match(/\.knit-code-src\{([^}]*)\}/)[1], /z-index:1/, '正文在横带之上')
})

test('v0.20 命中片段：i18n 两种语言都有 {range} 占位', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const hits = source.match(/'row\.passages':\s*'[^']*'/g) || []
  assert.equal(hits.length, 2, `row.passages 必须在 ZH / EN 各出现一次：${hits.join(' | ')}`)
  for (const entry of hits) {
    assert.match(entry, /\{range\}/, `词条必须带行号占位符：${entry}`)
  }
  assert.ok(hits.some((h) => h.includes('命中段')), '有中文词条')
  assert.ok(hits.some((h) => h.includes('Passage:')), '有英文词条')
})

test('v0.20 命中段：中文这一行不用全角冒号，英文保留 ASCII 冒号（2026-10-07 用户裁决）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  for (const literal of ['命中：', '命中段：']) {
    assert.ok(!source.includes(literal), `中文这一行不留全角冒号：${literal}`)
  }
  assert.ok(source.includes("'why.direct': 'direct match: {term}'"), '英文理由仍是 direct match: {term}')
  assert.ok(source.includes("'row.passages': 'Passage: {range}'"), '英文命中段仍是 Passage: {range}')
})

test('v0.20 命中片段：媒体行不渲染片段行（媒体没有可检索正文）', async () => {
  installFetch((url) => {
    if (url.includes('/api/doc')) {
      return { ok: true, rel: 'a.png', title: 'a', text: '', truncated: false }
    }
    if (url.includes('kind=media')) {
      const base = mediaPayload()
      return {
        ...base,
        docs: base.docs.map((d) => (d.kind === 'image'
          ? { ...d, matches: [{ startLine: 1, endLine: 2, startOffset: 0, endOffset: 4, terms: ['x'], snippet: 'x' }] }
          : d)),
      }
    }
    return mixedPayload()
  })
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(byExactClass(nodes, 'knit-media-card').length >= 1, '媒体卡片在')
  assert.equal(byExactClass(nodes, 'knit-hit').length, 0, '媒体卡片不带命中片段')
})


test('v0.20 文档锚点：Markdown 原文归一化成「渲染后 DOM 里那串文字」', () => {
  const { docNeedleText } = loadClientModule().exports.__test
  assert.equal(docNeedleText('## 2.2 本版改动与取舍'), '2.2 本版改动与取舍')
  assert.equal(docNeedleText('> 引用里的一句话'), '引用里的一句话')
  assert.equal(docNeedleText('1. 有序列表的一项'), '有序列表的一项')
  assert.equal(docNeedleText('- **加粗** 与 `代码` 与 ~~删除~~'), '加粗 与 代码 与 删除')
  assert.equal(docNeedleText('见 [设计文档](https://x/y.md) 第三节'), '见 设计文档 第三节')
  assert.equal(docNeedleText('  - [x]  多余   空白 '), '[x] 多余 空白')
  assert.equal(docNeedleText('snake_case 与 _斜体_ 对比'), 'snake_case 与 斜体 对比')
})

test('v0.20 文档锚点：从片段原文取针 —— 跳太短的行、去重、有上限', () => {
  const { docAnchorNeedles, DOC_NEEDLE_CHARS, DOC_NEEDLE_MIN, DOC_NEEDLE_MAX } = loadClientModule().exports.__test
  const lines = [
    '# 一',                                    // 归一化后太短 ⇒ 不是针
    '',
    '## 2.2 本版改动与取舍是什么',             // ①
    '- 短',                                    // 太短
    '这一行足够长所以会被当成一根针来用',      // ②
    '## 2.2 本版改动与取舍是什么',             // 与 ① 重复 ⇒ 去掉
    '第三根针也足够长可以拿来当锚点用',        // ③
    '第四根针也足够长可以拿来当锚点用',        // ④
    '第五根针不该出现因为最多只要四根针',      // 超出上限
  ]
  const body = lines.join('\n')
  const from = body.indexOf('## 2.2')
  const needles = docAnchorNeedles(body, { startOffset: from, endOffset: body.length })
  assert.equal(needles.length, DOC_NEEDLE_MAX, `最多 ${DOC_NEEDLE_MAX} 根：${needles.join(' | ')}`)
  assert.equal(needles[0], '2.2 本版改动与取舍是什么', '第一根针是片段里第一个够长的行')
  assert.equal(new Set(needles).size, needles.length, '针不许重复')
  for (const needle of needles) {
    assert.ok(needle.length >= DOC_NEEDLE_MIN, `针不能太短（>=${DOC_NEEDLE_MIN}）：${needle}`)
    assert.ok(needle.length <= DOC_NEEDLE_CHARS, `针不能太长（<=${DOC_NEEDLE_CHARS}）：${needle}`)
    assert.ok(body.includes(needle), `针必须真的出现在正文里：${needle}`)
  }
  assert.ok(!needles.includes('一'), '太短的行不许当针（否则正文里到处命中）')
  assert.ok(!needles.some((n) => n.includes('第五根')), '超上限的行不进候选')

  assert.deepEqual(docAnchorNeedles('', { snippet: '## 一句话锚点足够长到能当针用' }), ['一句话锚点足够长到能当针用'],
    '偏移量对不上时退回 snippet（仍然要够长才当针）')
  assert.deepEqual(docAnchorNeedles('正文在这里', null), [])
  assert.deepEqual(docAnchorNeedles('短正文', { startOffset: 999, endOffset: 1200 }), [],
    '偏移量越界且没有 snippet ⇒ 不许闭眼切一段出来滚过去')
})

test('v0.20 文档锚点：同一根针出现多次时，挑「最接近锚点的那一次」而不是全篇最早那次', () => {
  const { docPickOffset } = loadClientModule().exports.__test
  const hay = 'x'.repeat(20) + 'knit_docs' + 'y'.repeat(1471) + 'knit_docs' + 'z'.repeat(1411) + 'knit_docs'
  assert.equal(docPickOffset(['knit_docs'], hay, 0.5), 1500, '重复的针按位置比例挑最近的')
  assert.equal(docPickOffset(['knit_docs'], hay, 0), 20, '锚点在开头 ⇒ 挑最早那次')
  assert.equal(docPickOffset(['knit_docs'], hay, 0.999), 2920, '锚点在结尾 ⇒ 挑最后一次')
  assert.equal(docPickOffset(['独一无二的一句很长的话'], hay, 0.5), -1, '找不到就是 -1')
  assert.equal(docPickOffset(['knit_docs'], '', 0.5), -1, '空正文不许闭眼返回 0')
  assert.equal(docPickOffset([], hay, 0.5), -1)
})

test('v0.20 文档锚点：独特的针优先于「离锚点更近但重复」的针', () => {
  const { docPickOffset } = loadClientModule().exports.__test
  const hay = 'x'.repeat(10) + '常见词' + 'y'.repeat(84) + '常见词' + 'z'.repeat(200) + '只出现一次的句子'
  assert.equal(docPickOffset(['常见词', '只出现一次的句子'], hay, 100 / hay.length),
    hay.indexOf('只出现一次的句子'), '独特的针优先')
})

test('v0.20 文档锚点：DocPane 只包一层，渲染仍是 MarkdownText（替身没有 DOM 也不许抛）', async () => {
  const { DocPane } = loadClientModule().exports.__test
  harness.reset()
  const tree = harness.render(h(DocPane, {
    text: '正文里的一行足够长的锚点文字',
    anchor: { startOffset: 0, endOffset: 6, snippet: '正文里的一行' },
    anchorSeq: 2,
    body: h('span', { className: 'inner' }, 'x'),
  }))
  assert.equal(byExactClass(tree, 'knit-md-body').length, 1, 'MarkdownText 必须包在 .knit-md-body 里（DocPane 只负责滚）')
  assert.equal(byClass(tree, 'inner').length, 1, '正文原样透传 —— 这里不许自己渲染 Markdown')
  await harness.flush()
})

test('v0.20 文档锚点：接线守卫 —— Markdown 走 DocPane，代码走 CodePane，两边都带 anchorSeq', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  assert.match(source,
    /h\(DocPane, \{[\s\S]*?text: preview\.text,[\s\S]*?anchor: preview\.anchor,[\s\S]*?anchorSeq: preview\.anchorSeq,[\s\S]*?body: h\(MarkdownText, \{[\s\S]*?pathImages: pathImages \|\| undefined,\s*\}\),/,
    'Markdown 预览 = DocPane(锚点) + MarkdownText(渲染)')
  assert.match(source,
    /h\(CodePane, \{[\s\S]*?text: preview\.text,[\s\S]*?language: preview\.language,[\s\S]*?anchor: preview\.anchor,[\s\S]*?anchorSeq: preview\.anchorSeq,/)
  assert.match(source, /anchor: match \|\| null, anchorSeq: \(Number\(current\.anchorSeq\) \|\| 0\) \+ 1/,
    '重复点同一段也要 +1，否则第二次点没反应')
  assert.match(source, /typeof document === 'undefined' \|\| typeof document\.createTreeWalker !== 'function'/)
  assert.match(source, /const hit = docAnchorHit\(box, needles, ratio\)\s*\n\s*if \(!hit \|\| typeof hit\.getBoundingClientRect !== 'function'\) return false/)
  assert.match(source, /'inline-block': 1/, 'DOC_INLINE_DISPLAY 必须把 inline-block 当行内')
  assert.match(source, /docPickOffset\(needles, text, Number\.isFinite\(ratio\) \? ratio : -1\)/)
  assert.match(source, /scrollToDocAnchor\(boxRef\.current, docAnchorNeedles\(text, anchor\), ratio\)/,
    'DocPane 要把位置比例一路传下去')
  assert.match(source, /Math\.min\(1, Math\.max\(0, startOffset \/ text\.length\)\)/)
  assert.match(source, /box\.closest\('\.knit-preview-body'\)/)
  assert.match(source, /setTimeout\(\(\) => \{ hit\.classList\.remove\('knit-doc-hit'\) \}, FLASH_MS\)/)
})

test('v0.20 文档锚点：样式纪律 —— transition 在基础选择器上、时长 == FLASH_MS、不画边框', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const { FLASH_MS } = loadClientModule().exports.__test
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  assert.equal(FLASH_MS, 1200, '淡底时长就是既有那个 FLASH_MS')
  const base = css.match(/\.knit-md-body :is\(([^)]*)\)\{([^}]*)\}/)
  assert.ok(base, '基础选择器必须存在')
  assert.match(base[2], /transition:background 1\.2s ease/, 'CSS 时长必须与 FLASH_MS 一致（1.2s）')
  assert.match(base[2], /border-radius:6px/)
  assert.ok(!/\.knit-doc-hit\{[^}]*transition/.test(css), 'transition 不许写在 .knit-doc-hit 自己身上')
  const hit = css.match(/\.knit-md-body \.knit-doc-hit\{([^}]*)\}/)
  assert.ok(hit, '.knit-doc-hit 规则必须存在')
  assert.match(hit[1], /background:var\(--knit-active-bg/, '用既有中性令牌，不新增变量')
  assert.ok(!/border/.test(hit[1]), '不许画边框（与代码那边的横带同一个纪律）')
  assert.ok(!/transform|position:/.test(hit[1]), '不许位移')
})


function v021Payload(options = {}) {
  const {
    pinnedRels = [], excluded = [], provenance = 'retrieval',
    relations = null, relationsTotal = 0, skipped = 0,
  } = options
  const at = Date.now()
  const total = 2 + pinnedRels.length
  const item = (rel, title, extra = {}) => ({
    rel,
    path: `/p/${rel}`,
    name: rel.split('/').pop(),
    title,
    summary: `摘要 ${title}`,
    mtimeMs: at,
    kind: 'md',
    source: 'doc',
    reason: { code: 'titleMatch', terms: ['排序'], fields: 2 },
    provenance,
    ...extra,
  })
  const doc = (rel, title) => ({
    path: `/p/${rel}`, rel, name: rel.split('/').pop(), title, summary: `摘要 ${title}`,
    mtimeMs: at, score: 10,
  })
  const pinned = pinnedRels.map((rel) => item(rel, rel, { provenance: 'manual' }))
  return {
    ok: true, root: '/p', total, mode: 'relevance', topic: 'BM25、排序', keywords: ['排序'],
    control: { pinned: pinnedRels.map((rel) => ({ rel, at })), excluded, skipped, persisted: false },
    docs: [
      doc('docs/algo.md', '排序算法'),
      doc('docs/eval.md', '排序评测'),
      ...pinnedRels.map((rel) => doc(rel, rel)),
    ],
    context: {
      mode: 'relevance', topic: 'BM25、排序', task: '',
      pinned,
      primary: [item('docs/algo.md', '排序算法', { relations, relationsTotal })],
      supporting: [], related: [],
      totals: { primary: 1, supporting: 0, related: 0, matched: 1, total },
      summary: { primary: 1, supporting: 0, related: 0, shown: 1, matched: 1, total },
    },
  }
}

test('v0.21 来源：检索 / 关系 / 用户固定 三个中性词，不是分数', async () => {
  const payload = v021Payload({ pinnedRels: ['docs/pin.md'] })
  payload.context.supporting = [{ ...payload.context.primary[0], rel: 'docs/eval.md', provenance: 'relation' }]
  const { nodes } = await mountWithPayload(payload)
  const provs = byExactClass(nodes, 'knit-prov').map(textOf).sort()
  assert.deepEqual(provs, ['关系', '用户固定', '检索'].sort(), '三个来源各一个中性词')
  for (const text of provs) {
    assert.ok(!/\d|%/.test(text), `来源词里不许出现数字或百分比：${text}`)
  }
})


test('v0.23 来源：语义 是第四档中性词（徽标），与前三档同一组', async () => {
  const payload = v021Payload({ pinnedRels: ['docs/pin.md'] })
  payload.context.primary = [{ ...payload.context.primary[0], provenance: 'semantic' }]
  payload.context.supporting = [{ ...payload.context.primary[0], rel: 'docs/eval.md', provenance: 'relation' }]
  const { nodes } = await mountWithPayload(payload)
  const provs = byExactClass(nodes, 'knit-prov').map(textOf).sort()
  assert.deepEqual(provs, ['关系', '用户固定', '语义相关'].sort(), '四档来源共用一套中性词')
  for (const text of provs) {
    assert.ok(!/\d|%/.test(text), `来源词里不许出现数字或百分比：${text}`)
  }
})

test('v0.23 理由：reason.code = semantic 渲染成「语义相关」，且只写可复核的事实', async () => {
  const payload = v021Payload()
  payload.context.primary = [{
    ...payload.context.primary[0],
    provenance: 'retrieval',
    reason: { code: 'semantic', terms: [], fields: 0, term: '' },
  }]
  const { nodes } = await mountWithPayload(payload)
  const row = byToken(nodes, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  const text = textOf(row)
  assert.ok(text.includes('语义相关'), `理由要渲染出来：${text}`)
  assert.ok(!text.includes('why.semantic'), `不许把词典键漏到界面上：${text}`)
  assert.ok(!/模型|AI|置信|相似度/.test(text), `理由只陈述事实，不许出现模型 / 置信度这类说法：${text}`)
})

test('v0.23 来源 / 理由：英文环境下是 semantic / semantic match', async () => {
  const payload = v021Payload()
  payload.context.primary = [{
    ...payload.context.primary[0],
    provenance: 'semantic',
    reason: { code: 'semantic', terms: [], fields: 0, term: '' },
  }]
  installFetch((url) => (url.includes('/api/links')
    ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
    : payload))
  const { exports } = loadClientModule()
  exports.apply(fakeCtx({ sidebarRightTabs: true, locale: 'en' }).ctx)
  const { KnitBody } = exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const provs = byExactClass(nodes, 'knit-prov').map(textOf)
  assert.ok(provs.includes('semantic'), `英文来源词是中性小写 semantic：${provs.join(' / ')}`)
  const row = byToken(nodes, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  const text = textOf(row)
  assert.ok(text.includes('semantic match'), `英文理由句：${text}`)
  assert.ok(!text.includes('why.semantic'), `不许把词典键漏出来：${text}`)
})

test('v0.23 未知值降级：不认识的 provenance / reason.code 不抛、不渲染 undefined', async () => {
  const payload = v021Payload()
  payload.context.primary = [{
    ...payload.context.primary[0],
    provenance: 'mystery',
    reason: { code: 'mystery', terms: [], fields: 0, term: '' },
  }]
  const { nodes } = await mountWithPayload(payload)
  assert.equal(byExactClass(nodes, 'knit-prov').length, 0, '不认识的来源 ⇒ 一个徽标都不给（不替它认领一档）')
  const flat = nodes.map((node) => textOf(node)).join('\n')
  assert.ok(!flat.includes('undefined'), '任何位置都不许渲染出 undefined')
  assert.ok(!flat.includes('prov.mystery'), '未知来源不许以 `prov.mystery` 这种裸码出现在界面上')
  const row = byToken(nodes, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  assert.ok(
    textOf(row).includes('why.mystery'),
    '未知理由码显示键名（可见的异常，便于发现宿主加了码而客户端没跟上），而不是一条静默的空行',
  )
})

test('v0.21.x 布局：标题行只剩标题与时间，来源与固定 / 排除搬到证据行右端（固定 → 排除 → 来源词）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const relations = [
    { type: 'references', dir: 'in', other: 'AGENTS.md', line: 83 },
    { type: 'tests', dir: 'out', other: 'a.test.mjs' },
  ]
  const { nodes } = await mountWithPayload(v021Payload({ relations, relationsTotal: 2 }))

  const row1s = byExactClass(nodes, 'knit-row1')
  assert.equal(row1s.length, byToken(nodes, 'knit-doc').length, '每一条文档行恰好一个标题行')
  for (const row1 of row1s) {
    const under = classesUnder(row1)
    for (const gone of ['knit-prov', 'knit-rowacts', 'knit-act']) {
      assert.ok(!under.some((c) => c.split(/\s+/).includes(gone)), `${gone} 不该再留在标题行里`)
    }
    assert.ok(under.some((c) => c.split(/\s+/).includes('knit-time')), '时间仍在标题行（位置不变）')
  }

  const algoRow = byToken(nodes, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  const sub = nodeUnder(algoRow, 'knit-subrow')
  assert.ok(sub, '证据行在行里面')
  const main = nodeUnder(sub, 'knit-subrow-main')
  const acts = nodeUnder(sub, 'knit-rowacts')
  assert.ok(main && acts, '证据与操作组都在这一条证据行里')
  assert.ok(textOf(main).includes('标题命中 排序'), '左边仍然是原来那条理由')
  assert.ok(textOf(sub).indexOf(textOf(main)) < textOf(sub).indexOf(textOf(acts)), '证据靠左、操作靠右')

  const controls = flattenUnder(acts)
    .filter((n) => /(^|\s)(knit-act|knit-prov)(\s|$)/.test(String((n.props && n.props.className) || '')))
  assert.deepEqual(controls.map(textOf), ['固定', '排除', '检索'], '顺序：固定 → 排除 → 来源词')
  for (const node of flattenUnder(acts)) {
    assert.ok(!/^(svg|path|use|img|i)$/.test(String(node.type)), `不许加图标：${String(node.type)}`)
  }

  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const actsRule = source.match(/\.knit-rowacts\{([^}]*)\}/)[1]
  assert.match(actsRule, /visibility:hidden/, '默认整组隐藏')
  assert.ok(!/opacity/.test(actsRule), '不再用 opacity 压暗 —— 隐藏必须同时退出焦点序')
  assert.ok(!/transition/.test(actsRule), '不加悬停动画 / 过渡')
  assert.match(source.match(/\.knit-doc:hover \.knit-rowacts[^{]*\{([^}]*)\}/)[1], /visibility:visible/)
  for (const trigger of ['.knit-doc.active', '.knit-doc.cursor', ':focus-within']) {
    assert.ok(source.includes(`${trigger} .knit-rowacts`), `悬停之外还要认键盘与选中态：${trigger}`)
  }
  assert.match(source.match(/\.knit-subrow-main\{([^}]*)\}/)[1], /flex:1 1 auto/)
  assert.match(actsRule, /flex:none/)
})

test('v0.21.x 布局：没有命中段也没有理由的条目仍留着那一行，只是左边空着（不写占位文字）', async () => {
  const { nodes } = await mountWithPayload(v021Payload())
  const evalRow = byToken(nodes, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/eval.md')
  assert.ok(evalRow, '这一屏里有「其他相关文档」的条目')
  const sub = nodeUnder(evalRow, 'knit-subrow')
  assert.ok(sub, '没有证据也要留这一行 —— 否则这一条连固定 / 排除的入口都没有')
  const main = nodeUnder(sub, 'knit-subrow-main')
  assert.ok(main, '左边的证据容器在（只是空的）——它有偏移量，行才不跳')
  assert.equal(textOf(main).trim(), '', '不写占位文字（连一个「—」都不给）')
  assert.ok(
    !classesUnder(sub).some((c) => /knit-hit|knit-why|knit-subrow-sep/.test(c)),
    '一个证据节点都没有（没有证据就不装成有证据的样子）',
  )
  assert.ok(nodeUnder(sub, 'knit-rowacts'), '操作入口照旧在（默认隐藏）')
})

test('v0.21 固定区：排在三层最上面、不编号，并给「取消固定」', async () => {
  const { nodes } = await mountWithPayload(v021Payload({ pinnedRels: ['docs/pin.md'] }))
  assert.deepEqual(
    byExactClass(nodes, 'knit-tiername').map(textOf).slice(0, 2),
    ['固定上下文', '主要上下文'], '固定区在最上面，三层仍在它下面')
  assert.equal(textOf(byExactClass(nodes, 'knit-tierhint')[0]), '你自己标记的')
  const rows = byClass(nodes, 'knit-doc')
  const pinRow = rows.find((r) => r.props['data-knit-rel'] === 'docs/pin.md')
  const primaryRow = rows.find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  assert.match(textOf(pinRow), /用户固定/, '固定项的来源就是「用户固定」')
  assert.deepEqual(byExactClass(nodes, 'knit-num').map(textOf), ['01'],
    '编号只属于包内的阅读顺序 —— 固定项不编号，也不把它顶掉')
  assert.ok(byExactClass(nodes, 'knit-gapmark').length >= 1, '没号的位置给中性占位，不留空洞')
  assert.match(textOf(pinRow), /取消固定/)
  assert.match(textOf(primaryRow), /固定/)
  assert.ok(!textOf(primaryRow).includes('取消固定'), '包内条目给的是「固定」')
})

test('v0.21 排除：说明行只列还能找回来的那些，点了发 restore', async () => {
  const payload = v021Payload({
    excluded: [
      { rel: 'docs/gone.md', at: 1, exists: false },
      { rel: 'docs/eval.md', at: 2, exists: true },
    ],
    skipped: 1,
  })
  const posts = []
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url)
    if (target.includes('/api/control')) {
      posts.push({ url: target, body: JSON.parse(init.body) })
      return {
        json: async () => ({
          ok: true, action: 'restore', rel: 'docs/eval.md', changed: true, persisted: false,
          control: { pinned: [], excluded: [], skipped: 0, persisted: false },
        }),
      }
    }
    return {
      json: async () => (target.includes('/api/links')
        ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
        : payload),
    }
  }
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const note = byExactClass(nodes, 'knit-excl')
  assert.equal(note.length, 1, '有能恢复的排除项时才出现这一行')
  assert.match(textOf(note[0]), /被用户排除：docs\/eval\.md/)
  assert.ok(!textOf(note[0]).includes('gone.md'), '文件已经不在的就不给「恢复」（按下去什么都不会发生）')

  const restore = byClass(nodes, 'knit-act').find((b) => textOf(b) === '恢复')
  assert.ok(restore, '说明行里那个「恢复」是真的按钮')
  restore.props.onClick()
  await harness.flush()
  assert.equal(posts.length, 1, '恢复是一个真的写动作')
  assert.match(posts[0].url, /\/knit\/api\/control\?sessionId=s1/)
  assert.deepEqual(posts[0].body, { action: 'restore', rel: 'docs/eval.md' })

  const nothing = await mountWithPayload(v021Payload({ excluded: [{ rel: 'docs/gone.md', at: 1, exists: false }] }))
  assert.equal(byExactClass(nothing.nodes, 'knit-excl').length, 0)
})

test('v0.21.x 检索状态摘要：单行三组、竖线分隔、组内中点，且一个箭头都没有', async () => {
  const { nodes } = await mountWithPayload(v021Payload({
    pinnedRels: ['docs/pin.md'],
    excluded: [{ rel: 'docs/eval.md', at: 2, exists: true }],
    skipped: 1,
    relations: [{ type: 'references', dir: 'out', other: 'docs/b.md', line: 7 }],
  }))
  const pipe = byExactClass(nodes, 'knit-pipe')
  assert.equal(pipe.length, 1)

  const seq = (pipe[0].children || []).map(textOf)
  assert.deepEqual(seq, [
    '收集 4', '·', '排除 1', '·', '候选 3', '|',
    'BM25 检索›', '·', '关系 1 条', '·', '固定 1', '·', '变更', '|',
    '入包 1',
  ], `三组 = 工作区候选 ｜ 检索与调整 ｜ 最终结果：${textOf(pipe[0])}`)

  assert.match(seq[0], /收集 4/, '收集 = 候选 + 本批真被排掉的（3 + 1）')
  assert.match(seq[2], /排除 1/, '排除 = 宿主按候选集算的 skipped，不是 excluded 表的长度')
  assert.match(seq[4], /候选 3/, '候选 = 排除之后进入检索的篇数（原来的光数字）')
  assert.match(seq[6], /BM25 检索/, '零模型这条路要说出来')
  assert.match(seq[8], /关系 1 条/, '关系 = 这一份包里带了几条关系证据')
  assert.match(seq[10], /固定 1/, '固定 = 被固定、从三层移出进了固定区的篇数')
  assert.match(seq[12], /^变更$/, '变更 = Git 变更关联的开关（默认关：只写「变更」，不带数字）')
  assert.match(seq[14], /入包 1/, '入包 = 三层条目数（固定区不算）')

  assert.equal(seq.filter((s) => s === '·').length, 5, '组内中点：每组 n 格配 n-1 个')
  assert.equal(seq.filter((s) => s === '|').length, 2, '组间竖线：三组两根')
  assert.equal(byClass(nodes, 'knit-pipearrow').length, 0, '流程箭头已整体删除')
  assert.ok(!/[↓→←↑]/.test(textOf(pipe[0])), `状态摘要里不许再出现箭头：${textOf(pipe[0])}`)
  for (const node of flattenUnder(pipe[0])) {
    assert.ok(!/^(svg|path|use|img|i)$/.test(String(node.type)), `不许加图标：${String(node.type)}`)
  }
  for (const banned of ['%', '分数', '索引', '缓存', '命中率', '置信']) {
    assert.ok(!textOf(pipe[0]).includes(banned), `状态摘要不许出现「${banned}」：${textOf(pipe[0])}`)
  }
})

test('v0.21.x/v0.23.1 工具栏：排序 ｜ 竖线 ｜ 三档类型 ｜ [检索模式 + 搜索框] 右对齐容器', async () => {
  const { nodes: first, renderAgain } = await mountWithPayload(v021Payload())
  let nodes = first

  const bar = byExactClass(nodes, 'knit-bar')
  assert.equal(bar.length, 1, '工具栏恰好一个')
  const directOf = (node) => {
    const out = []
    const push = (n) => {
      if (!n || typeof n !== 'object') return
      if (Array.isArray(n)) { n.forEach(push); return }
      const type = n.type
      if (type && typeof type === 'object' && typeof type.type === 'function') { push(type.type(n.props)); return }
      if (typeof type === 'function') { push(type(n.props)); return }
      out.push(String((n.props && n.props.className) || ''))
    }
    ;(node.children || []).forEach(push)
    return out
  }
  const under = flattenUnder(bar[0]).slice(1)
  const cls = under.map((n) => String(n.props.className || ''))
  const at = (name) => cls.findIndex((c) => c === name)

  for (const name of ['knit-seg', 'knit-types', 'knit-bar-right', 'knit-searchwrap']) {
    assert.ok(at(name) >= 0, `工具栏里必须有 ${name}：${cls.join(' / ')}`)
  }
  assert.ok(at('knit-seg') < at('knit-types'), '排序组在类型组左边，而且紧邻（中间没有竖线）')
  assert.ok(at('knit-types') < at('knit-bar-right'), '右对齐容器排在类型组右边')
  assert.equal(directOf(bar[0]).at(-1), 'knit-bar-right',
    '右对齐容器是工具栏里最后一个直接子节点（工具栏尾部）')
  assert.equal(byClass(nodes, 'knit-bar-sep').length, 0, '工具栏里没有任何竖线了')
  const rightBox = byExactClass(nodes, 'knit-bar-right')[0]
  const inRight = flattenUnder(rightBox)
  assert.equal(byClass(inRight, 'knit-searchwrap').length, 1, '搜索框仍在右对齐容器里（靠右）')
  assert.equal(byClass(inRight, 'knit-retmode-btn').length, 0,
    '第二行里**没有**检索方式控件了（连旧类名都不许出现）')
  assert.equal(byClass(inRight, 'knit-pipe-method').length, 0,
    '状态行那个可点状态格也不许混进工具栏第二行')
  assert.equal(byClass(under, 'knit-retseg').length, 0,
    '左端不再有检索模式那一组（.knit-retseg 只剩配置区在用）')
  assert.equal(byExactClass(nodes, 'knit-bar-sep').length, 0, '连装饰用的竖线节点也不存在')

  assert.deepEqual(byClass(under, 'knit-seg-btn').map(textOf), ['相关', '最新'])
  assert.deepEqual(byClass(under, 'knit-type-btn').map(textOf), ['文档', '代码', '媒体', '变更'],
    'v0.26.x：「全部」仍然删除 ⇒ 文档 / 代码 / 媒体 / 变更四档')
  assert.equal(byClass(under, 'knit-retmode-btn').length + byClass(under, 'knit-pipe-method').length, 0,
    'v0.24：第二行只有排序 / 类型 / 搜索三样，检索方式不在这里')
  for (const node of under) {
    assert.ok(!/^(svg|path|use|img|i)$/.test(String(node.type)), `不许加图标：${String(node.type)}`)
  }

  const input = () => byClass(nodes, 'knit-filter')[0]
  const activeText = (name) => textOf(byClass(nodes, name).find((n) => String(n.props.className).includes('active')))
  input().props.onChange({ target: { value: '排序' } })
  nodes = await renderAgain()
  assert.equal(input().props.value, '排序', '搜索词落在输入框上')

  byClass(nodes, 'knit-type-btn').find((b) => textOf(b) === '代码').props.onClick()
  nodes = await renderAgain()
  assert.equal(input().props.value, '排序', '切类型不许重置搜索词')
  assert.equal(activeText('knit-seg-btn'), '相关', '切类型不许改排序')

  byClass(nodes, 'knit-seg-btn').find((b) => textOf(b) === '最新').props.onClick()
  nodes = await renderAgain()
  assert.equal(activeText('knit-type-btn'), '代码', '切排序不许改类型 ⇒ 看到的就是「最新的代码」')
  assert.equal(input().props.value, '排序', '切排序也不许重置搜索词')

  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const rule = (sel) => {
    const m = source.match(new RegExp(`\\.${sel}\\{([^}]*)\\}`))
    assert.ok(m, `必须有 .${sel} 这条规则`)
    return m[1]
  }
  const rule2 = (sel) => {
    const m = source.match(new RegExp(`\\.${sel}[^{]*\\{([^}]*)\\}`))
    assert.ok(m, `必须有 .${sel} 这条规则`)
    return m[1]
  }
  const wrapCss = rule('knit-searchwrap')
  assert.match(wrapCss, /flex:1 1 180px/, '搜索框：基础宽 180px，可长可缩')
  assert.match(wrapCss, /max-width:240px/, '搜索框封顶 240px（常规面板 180–240px）')
  assert.match(wrapCss, /min-width:0/, '面板窄了先缩搜索框')
  assert.ok(!/margin-left:auto/.test(wrapCss),
    'v0.23.1：margin-left:auto 已移交右对齐容器 —— 搜索框自己不再贴右')
  const rightCss = rule('knit-bar-right')
  assert.match(rightCss, /margin-left:auto/, '右对齐容器承担 margin-left:auto')
  assert.match(rightCss, /min-width:0/, '容器也要能缩，否则里面那项缩不动')
  const wrapCss2 = rule('knit-pipe-method-wrap')
  assert.match(wrapCss2, /position:relative/, '状态格自己的定位上下文（菜单相对它弹）')
  assert.match(wrapCss2, /flex:none/, '状态格不参与伸缩')
  const filter = rule('knit-filter')
  assert.match(filter, /flex:1 1 auto/, '输入框吃掉搜索框容器里剩下的宽度')
  assert.match(filter, /min-width:0/, '输入框也要能缩')
  assert.match(rule('knit-seg'), /flex:none/, '排序组不被挤')
  assert.match(rule('knit-types'), /flex:none/, '类型组不被挤')
  assert.ok(!/\.knit-types\{[^}]*padding/.test(source), '类型组不再自带左右内边距（.knit-bar 统一给）')
  assert.ok(!/\.knit-bar-sep\{/.test(source), '竖线的 CSS 规则也整体删除了（不是留着不用）')
  const methodCss = rule('knit-pipe-method')
  const hitCss = rule('knit-hit')
  for (const [label, re] of [
    ['底 = --knit-chip-bg（三档灰底最深那档，命中段同源）', /background:var\(--knit-chip-bg/],
    ['圆角 6px（命中段同值）', /border-radius:6px/],
    ['内边距 1px 6px（命中段同值）', /padding:1px 6px/],
  ]) {
    assert.match(methodCss, re, `状态格：${label}`)
    assert.match(hitCss, re, `命中段自己也必须是这个值，否则「参考命中段」就名不副实：${label}`)
  }
  assert.match(methodCss, /color:var\(--dsw-alias-label-secondary/,
    '字色 = 次级灰（命中段的静止态同款）')
  assert.ok(!/border-bottom|border:0\.5px/.test(methodCss), '描边一根都没有（命中段也是）')
  const hoverCss = rule2('knit-pipe-method:hover')
  assert.ok(!/text-decoration/.test(hoverCss),
    '按钮自己的 hover 不许带下划线 —— 那会连右边那个箭头 › 一起划上')
  assert.match(rule2('knit-pipe-method:hover .knit-pipe-method-label'),
    /text-decoration:underline/, '下划线只划文字那一层')
  const fontOf = (css) => (css.match(/font-size:([\d.]+px)/) || [])[1]
  const lhOf = (css) => (css.match(/line-height:([\d.]+px)/) || [])[1]
  assert.equal(fontOf(methodCss), fontOf(hitCss),
    `字号必须与命中段同值（命中段 ${fontOf(hitCss)}，状态格 ${fontOf(methodCss)}）`)
  assert.equal(lhOf(methodCss), lhOf(hitCss),
    `行高必须与命中段同值（命中段 ${lhOf(hitCss)}，状态格 ${lhOf(methodCss)}）`)
  assert.match(methodCss, /font:inherit/, '字体族与字重跟随所在行（命中段同款写法：font:inherit）')
  assert.ok(!/font-weight/.test(methodCss) && !/font-weight/.test(hitCss),
    '两边都不自己定字重 —— 都跟随所在行，才不会一边 500 一边 400')
  assert.ok(!/--knit-accent/.test(methodCss), '不用品牌色（状态格不是主操作）')

  const itemCss = rule('knit-retmenu-item')
  const radiusOf = (css) => (css.match(/border-radius:(\d+)px/) || [])[1]
  assert.equal(radiusOf(itemCss), radiusOf(hitCss),
    `菜单选项圆角必须与命中段同值（命中段 ${radiusOf(hitCss)}px）`)
  const bgOf = (css) => (css.match(/background:var\((--knit-[a-z-]+)/) || [])[1]
  assert.equal(bgOf(rule2('knit-retmenu-item.active')), bgOf(hitCss),
    `菜单选中态底必须与命中段同一档（命中段 ${bgOf(hitCss)}）`)
  assert.match(rule('knit-retmenu-cfg'), /border-radius:6px/, '就地配置入口同一套圆角')
  const menuPanel = rule('knit-retmenu')
  assert.match(menuPanel, /background:var\(--dsw-alias-bg-base/,
    '面板保持阅读底色 —— 浮层必须读起来像浮层')
  assert.match(menuPanel, /border:0\.5px solid var\(--dsw-alias-border-l3/, '面板保留 l3 描边')
  assert.match(menuPanel, /box-shadow/, '面板保留阴影（与状态格区分层级）')
  const goCss = rule('knit-pipe-method-go')
  assert.match(goCss, /transform:rotate\(90deg\)/, '关闭态：› 旋转 90° ⇒ 朝下')
  const openArrow = source.match(/\.knit-pipe-method\[aria-expanded="true"\] \.knit-pipe-method-go\{([^}]*)\}/)
  assert.ok(openArrow, '必须有展开态的箭头规则')
  const fnsOf = (css) => (css.match(/transform:([^;}]+)/) || [])[1].trim().split(/\s+(?=[a-zA-Z])/)
  const matOf = (fn) => {
    const rot = fn.match(/^rotate\((-?[\d.]+)deg\)$/)
    if (rot) { const a = Number(rot[1]) * Math.PI / 180; return [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)] }
    if (fn === 'scaleX(-1)') return [-1, 0, 0, 1]
    if (fn === 'scaleY(-1)') return [1, 0, 0, -1]
    if (/^scale\(1\)$/.test(fn)) return [1, 0, 0, 1]
    throw new Error(`几何守卫不认识的 transform 函数：${fn}`)
  }
  const mul = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3],
    A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]]
  const dirOf = (css) => {
    let M = [1, 0, 0, 1]
    for (const fn of fnsOf(css).reverse()) M = mul(matOf(fn), M)
    return [Math.round(M[0]) || 0, Math.round(M[2]) || 0]   // 基础字形 › 指向 (1,0)
  }
  assert.deepEqual(dirOf(goCss), [0, 1], '关闭态：箭头朝下')
  assert.deepEqual(dirOf(openArrow[1]), [0, -1], '展开态：箭头朝上（横向翻转，不是空操作）')
  assert.match(openArrow[1], /scaleX\(-1\)/,
    '展开态是**横向翻转** scaleX(-1)（scaleY(-1) 对 › 是空操作）')
  assert.ok(!/rotate\(-90deg\)/.test(openArrow[1]),
    '不许用 rotate(-90deg) 对调角度：那是原地转 180°（风车），交互不对')
  assert.match(goCss, /transition:transform/, '翻转要有过渡（0.14s）——它是动画，不是瞬变')
  const menuCss = rule('knit-retmenu')
  assert.match(menuCss, /left:0/, 'v0.24：菜单相对状态格定位（left:0）')
  assert.match(menuCss, /top:22px/, '紧贴状态格下方')
  assert.ok(!/right:0/.test(menuCss), '不再沿用工具栏那套 right:0 / top:32px')
  for (const key of ['pipe.rank', 'pipe.rankHybrid']) {
    const values = [...source.matchAll(new RegExp(`'${key.replace('.', '\\.')}': '([^']*)'`, 'g'))].map((m) => m[1])
    assert.equal(values.length, 2, `${key} 在 ZH / EN 里各一遍，实际 ${values.length} 条`)
    for (const value of values) {
      assert.ok(value.length > 0 && !value.includes('⌄'), `${key} 不许再带 ⌄ 字形：${value}`)
    }
  }
  for (const dead of ['sem.mode.lexicalShort', 'sem.mode.hybridShort']) {
    assert.equal(source.includes(`'${dead}'`), false, `${dead} 是死键，应已删除`)
  }
})


function threeKindsResponder() {
  const now = Date.now()
  const doc = (rel, kind, extra = {}) => ({
    path: `/p/${rel}`, rel, name: rel, title: rel, kind,
    summary: kind === 'image' ? '' : '摘要', size: 500, mtimeMs: now, score: null, ...extra,
  })
  const md = [doc('a.md', 'md'), doc('b.md', 'md')]
  const code = [doc('s.ts', 'code', { language: 'typescript' })]
  const media = [doc('i.png', 'image')]
  const all = md.concat(code, media)
  const listPayload = (docs) => ({ ok: true, root: '/p', total: docs.length, mode: 'time', topic: '', kind: 'all', docs })
  return kindResponder({ doc: listPayload(md), code: listPayload(code), media: listPayload(media), all: listPayload(all) })
}

test('v0.23.1 类型档：三档各自的过滤 —— 文档档只出文档、代码档只出代码、媒体档只出媒体网格', async () => {
  installFetch(threeKindsResponder())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time'])                       // 默认文档档
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const tab = (label) => byClass(nodes, 'knit-type-btn').find((b) => textOf(b) === label)
  const rows = () => byToken(nodes, 'knit-doc').map((n) => n.props['data-knit-rel'])
  const media = () => byToken(nodes, 'knit-media-card')
  const step = async () => { nodes = render(); await harness.flush(); nodes = render() }

  assert.deepEqual(rows().sort(), ['a.md', 'b.md'], '文档档只出文档')
  assert.equal(media().length, 0, '文档档不出媒体网格')

  tab('代码').props.onClick()
  await step()
  assert.deepEqual(rows(), ['s.ts'], '代码档只出代码')
  assert.equal(byExactClass(nodes, 'knit-lang').length, 1, '代码行带语言徽章')
  assert.equal(media().length, 0, '代码档不出媒体网格')

  tab('媒体').props.onClick()
  await step()
  assert.equal(rows().length, 0, '媒体档不渲染任何文档行')
  assert.equal(media().length, 1, '媒体档渲染媒体网格')
  assert.equal(byExactClass(nodes, 'knit-media-grid').length, 1, '网格在')
})

test('v0.23.1 状态独立性：排序 / 类型 / 搜索 / 检索模式 四项互不重置（含「最新→相关」后 hybrid 仍在）', async () => {
  const payload = v021Payload()
  installSemanticFetch(payload)
  const { nodes: first, renderAgain } = await mountV023(payload, 'hybrid')
  let nodes = first

  const activeKind = () => textOf(byClass(nodes, 'knit-type-btn').find((n) => String(n.props.className).includes('active')))
  const activeSort = () => textOf(byClass(nodes, 'knit-seg-btn').find((n) => String(n.props.className).includes('active')))
  const queryValue = () => byClass(nodes, 'knit-filter')[0].props.value
  const modeLabel = () => (byExactClass(nodes, 'knit-pipe-method')[0] ? textOf(byExactClass(nodes, 'knit-pipe-method')[0]) : null)

  const modeAtStart = modeLabel()
  assert.ok(modeAtStart && modeAtStart.startsWith('BM25'), `状态格要有文案：${modeAtStart}`)
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:retrieval'), 'hybrid', '预置偏好已落盘')

  byClass(nodes, 'knit-filter')[0].props.onChange({ target: { value: '排序' } })
  nodes = await renderAgain()
  byClass(nodes, 'knit-type-btn').find((b) => textOf(b) === '代码').props.onClick()
  nodes = await renderAgain()
  assert.equal(activeKind(), '代码', '类型切到代码')
  assert.equal(queryValue(), '排序', '切类型不重置搜索词')
  assert.equal(activeSort(), '相关', '切类型不重置排序')
  assert.equal(modeLabel(), modeAtStart, '切类型不重置检索模式')

  byClass(nodes, 'knit-seg-btn').find((b) => textOf(b) === '最新').props.onClick()
  nodes = await renderAgain()
  assert.equal(activeSort(), '最新', '排序切到最新')
  assert.equal(activeKind(), '代码', '切排序不重置类型')
  assert.equal(queryValue(), '排序', '切排序不重置搜索词')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:retrieval'), 'hybrid',
    '只隐藏、不重置：偏好仍在盘上')

  byClass(nodes, 'knit-seg-btn').find((b) => textOf(b) === '相关').props.onClick()
  nodes = await renderAgain()
  assert.equal(modeLabel(), modeAtStart, '「最新 → 相关」之后词法/混合偏好仍在（格子写的东西没变）')
  assert.equal(activeKind(), '代码', '来回切排序，类型仍是代码')
  assert.equal(queryValue(), '排序', '来回切排序，搜索词仍在')

  byExactClass(nodes, 'knit-pipe-method')[0].props.onClick()
  nodes = await renderAgain()
  byClass(nodes, 'knit-retmenu-item')[0].props.onClick()      // 选「词法检索」
  nodes = await renderAgain()
  assert.equal(modeLabel(), modeAtStart, '切检索模式不重置其它三项；格子仍如实写实际生效的模式')
  assert.equal(activeSort(), '相关', '切检索模式不重置排序')
  assert.equal(activeKind(), '代码', '切检索模式不重置类型')
  assert.equal(queryValue(), '排序', '切检索模式不重置搜索词')
})

test('v0.21.x 开关「使用情况」不许把检索状态摘要顶下去（摘要紧贴工具栏，观察层在它下面）', async () => {
  const direct = (root) => {
    const out = []
    const push = (n) => {
      if (!n || typeof n !== 'object') return
      if (Array.isArray(n)) { n.forEach(push); return }
      const type = n.type
      if (type && typeof type === 'object' && typeof type.type === 'function') { push(type.type(n.props)); return }
      if (typeof type === 'function') { push(type(n.props)); return }
      out.push(String((n.props && n.props.className) || ''))
    }
    ;(root.children || []).forEach(push)
    return out
  }
  const { nodes: first, renderAgain } = await mountWithPayload(v021Payload())
  let nodes = first
  const rootOf = (list) => byExactClass(list, 'knit-root')[0]

  const orderOff = direct(rootOf(nodes))
  const pipeOff = orderOff.indexOf('knit-pipe')
  assert.ok(pipeOff > 0, `状态摘要必须在（相关序）: ${orderOff.join(' / ')}`)
  assert.equal(orderOff[pipeOff - 1], 'knit-bar', '摘要的前一个兄弟就是工具栏 —— 它钉在工具栏下面')
  assert.ok(!orderOff.some((c) => c === 'knit-usage'), '关着的时候观察层一个节点都没有')

  const toggle = byExactClass(nodes, 'knit-btn').find((node) => textOf(node) === '使用情况')
  assert.ok(toggle, '头部必须有「使用情况」按钮')
  toggle.props.onClick()
  nodes = await renderAgain()

  const orderOn = direct(rootOf(nodes))
  assert.ok(orderOn.includes('knit-usage'), '打开后有观察层')
  assert.equal(orderOn.indexOf('knit-pipe'), pipeOff, '开关前后摘要的位置一模一样（不许被顶下去）')
  assert.equal(orderOn[pipeOff - 1], 'knit-bar', '打开后它仍紧贴工具栏')
  assert.ok(orderOn.indexOf('knit-usage') > pipeOff, '观察层排在摘要下面，不是上面')
})

test('v0.21 证据：默认一个节点都不渲染，点开「为什么」才有；最多 3 条 + 共 N 条', async () => {
  const relations = [
    { type: 'references', dir: 'in', other: 'AGENTS.md', line: 83 },
    { type: 'imports', dir: 'out', other: 'src/x.js', line: 22 },
    { type: 'tests', dir: 'out', other: 'a.test.mjs' },
    { type: 'documents', dir: 'in', other: 'PRD.md', line: 10 },
  ]
  const { nodes, renderAgain } = await mountWithPayload(v021Payload({ relations, relationsTotal: 6 }))
  assert.equal(byExactClass(nodes, 'knit-rellist').length, 0, '默认视图一个字节都不变')
  const why = byClass(nodes, 'knit-why')
  assert.equal(why.length, 1)
  assert.equal(why[0].type, 'button', '有关系可看时，「为什么」就是那个开关')
  assert.equal(why[0].props['aria-expanded'], 'false')
  assert.match(textOf(why[0]), /标题命中 排序/, '开关上的文本一个字节都没变')

  why[0].props.onClick({ stopPropagation() {} })
  const after = await renderAgain()
  const list = byExactClass(after, 'knit-rellist')
  assert.equal(list.length, 1, '点开才有')
  assert.equal(byClass(after, 'knit-relrow').length, 3, '每项最多投影 3 条（预算是硬的）')
  const txt = textOf(list[0])
  assert.match(txt, /引用/)
  assert.match(txt, /← AGENTS\.md/, 'in 边的方向与对方都如实写出来')
  assert.match(txt, /第 83 行/)
  assert.match(txt, /共 6 条关系/, '被截断时必须说出总数，不然就是「我以为这就是全部」')
  assert.ok(!txt.includes('PRD.md'), '第 4 条按优先级被截掉了')
  const algoRow = byToken(after, 'knit-doc').find((r) => r.props['data-knit-rel'] === 'docs/algo.md')
  assert.equal(
    classesUnder(algoRow).filter((c) => c.split(/\s+/).includes('knit-subrow')).length, 1,
    '证据挂在行容器**之外**：这一行的 metadata / 操作行仍然只有一条',
  )
  for (const sub of byExactClass(after, 'knit-subrow')) {
    assert.ok(
      !classesUnder(sub).some((c) => c.split(/\s+/).includes('knit-rellist')),
      '关系证据挂在证据行**之外**（展开不能把那一行撑高）',
    )
  }
  assert.ok(textOf(byClass(after, 'knit-why')[0]).includes('标题命中'), '理由那一行仍是原文')

  byClass(after, 'knit-why')[0].props.onClick({ stopPropagation() {} })
  const closed = await renderAgain()
  assert.equal(byExactClass(closed, 'knit-rellist').length, 0, '再点一次收起来')
})

test('v0.21.x 行级证据是向下延展：入场补间播完要注销，不许把行高钉死（否则证据压在下一行上面）', async () => {
  const { exports } = loadClientModule()
  const { settleEnterAnim } = exports.__test
  assert.equal(typeof settleEnterAnim, 'function', '收尾必须是一个可测的函数，不是内联箭头')

  const el = { style: { height: '88px', overflow: 'hidden' } }
  const called = []
  settleEnterAnim(el, { cancel: () => called.push('cancel') })
  assert.deepEqual(called, ['cancel'], '必须注销补间 —— 只清内联样式等于把行高钉在入场那一刻')
  assert.equal(el.style.height, '', '内联高度也要清')
  assert.equal(el.style.overflow, '', '内联裁切也要清')

  settleEnterAnim({ style: {} }, {})
  settleEnterAnim(null, null)
  const bad = { style: { height: '10px' } }
  settleEnterAnim(bad, { cancel: () => { throw new Error('cancel 抛错') } })
  assert.equal(bad.style.height, '', 'cancel 抛错也必须把内联样式清掉')

  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  assert.match(source, /const settle = \(\) => settleEnterAnim\(el, anim\)/, 'DocRow 的入场收尾必须走这一条')
  assert.ok(
    !/done\.then\(\(\) => \{ el\.style\.height/.test(source),
    '不许退回「补间播完只清 el.style」的老写法',
  )
})

test('v0.21 平铺列表：一个 v0.21 节点都不多（时间序 / 媒体档逐字不变）', async () => {
  const flat = v021Payload()
  delete flat.context
  const { nodes } = await mountWithPayload(flat)
  for (const cls of ['knit-prov', 'knit-rowacts', 'knit-act', 'knit-pipe', 'knit-excl', 'knit-rellist', 'knit-num']) {
    assert.equal(byClass(nodes, cls).length, 0, `平铺列表不该出现 ${cls}`)
  }
})

test('镜像常量：客户端的 REL_MAX 必须等于宿主的面板投影上限', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const host = readFileSync(fileURLToPath(new URL('../src/host/relations.js', import.meta.url)), 'utf8')
  const hostMax = Number((host.match(/MAX_RELATIONS_PER_ITEM\s*=\s*(\d+)/) || [])[1])
  assert.equal(hostMax, 3, '宿主的面板投影上限')
  assert.equal(
    loadClientModule().exports.__test.REL_MAX, hostMax,
    '客户端镜像必须与宿主一致 —— 否则「共 N 条关系」那句话会撒谎',
  )
})



function v023Payload(semantic, options = {}) {
  const base = v021Payload(options)
  return semantic === undefined ? base : { ...base, semantic }
}

function installSemanticFetch(payload, postReply = { ok: true, available: true, reason: null }) {
  const calls = []
  const posts = []
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url)
    calls.push(target)
    if (target.includes('/api/semantic') && String(init.method || 'GET').toUpperCase() === 'POST') {
      posts.push(JSON.parse(init.body))
      return { json: async () => postReply }
    }
    if (target.includes('/api/links')) {
      return { json: async () => ({ ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }) }
    }
    return { json: async () => payload }
  }
  return { calls, posts }
}

async function mountV023(payload, pref, sort = 'relevance') {
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  if (pref) globalThis.window.localStorage.setItem('dsh-knit:retrieval', pref)
  harness.seed(['', sort])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  return { nodes, render, renderAgain: async () => { nodes = render(); await harness.flush(); return render() } }
}

function allText(nodes) {
  const root = byExactClass(nodes, 'knit-root')[0]
  return flattenUnder(root).map(textOf).join(' | ')
}

test('v0.24：默认词法 —— 状态行那格可点（BM25 检索 + ›），未配 provider 也在', async () => {
  const { nodes } = await mountWithPayload(v021Payload())
  const btns = byExactClass(nodes, 'knit-pipe-method')
  assert.equal(btns.length, 1, '未配 provider 时这一格**也在**（没有设置页 ⇒ 藏起来就永远打不开）')
  assert.equal(textOf(btns[0]), 'BM25 检索›', '状态文案 + 一个装饰箭头 ›')
  assert.equal(byExactClass(flattenUnder(byExactClass(nodes, 'knit-pipe')[0]), 'knit-pipe-method').length, 1,
    '它必须**长在状态行里**（不是工具栏第二行）')
  assert.equal(btns[0].props['aria-haspopup'], 'true')
  assert.equal(btns[0].props['aria-expanded'], false, '默认收起')
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, '收起时菜单一个节点都不产生（不是 display:none）')
  assert.equal(byExactClass(nodes, 'knit-retnote').length, 0, '词法模式：一句说明都不产生')
  assert.equal(byExactClass(nodes, 'knit-semcfg').length, 0, '词法模式：配置区不出现')
  const text = allText(nodes)
  assert.ok(!text.includes('语义候选'), `词法模式不许出现语义候选的计数：${text}`)
  assert.ok(text.includes('BM25 检索'), '摘要里那格仍然如实写着词法检索')
})

test('v0.24：状态行那格是**真 button**，菜单相对它弹出（不在工具栏那套定位上）', async () => {
  const { nodes: first, render } = await mountV023(v021Payload())
  let nodes = first
  const cell = byExactClass(nodes, 'knit-pipe-method')[0]
  assert.equal(String(cell.type), 'button', '是真 button，不是可点的 span')
  const labelNode = byExactClass(flattenUnder(cell), 'knit-pipe-method-label')[0]
  const arrowNode = byExactClass(flattenUnder(cell), 'knit-pipe-method-go')[0]
  assert.ok(labelNode && arrowNode, '文字那一层与箭头都在')
  assert.equal(textOf(labelNode), 'BM25 检索', '文字层只包文字（不含箭头）')
  assert.ok(!(labelNode.children || []).includes(arrowNode),
    '箭头**不在**文字层里 —— 否则悬停下划线会把它也划上')
  assert.equal(arrowNode.props['aria-hidden'], 'true',
    '箭头是装饰：必须 aria-hidden（否则读屏会单独念出一个 ›）')
  assert.ok(String(cell.props['aria-haspopup'] || '').length > 0,
    '按钮要声明 aria-haspopup（这个格子的可见名之外，还得说明它开的是菜单）')
  assert.equal(cell.props['aria-haspopup'], 'true')
  assert.equal(cell.props['aria-expanded'], false, '默认收起')
  assert.ok(String(cell.props.title || '').length > 0, '可访问名（整句话）由 title 承担')
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, '收起时菜单一个节点都不产生')

  cell.props.onClick()
  nodes = render()
  const wrap = byExactClass(nodes, 'knit-pipe-method-wrap')[0]
  assert.equal(byExactClass(flattenUnder(wrap), 'knit-retmenu').length, 1,
    '菜单挂在**状态格自己的容器**里（这样菜单才相对它定位，而不是工具栏的 right:0/top:32px）')
  assert.equal(byExactClass(flattenUnder(byExactClass(nodes, 'knit-bar')[0]), 'knit-retmenu').length, 0,
    '工具栏第二行里不许有菜单')
  assert.equal(byExactClass(nodes, 'knit-pipe-method')[0].props['aria-expanded'], true, '展开态跟着走')
  assert.equal(byClass(nodes, 'knit-retmenu-item').length, 2, '两个选项照旧')
})

test('v0.23 Phase A：切到「混合」—— 偏好落盘，且下一次取数带上 retrieval=hybrid', async () => {
  const payload = v021Payload()
  const { calls } = installSemanticFetch(payload)
  const { nodes: first, render, renderAgain } = await mountV023(payload)
  let nodes = first
  assert.ok(calls.every((url) => !url.includes('retrieval=hybrid')),
    `默认取数必须是词法：${calls.join(' | ')}`)
  assert.ok(calls.some((url) => url.includes('retrieval=lexical')),
    `默认取数要把词法**显式**带上（宿主据此完全不碰 provider）：${calls.join(' | ')}`)

  byExactClass(nodes, 'knit-pipe-method')[0].props.onClick()
  nodes = render()
  const items = byClass(nodes, 'knit-retmenu-item')
  assert.equal(items.length, 2, '菜单里两个选项')
  assert.deepEqual(items.map((b) => b.props['aria-checked']), [true, false], '选中态跟着当前模式走（默认词法）')
  const itemText = (node) => flattenUnder(node).map(textOf).join(' ')
  assert.ok(itemText(items[0]).includes('词法检索') && itemText(items[0]).includes('默认模式'),
    `选项一：词法检索 + 副文案：${itemText(items[0])}`)
  assert.ok(itemText(items[1]).includes('混合检索') && itemText(items[1]).includes('provider'),
    `选项二：混合检索 + 副文案：${itemText(items[1])}`)
  await items.find((b) => itemText(b).includes('混合检索')).props.onClick()
  nodes = await renderAgain()
  await harness.flush()
  nodes = render()
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, '选完就收起菜单')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:retrieval'), 'hybrid', '偏好应被记住')
  assert.ok(calls.some((url) => url.includes('retrieval=hybrid')),
    `切到混合后必须带上 retrieval=hybrid：${calls.join(' | ')}`)
})

test('v0.23 Phase A：混合真的在跑时 —— 摘要那一格改口径并多一格「语义候选 N 条」', async () => {
  const payload = v023Payload({
    mode: 'hybrid', requested: 'hybrid', available: true, reason: null, candidates: 3,
    provider: { kind: 'ollama', base: 'http://127.0.0.1:11434', model: 'nomic-embed-text' },
  }, { relations: [{ type: 'references', dir: 'out', other: 'docs/b.md', line: 7 }] })
  installSemanticFetch(payload)
  const { nodes } = await mountV023(payload, 'hybrid')
  const pipe = byExactClass(nodes, 'knit-pipe')
  assert.equal(pipe.length, 1)
  const seq = flattenUnder(pipe[0]).slice(1).map(textOf)
  assert.ok(seq.includes('BM25 + 语义补充›'), `实际生效的是混合，摘要就必须这么说：${seq.join(' / ')}`)
  assert.ok(!seq.includes('BM25 检索›'), '不许在混合真的在跑时还写「词法检索」')
  assert.ok(seq.includes('语义候选 3 条'), `可用时要如实给候选数：${seq.join(' / ')}`)
  assert.equal(seq.filter((t) => t === '·').length, 6, '语义那一格进第二组、再算上「变更」那一格 ⇒ 组内中点 6')
  assert.equal(byExactClass(nodes, 'knit-retnote').length, 0, '混合在跑：没有「不可用」说明')
  assert.equal(byExactClass(nodes, 'knit-semcfg').length, 0, '混合在跑：不展开配置区')
})

test('v0.23 Phase A：选了混合但宿主回词法（no-provider）—— 如实说原因 + 就地展开最小配置区', async () => {
  const payload = v023Payload({
    mode: 'lexical', requested: 'hybrid', available: false, reason: 'no-provider', candidates: 0, provider: null,
  })
  const { calls, posts } = installSemanticFetch(payload)
  const { nodes: first, renderAgain } = await mountV023(payload, 'hybrid')
  let nodes = first

  const note = byExactClass(nodes, 'knit-retnote')
  assert.equal(note.length, 1, '不可用时必须有一行事实说明（不是每条结果里的噪声）')
  assert.match(textOf(note[0]), /还没有配置 provider/, `原因要来自宿主的码：${textOf(note[0])}`)
  assert.ok(allText(nodes).includes('BM25 检索'), '没生效就还写词法')

  byExactClass(nodes, 'knit-pipe-method')[0].props.onClick()
  nodes = await renderAgain()
  assert.equal(textOf(byClass(nodes, 'knit-retmenu-note')[0]), '未配置 provider —— 混合还没生效。',
    '状态行如实写（不美化、不说成可用）')
  const entry = byClass(nodes, 'knit-retmenu-cfg')
  assert.equal(entry.length, 1, '未配 provider 时必须给「配置语义 provider…」入口')
  assert.match(textOf(entry[0]), /配置语义 provider/)
  const focused = []
  const hadDocument = 'document' in globalThis
  const prevDocument = globalThis.document
  globalThis.document = {
    getElementById: () => ({ id: 'knit-style' }),
    querySelector: (sel) => ({ focus: () => focused.push(sel) }),
  }
  try {
    entry[0].props.onClick()
    nodes = await renderAgain()
  } finally {
    if (hadDocument) globalThis.document = prevDocument
    else delete globalThis.document
  }
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, '点入口会收起菜单')
  assert.deepEqual(focused, ['.knit-semcfg-input'], '配置区一展开就把焦点送进第一个输入框')

  const cfg = byExactClass(nodes, 'knit-semcfg')
  assert.equal(cfg.length, 1, '点过入口后就地展开一行最小配置区')
  assert.deepEqual(byClass(flattenUnder(cfg[0]), 'knit-retseg-btn').map(textOf), ['Ollama（本地）', 'OpenAI 兼容'])
  const inputs = byClass(flattenUnder(cfg[0]), 'knit-semcfg-input')
  assert.equal(inputs.length, 2, 'base + model 两个输入框')
  assert.ok(byClass(flattenUnder(cfg[0]), 'knit-btn').map(textOf).includes('保存并测试'), '写路由只此一个按钮')
  assert.match(textOf(byClass(flattenUnder(cfg[0]), 'knit-semcfg-note')[0]), /填上服务地址后/,
    '空地址时给中性提示，不许说「不离开这台机器」也不许说「会发送到 —」')

  inputs[0].props.onChange({ target: { value: 'http://127.0.0.1:11434' } })
  nodes = await renderAgain()
  let cfgNow = byExactClass(nodes, 'knit-semcfg')[0]
  assert.match(textOf(byClass(flattenUnder(cfgNow), 'knit-semcfg-note')[0]), /本地服务：内容不离开这台机器/,
    '回环地址才敢说不离开本机')

  await byClass(flattenUnder(cfgNow), 'knit-retseg-btn').find((b) => textOf(b) === 'OpenAI 兼容').props.onClick()
  nodes = await renderAgain()
  cfgNow = byExactClass(nodes, 'knit-semcfg')[0]
  byClass(flattenUnder(cfgNow), 'knit-semcfg-input')[0].props.onChange({ target: { value: 'https://embed.example.com' } })
  nodes = await renderAgain()
  cfgNow = byExactClass(nodes, 'knit-semcfg')[0]
  assert.match(textOf(byClass(flattenUnder(cfgNow), 'knit-semcfg-note')[0]), /内容会发送到你配置的服务 https:\/\/embed\.example\.com/,
    '远程 provider 必须披露内容去向')

  await byClass(flattenUnder(cfgNow), 'knit-btn').find((b) => textOf(b) === '保存并测试').props.onClick()
  await harness.flush()
  assert.equal(posts.length, 1, '保存只发一次 POST')
  assert.deepEqual(posts[0], { kind: 'openai-compatible', base: 'https://embed.example.com', model: '' })
  assert.ok(calls.some((url) => url.includes('/api/semantic')), '写路由是 /knit/api/semantic')
})

test('v0.23 Phase A：老宿主（响应里没有 semantic 字段）—— 说清是宿主不支持，且不展开配置区', async () => {
  const payload = v023Payload(undefined)
  installSemanticFetch(payload)
  const { nodes } = await mountV023(payload, 'hybrid')
  const note = byExactClass(nodes, 'knit-retnote')
  assert.equal(note.length, 1)
  assert.match(textOf(note[0]), /当前宿主版本不支持/, '缺字段要说成宿主的问题，别让用户去配一个用不上的 provider')
  assert.equal(byExactClass(nodes, 'knit-semcfg').length, 0, '宿主不支持时不给配置区（配了也没用）')
})

test('v0.23 Phase A：宿主缺 semantic 字段时不崩、也不改变默认词法的界面（静默降级）', async () => {
  const { nodes } = await mountWithPayload(v023Payload(undefined))
  assert.equal(byExactClass(nodes, 'knit-retnote').length, 0, '词法模式：老宿主也不产生说明行')
  assert.equal(byExactClass(nodes, 'knit-pipe').length, 1, '状态摘要照旧')
  assert.ok(allText(nodes).includes('BM25 检索'), '默认词法的呈现一个字不变')
})

test('v0.23（2026-10-11）：切到「最新」—— 搜索框右端那个下拉**整块不存在**（不是禁用、也不是 display:none）', async () => {
  const payload = v023Payload({
    mode: 'lexical', requested: 'lexical', available: null, reason: null, candidates: 0, provider: null,
  })
  const timePayload = { ...payload, mode: 'time' }
  const { calls } = installSemanticFetch(timePayload)
  const { nodes: first, renderAgain } = await mountV023(timePayload, 'hybrid', 'time')
  let nodes = first

  assert.equal(byExactClass(nodes, 'knit-pipe-method-wrap').length, 0, '时间序 ⇒ 状态行整行不出现，那一格自然也没有')
  assert.equal(byExactClass(nodes, 'knit-pipe-method').length, 0, '「不存在」要真不存在（拿 display:none 冒充是空转的绿灯）')
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, '菜单更不该有')
  assert.equal(byExactClass(nodes, 'knit-searchwrap').length, 1, '搜索框还在（它自己占满，不留空位）')
  assert.equal(byClass(nodes, 'knit-filter').length, 1)
  assert.ok(calls.length > 0, '时间序也要取数')
  assert.ok(calls.every((url) => !url.includes('retrieval=hybrid')), `最新档不许白问混合：${calls.join(' | ')}`)
  assert.ok(calls.every((url) => url.includes('retrieval=lexical')), `最新档带的是词法：${calls.join(' | ')}`)

  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:retrieval'), 'hybrid',
    '切到「最新」只隐藏控件，已存偏好不许被重置')

  const relevancePayload = { ...payload, mode: 'relevance' }
  installSemanticFetch(relevancePayload)
  const back = await mountV023(relevancePayload, 'hybrid', 'relevance')
  assert.equal(byExactClass(back.nodes, 'knit-pipe-method').length, 1, '回到相关档，那一格自己出现')
  assert.equal(byExactClass(back.nodes, 'knit-searchwrap').length, 1, '搜索框还在第二行')
})

test('v0.23（2026-10-11）：宿主回一个客户端不认识的 reason 码 —— 降级成「原因未知」，不许漏出裸键名', async () => {
  const payload = v023Payload({
    mode: 'lexical', requested: 'hybrid', available: false, reason: 'weird-code', candidates: 0, provider: null,
  })
  installSemanticFetch(payload)
  const { nodes: first, renderAgain } = await mountV023(payload, 'hybrid')
  let nodes = first
  byExactClass(nodes, 'knit-pipe-method')[0].props.onClick()
  nodes = await renderAgain()

  const note = textOf(byClass(nodes, 'knit-retmenu-note')[0])
  assert.match(note, /原因未知/, `未知码必须说「原因未知」：${note}`)
  assert.match(textOf(byExactClass(nodes, 'knit-retnote')[0]), /原因未知/, '事实行同一口径')
  const text = allText(nodes)
  for (const bad of ['sem.reason.', 'why.', 'undefined']) {
    assert.ok(!text.includes(bad), `不许把裸键名或空值渲染出来（${bad}）：${text}`)
  }
})

test('v0.23（2026-10-11）：菜单的键盘关闭 —— Esc 收起菜单、不改当前模式，且 aria-expanded 跟着走', async () => {
  const payload = v023Payload({
    mode: 'lexical', requested: 'lexical', available: null, reason: null, candidates: 0, provider: null,
  })
  installSemanticFetch(payload)
  const { nodes: first, renderAgain } = await mountV023(payload, 'lexical')
  let nodes = first
  const btn = () => byExactClass(nodes, 'knit-pipe-method')[0]
  assert.equal(btn().props['aria-expanded'], false, '收起时 aria-expanded=false')
  btn().props.onClick()
  nodes = await renderAgain()
  assert.equal(btn().props['aria-expanded'], true, '开着时 aria-expanded=true（读屏据此播报）')
  assert.equal(byExactClass(nodes, 'knit-retmenu').length, 1)

  btn().props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  nodes = await renderAgain()
  assert.equal(byClass(nodes, 'knit-retmenu').length, 0, 'Esc 收起菜单')
  assert.equal(btn().props['aria-expanded'], false, 'aria-expanded 跟着回到 false')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:retrieval') || 'lexical', 'lexical',
    'Esc 只关菜单，不改检索模式')
})


function changesPayloadFixture(options = {}) {
  const {
    available = true, reason = null, filesTotal = 3, linksTotal = 1,
    links = [{
      target: 'test/semantic.test.mjs', kind: 'code', source: 'test',
      title: 'semantic.test.mjs', summary: '摘要 semantic.test.mjs', mtimeMs: Date.now(),
      evidence: [
        { origin: 'src/host/semantic.js', type: 'tests', dir: 'out', line: null },
        { origin: 'src/host/semantic.js', type: 'imports', dir: 'in', line: 30 },
      ],
      evidenceTotal: 2, types: ['imports', 'tests'],
    }],
    unresolved = [], outOfScope = [],
  } = options
  return {
    ok: true, mode: 'changes',
    git: { available, reason, filesTotal, truncated: false, files: [{ rel: 'src/host/semantic.js', kinds: ['unstaged'] }] },
    links, linksTotal, unresolved, outOfScope,
  }
}

function installBoth(payload, changes) {
  return installFetch((url) => (url.includes('/api/links')
    ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
    : (url.includes('/api/changes') ? changes : payload)))
}

test('v0.25：列表请求**一个变更参数都不带** —— 独立接口之前，recent 上不该有它的痕迹', async () => {
  const { calls } = installBoth(v021Payload(), changesPayloadFixture())
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance', 'doc'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.ok(calls.every((u) => !u.includes('changes=1')), `recent 上不许再带这个参数：${calls.join(' ')}`)
  assert.ok(!calls.some((u) => u.includes('/api/changes')), `默认关：连这条请求都不发：${calls.join(' ')}`)
  const chip = byExactClass(nodes, 'knit-pipe-changes')
  assert.equal(chip.length, 1, '开关那一格**关着也出现**（藏起来用户就永远打不开这个功能）')
  assert.equal(chip[0].props['aria-pressed'], 'false')
  assert.equal(textOf(chip[0]), '变更')
  assert.ok(!byExactClass(nodes, 'knit-tiername').map(textOf).includes('变更关联'), '关着时不许出现这一区')
})

test('v0.25：打开开关 ⇒ 发**独立接口**请求、偏好落盘、专用结构渲染成一区', async () => {
  let payload = v021Payload()
  let changes = changesPayloadFixture({ available: false, reason: 'not-a-repo', filesTotal: 0, links: [], linksTotal: 0 })
  const { calls } = installBoth(payload, changes)
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance', 'doc'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  byExactClass(nodes, 'knit-pipe-changes')[0].props.onClick({ stopPropagation() {} })
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  assert.ok(calls.some((u) => u.includes('/api/changes')), `打开后必须请求独立接口：${calls.join(' ')}`)
  assert.ok(calls.filter((u) => u.includes('/api/changes')).every((u) => !u.includes('changes=1')), '独立接口自己不需要那个参数')
  assert.equal(globalThis.window.localStorage.getItem('dsh-knit:changes'), '1', '偏好落盘')
  const chipOff = byExactClass(nodes, 'knit-pipe-changes')
  assert.equal(chipOff[0].props['aria-pressed'], 'true')
  assert.equal(textOf(chipOff[0]), '变更 —', '读不到时如实写「—」')
  assert.match(String(chipOff[0].props.title), /不是 Git 工作区/, '悬停要说清是哪一种失败')

  changes = changesPayloadFixture()
  const nextPayload = v021Payload()
  nextPayload.docs.push({
    path: '/p/test/semantic.test.mjs', rel: 'test/semantic.test.mjs', name: 'semantic.test.mjs',
    title: 'semantic.test.mjs', summary: '摘要 semantic.test.mjs', mtimeMs: Date.now(), score: 3,
  })
  installBoth(nextPayload, changes)
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  const titles = byExactClass(nodes, 'knit-tiername').map(textOf)
  assert.ok(titles.includes('变更关联'), `这一区必须单独成区：${titles.join(' / ')}`)
  assert.ok(titles.indexOf('变更关联') < titles.indexOf('主要上下文'), '变更关联区排在主要上下文之前')
  const provs = byExactClass(nodes, 'knit-prov').map(textOf)
  assert.ok(provs.includes('变更关联'), `来源词必须能区分出来：${provs.join(' / ')}`)
  for (const text of provs) assert.ok(!/\d|%/.test(text), `来源词里不许出现数字或百分比：${text}`)
  const numbered = byExactClass(nodes, 'knit-num').map(textOf)
  assert.equal(numbered.length, new Set(numbered).size, '编号不许重复')
  assert.ok(numbered.every((n) => /^0[1-9]$/.test(n)), `编号只给三层：${numbered.join(',')}`)
})

test('v0.25 收尾：三种状态**互相可辨** —— 没变更 / 有变更但零关联 / 读不到', async () => {
  const { KnitBody } = loadClientModule().exports.__test
  const mount = async (changes) => {
    installFetch((url) => (url.includes('/api/links')
      ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
      : (url.includes('/api/changes') ? (() => { if (changes instanceof Error) throw changes; return changes })() : v021Payload())))
    globalThis.window.localStorage.setItem('dsh-knit:changes', '0')
    harness.reset()
    harness.seed(['', 'relevance', 'doc'])
    const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
    let nodes = render()
    await harness.flush()
    nodes = render()
    await harness.flush()
    nodes = render()
    byExactClass(nodes, 'knit-pipe-changes')[0].props.onClick({ stopPropagation() {} })
    await harness.flush()
    nodes = render()
    await harness.flush()
    return render()
  }

  const clean = await mount(changesPayloadFixture({ filesTotal: 0, linksTotal: 0, links: [] }))
  let chip = byExactClass(clean, 'knit-pipe-changes')[0]
  assert.equal(textOf(chip), '变更 0', '没有变更要如实写 0（与「读不到」的「—」不同）')
  assert.match(String(chip.props.title), /0 个变更文件/, `悬停也要说清：${chip.props.title}`)
  assert.ok(!byExactClass(clean, 'knit-tiername').map(textOf).includes('变更关联'), '干净树里不出这一区（不要噪音）')

  const none = await mount(changesPayloadFixture({ filesTotal: 3, linksTotal: 0, links: [] }))
  chip = byExactClass(none, 'knit-pipe-changes')[0]
  assert.equal(textOf(chip), '变更 3')
  const titles = byExactClass(none, 'knit-tiername').map(textOf)
  assert.ok(titles.includes('变更关联'), `有变更、没关联时也要出区头：${titles.join(' / ')}`)
  const hints = byExactClass(none, 'knit-tierhint').map(textOf)
  assert.ok(hints.some((h) => /3 个变更文件/.test(h) && /没有找到关联证据/.test(h)),
    `提示句要说明「有变更但没找到」：${hints.join(' / ')}`)
  assert.equal(byClass(none, 'knit-doc').length, byClass(clean, 'knit-doc').length,
    '这一区不带行 ⇒ 列表里的行数不变')

  const noRepo = await mount(changesPayloadFixture({ available: false, reason: 'not-a-repo', filesTotal: 0, links: [], linksTotal: 0 }))
  chip = byExactClass(noRepo, 'knit-pipe-changes')[0]
  assert.equal(textOf(chip), '变更 —', '读不到必须与「0 个变更」长得不一样')
  assert.match(String(chip.props.title), /不是 Git 工作区/, `悬停要写明宿主给的原因：${chip.props.title}`)
  const noRepoTitles = byExactClass(noRepo, 'knit-tiername').map(textOf)
  assert.ok(noRepoTitles.includes('变更关联'), `读不到时也要出区头（否则用户只看到一个「—」）：${noRepoTitles.join(' / ')}`)
  const noRepoHints = byExactClass(noRepo, 'knit-tierhint').map(textOf)
  assert.ok(noRepoHints.some((h) => /读不到 Git 变更状态/.test(h) && /不是 Git 工作区/.test(h)),
    `原因要**直接写在列表里**，不能只靠悬停：${noRepoHints.join(' / ')}`)
  assert.equal(byClass(noRepo, 'knit-doc').length, byClass(clean, 'knit-doc').length, '这一区不带行')

  const broke = await mount(new Error('boom'))
  chip = byExactClass(broke, 'knit-pipe-changes')[0]
  assert.equal(textOf(chip), '变更 —', '接口失败也要落在「—」上，不许静默')
  assert.match(String(chip.props.title), /接口请求失败/, `悬停要说清是请求失败：${chip.props.title}`)
  assert.ok(byExactClass(broke, 'knit-tierhint').map(textOf).some((h) => /接口请求失败/.test(h)),
    '接口失败的原因同样要直接写在列表里')
  for (const nodes of [clean, none, noRepo, broke]) {
    assert.ok(byClass(nodes, 'knit-doc').length > 0, '三个状态都不许带坏普通列表')
    assert.ok(byExactClass(nodes, 'knit-tiername').map(textOf).some((t) => t === '主要上下文' || t === '其他相关文档'),
      'Context Pack 照旧渲染')
  }
})

test('v0.25 收尾：刚打开、第一次取数还没回来时 **不许**先写「原因未知」（那是假话）', async () => {
  installFetch((url) => (url.includes('/api/links')
    ? { ok: true, rel: 'x', incoming: [], outgoing: [], incomingTotal: 0, outgoingTotal: 0 }
    : (url.includes('/api/changes') ? changesPayloadFixture({ available: false, reason: 'not-a-repo', filesTotal: 0, links: [], linksTotal: 0 }) : v021Payload())))
  const { KnitBody } = loadClientModule().exports.__test
  globalThis.window.localStorage.setItem('dsh-knit:changes', '0')
  harness.reset()
  harness.seed(['', 'relevance', 'doc'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  byExactClass(nodes, 'knit-pipe-changes')[0].props.onClick({ stopPropagation() {} })
  nodes = render()   // ⚠️ **不等 flush**：这就是「请求还在路上」的那一帧
  const hints = byExactClass(nodes, 'knit-tierhint').map(textOf)
  assert.ok(!hints.some((h) => /原因未知/.test(h)),
    `那一帧不许给出任何原因（还没读到）：${hints.join(' / ')}`)
})

test('v0.25 收尾：变更行**不再贴理由码** —— 解释交给区标题 + 提示句 + 证据弹层', async () => {
  installBoth(v021Payload(), changesPayloadFixture())
  const { KnitBody } = loadClientModule().exports.__test
  globalThis.window.localStorage.setItem('dsh-knit:changes', '0')
  harness.reset()
  harness.seed(['', 'relevance', 'doc'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()
  byExactClass(nodes, 'knit-pipe-changes')[0].props.onClick({ stopPropagation() {} })
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  assert.ok(byExactClass(nodes, 'knit-prov').map(textOf).includes('变更关联'))
  const whyLines = byExactClass(nodes, 'knit-why').map(textOf)
  assert.ok(!whyLines.some((w) => /变更|改动/.test(w)), `变更行不该再贴理由码：${whyLines.join(' / ')}`)
  assert.ok(byExactClass(nodes, 'knit-tierhint').map(textOf).some((h) => /未提交的改动/.test(h)),
    '区头的提示句承担「为什么」')
})

test('v0.25：开关那一格复用命中段那套视觉语言（源码级守卫）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')
  assert.match(css, /\.knit-pipe-changes\{[^}]*background:var\(--knit-chip-bg/)
  assert.match(css, /\.knit-pipe-changes\{[^}]*border-radius:6px/)
  assert.match(css, /\.knit-pipe-changes\{[^}]*padding:1px 6px/)
  assert.match(css, /\.knit-pipe-changes\{[^}]*font-size:11px/)
  assert.match(css, /\.knit-pipe-changes\{[^}]*line-height:15px/)
  assert.ok(!/\.knit-pipe-changes\{[^}]*border-bottom/.test(css), '描边一根都没有（命中段也是）')
  assert.match(css, /\.knit-pipe-changes\[aria-pressed="true"\]\{color:var\(--dsw-alias-label-primary/)
})

test('v0.25：客户端源码里**不许**再把变更关联挂到列表接口上', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  assert.ok(source.includes("const CHANGES_API = '/knit/api/changes'"), '独立接口的地址要有一个真源')
  assert.ok(!source.includes('&changes=1'), '列表请求上不许再拼这个参数（整体删除，不是注释掉）')
  assert.ok(!source.includes('pack.changes'), '包上不再有这个字段（读它就是读了不存在的形状）')
})


test('查找（纯）：匹配是**字面量**、不重叠、大小写不敏感', () => {
  const { findRanges } = loadClientModule().exports.__test
  const spans = (text, query) => findRanges(text, query).map((r) => [r.start, r.end])

  assert.deepEqual(spans('Hello hello', 'HELLO'), [[0, 5], [6, 11]], '大小写不敏感')
  assert.deepEqual(spans('aaaa', 'aa'), [[0, 2], [2, 4]], '不重叠：aa 在 aaaa 里是 2 处不是 3（与 Chrome 同口径）')
  assert.deepEqual(spans('响应式文档列表', '文档'), [[3, 5]], '中文按 UTF-16 码元下标（与 slice 同一套）')

  assert.deepEqual(spans('a(b)c', '('), [[1, 2]], '( 不许当分组符号')
  assert.deepEqual(spans('axb', '.'), [], '. 不许当「任意字符」')
  assert.deepEqual(spans('a**b**c', '**'), [[1, 3], [4, 6]], '* 不许当量词（字面量：找的是两个星号本身）')
  assert.deepEqual(spans('价格 [必读]', '['), [[3, 4]], '[ 不许当字符类')
  assert.deepEqual(spans('a?b', '?'), [[1, 2]], '? 不许当可选标记')

  assert.equal(findRanges('abc', '').length, 0, '空关键词 = 不找（不是「全部命中」）')
  assert.equal(findRanges('', 'a').length, 0)
  assert.equal(findRanges(null, 'a').length, 0, '畸形输入不许抛')
  assert.equal(findRanges('abc', null).length, 0)

  for (const [text, query] of [['abcABC', 'abc'], ['文档里找文档', '文档'], ['x(1) x(1)', 'x(1)'], ['🔥🔥', '🔥']]) {
    const ranges = findRanges(text, query)
    assert.ok(ranges.length > 0, `${text} / ${query} 应该有命中`)
    for (const r of ranges) {
      assert.equal(text.slice(r.start, r.end).toLowerCase(), query.toLowerCase(), `${text} / ${query} 切出来的必须是关键词`)
    }
  }
})

test('查找（纯）：折叠后**变长**的字符退回大小写敏感 —— 宁可少匹配，也不许标错位置', () => {
  const { findRanges } = loadClientModule().exports.__test
  assert.equal('İ'.toLowerCase().length, 2, '前提：这个字符折叠后确实变长（否则这条守的是空气）')
  assert.deepEqual(findRanges('İstanbul', 'istanbul'), [], '退回大小写敏感：找不到就是找不到')
  assert.deepEqual(findRanges('İstanbul', 'İstanbul').map((r) => [r.start, r.end]), [[0, 8]], '大小写一致时仍然精确')
  assert.deepEqual(findRanges('aaİbb', 'aa').map((r) => r.start), [0], '同一串里其他命中不受影响')
})

test('查找（纯）：归一化下标 → 原文下标这座桥是准的（渲染会把换行折成空格）', () => {
  const { normalizedIndexMap } = loadClientModule().exports.__test
  assert.deepEqual(normalizedIndexMap('abc'), [0, 1, 2], '没有空白时是恒等映射')
  assert.deepEqual(normalizedIndexMap('a\n\nb'), [0, 1, 3], '一串空白折成一个空格，映射取那串的第一个字符')
  assert.deepEqual(normalizedIndexMap('  a '), [0, 2, 3])

  const normalize = (text) => text.replace(/\s+/g, ' ')
  for (const text of ['a b', 'a\n\nb', '  前后  ', '行1\n\n行2\n  行3', '一\n二', 'no-space']) {
    const flat = normalize(text)
    const map = normalizedIndexMap(text)
    assert.equal(map.length, flat.length, `${JSON.stringify(text)} 的映射长度应等于归一化长度`)
    for (let i = 0; i < flat.length; i += 1) {
      if (/\s/.test(flat[i])) assert.ok(/\s/.test(text[map[i]]), `${JSON.stringify(text)} 第 ${i} 位应是空白`)
      else assert.equal(text[map[i]], flat[i], `${JSON.stringify(text)} 第 ${i} 位对不上`)
      if (i > 0) assert.ok(map[i] > map[i - 1], `${JSON.stringify(text)} 的映射必须严格递增（切片的前提）`)
    }
  }
})

test('查找（纯）：上一个 / 下一个**环绕**，越界先夹紧，总数 0 时恒 0', () => {
  const { stepFindIndex } = loadClientModule().exports.__test
  assert.equal(stepFindIndex(0, 3, 1), 1)
  assert.equal(stepFindIndex(2, 3, 1), 0, '最后一个再按「下一个」回到第一个（与 Chrome 一致）')
  assert.equal(stepFindIndex(0, 3, -1), 2, '第一个再按「上一个」回到最后一个')
  assert.equal(stepFindIndex(0, 1, 1), 0, '只有一个时原地不动')
  assert.equal(stepFindIndex(0, 0, 1), 0, '没有命中时恒 0（不许出 NaN / -0）')
  assert.equal(stepFindIndex(9, 3, 1), 0, '下标越界（命中数变少时真会发生）先夹到末条，再环绕回 0')
})

function keyEvent(props) {
  const calls = { prevented: 0, stopped: 0 }
  const event = {
    key: '', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false,
    ...props,
    preventDefault: () => { calls.prevented += 1 },
    stopPropagation: () => { calls.stopped += 1 },
  }
  return { event, calls }
}

async function openPreviewForFind(seed = ['', 'time']) {
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(seed)
  let nodes = render()
  await harness.flush()
  nodes = render()
  byClass(nodes, 'knit-doc')[0].props.onClick()
  return { nodes: render(), render }
}

test('查找：Cmd+F 在**面板根**的捕获阶段打开查找条，且必须 preventDefault', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { nodes, render } = await openPreviewForFind()
  assert.equal(byExactClass(nodes, 'knit-findbar').length, 0, '默认不出现（不许白占一行）')

  const root = byClass(nodes, 'knit-root')[0]
  assert.equal(typeof root.props.onKeyDownCapture, 'function',
    '快捷键必须挂**捕获阶段**：焦点通常在左边列表上（↑↓ 开着预览，挂 .knit-preview 收不到事件），'
    + '而且查找开着时 Esc 要抢在列表那个「关预览」之前')
  assert.equal(root.props.onKeyDown, undefined, '不许同时挂冒泡 —— 那会让 Esc 的优先级反过来')

  const { event, calls } = keyEvent({ key: 'f', metaKey: true })
  root.props.onKeyDownCapture(event)
  const after = render()
  assert.equal(byExactClass(after, 'knit-findbar').length, 1, 'Cmd+F 应打开查找条')
  assert.equal(calls.prevented, 1, '必须 preventDefault —— 否则宿主 / 浏览器的原生查找也会一起打开')
  assert.equal(calls.stopped, 1, '必须 stopPropagation')

  const input = byClass(after, 'knit-findinput')[0]
  assert.ok(input, '应有查找输入框')
  assert.equal(input.props.value, '', '打开时是空的（不许带上一次的关键词）')

  input.props.onChange({ target: { value: '文档' } })
  const typed = render()
  assert.equal(byClass(typed, 'knit-findinput')[0].props.value, '文档', '输入受控')
  assert.deepEqual(byExactClass(typed, 'knit-findcount').map(textOf), ['无结果'],
    '命中数为 0 时必须说「无结果」；这里恒 0 是替身没有 DOM 所致，不是被测行为')
})

test('查找：Esc 先关查找条，**不许**把预览一起关掉（列表那个 Esc 要让位）', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { nodes, render } = await openPreviewForFind()
  byClass(nodes, 'knit-root')[0].props.onKeyDownCapture(keyEvent({ key: 'f', metaKey: true }).event)
  const opened = render()
  assert.equal(byExactClass(opened, 'knit-findbar').length, 1, '前提：查找开着')
  assert.equal(byExactClass(opened, 'knit-preview').length, 1, '前提：预览开着')

  const { event, calls } = keyEvent({ key: 'Escape' })
  byClass(opened, 'knit-root')[0].props.onKeyDownCapture(event)
  const closed = render()
  assert.equal(byExactClass(closed, 'knit-findbar').length, 0, 'Esc 应关掉查找条')
  assert.equal(byExactClass(closed, 'knit-preview').length, 1, '预览必须还在 —— Esc 一次只吃一层')
  assert.equal(calls.stopped, 1, '必须 stopPropagation，否则列表自己的 Esc 会把预览也关掉')
})

test('查找：媒体档不打开查找条（没有可搜的正文），也不拦快捷键', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  byClass(nodes, 'knit-media-card')
    .find((c) => String(c.props['data-knit-rel']).endsWith('.mp4')).props.onDoubleClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(nodes, 'knit-preview').length, 1, '前提：媒体预览开着')

  const { event, calls } = keyEvent({ key: 'f', metaKey: true })
  byClass(nodes, 'knit-root')[0].props.onKeyDownCapture(event)
  const after = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(after, 'knit-findbar').length, 0, '媒体档不该出现查找条')
  assert.equal(calls.prevented, 0, '不拦 —— 媒体没有可搜的正文，快捷键交回宿主 / 浏览器')
  const labels = byClass(after, 'knit-btn').map(textOf)
  assert.ok(!labels.includes('查找'), `媒体档预览头不该出现「查找」按钮（不留死按钮）：${labels.join(' / ')}`)
})

test('查找：预览头有「查找」按钮 —— 外层应用抢走 Cmd+F 时的兜底入口', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { nodes, render } = await openPreviewForFind()
  const btn = byClass(nodes, 'knit-btn').find((n) => textOf(n) === '查找')
  assert.ok(btn, `预览头应有「查找」按钮，实际按钮：${byClass(nodes, 'knit-btn').map(textOf).join(' / ')}`)
  assert.equal(byExactClass(nodes, 'knit-findbar').length, 0, '前提：查找条还没开')

  btn.props.onClick()
  const after = render()
  assert.equal(byExactClass(after, 'knit-findbar').length, 1, '点按钮应打开查找条')
  assert.ok(byClass(after, 'knit-findinput')[0], '并且输入框要在（按钮是给鼠标用户用的）')
})

test('查找：滚动**只**由显式导航触发 —— 5 秒轮询重画命中时不许把用户的视图拽回去', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')

  const at = source.indexOf('const marks = findMarksRef.current')
  assert.ok(at > 0, '应能找到「滚动到当前命中」那条 effect')
  const tail = source.slice(at, at + 700)
  const deps = tail.match(/\}, \[([^\]]*)\]\)/)
  assert.ok(deps, '那条 effect 应当有依赖数组')
  assert.equal(deps[1], 'findSeq',
    '依赖只许是 findSeq（显式导航才 +1）；加进 findCount / state.docs 之类的轮询值，'
    + '就会每 5 秒把视图拽回去一次')
})

test('查找：命中只上底色 —— 不许有 padding / border（会改行高与折行，代码预览的横带就错位了）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')

  const base = css.match(/mark\.knit-find\{([^}]*)\}/)
  assert.ok(base, '应有 mark.knit-find 的样式')
  for (const decl of (base[1].match(/\bpadding\s*:[^;}]*/g) || [])) {
    assert.equal(decl, 'padding:0', `命中只许把 padding 显式写成 0，不许给内边距：${decl}`)
  }
  for (const decl of (base[1].match(/\bborder\s*:[^;}]*/g) || [])) {
    assert.equal(decl, 'border:0', `命中只许把 border 显式写成 0，不许给宽度：${decl}`)
  }
  assert.match(base[1], /color:inherit/, '必须继承字色 —— 否则浏览器默认的 mark（黄底黑字）会漏出来')
  assert.match(base[1], /background:var\(--knit-/, '底色只吃已定义的灰阶变量，不许自造颜色')

  const current = css.match(/mark\.knit-find-current\{([^}]*)\}/)
  assert.ok(current, '应有「当前命中」的样式')
  assert.match(current[1], /background:var\(--knit-chip-bg\)/,
    '当前命中用命中段那一档灰（比普通命中深）—— 用灰阶而不是第二种颜色建立层级')
})


test('收藏（纯）：落盘的畸形值一律回空表，不许抛', () => {
  const { parseFavorites } = loadClientModule().exports.__test
  assert.deepEqual(parseFavorites(null), {})
  assert.deepEqual(parseFavorites(''), {})
  assert.deepEqual(parseFavorites('not json'), {}, '手改坏的 / 上个版本留下的：回空，不抛')
  assert.deepEqual(parseFavorites('[1,2]'), {}, '数组不是表')
  assert.deepEqual(parseFavorites('"x"'), {}, '字符串不是表')
  assert.deepEqual(parseFavorites('{"/p":["a.png","a.png","",3,"b.mp4"]}'), { '/p': ['a.png', 'b.mp4'] })
  assert.deepEqual(parseFavorites('{"/p":[]}'), {}, '空数组不占一个键')
  assert.deepEqual(parseFavorites('{"/p":"a.png"}'), {}, '值不是数组 ⇒ 丢掉整个键')
})

test('收藏（纯）：加 / 取消返回新数组，不改入参；新加的在最前', () => {
  const { toggleFavoriteList } = loadClientModule().exports.__test
  const before = ['a.png']
  const added = toggleFavoriteList(before, 'b.mp4')
  assert.deepEqual(added, ['b.mp4', 'a.png'], '新加的排最前（同一次会话里立刻可见）')
  assert.deepEqual(before, ['a.png'], '不许改入参（React 状态要新引用才会重渲染）')
  assert.deepEqual(toggleFavoriteList(added, 'a.png'), ['b.mp4'], '再点一次＝取消')
  assert.deepEqual(toggleFavoriteList(['a.png'], 'a.png'), [])
  assert.deepEqual(toggleFavoriteList(undefined, 'a.png'), ['a.png'], '没有历史时也能加')
  assert.deepEqual(toggleFavoriteList(['a.png'], ''), ['a.png'], '空 rel 不动（不许写进一个空条目）')
})

test('收藏（纯）：收藏的排最前，且两组内部**都保持原有顺序**（不是重新排序）', () => {
  const { orderFavorites } = loadClientModule().exports.__test
  const docs = [
    { rel: 'a.png' }, { rel: 'b.png' }, { rel: 'c.png' }, { rel: 'd.mp4' }, { rel: 'e.png' },
  ]
  const ordered = orderFavorites(docs, ['d.mp4', 'b.png'])
  assert.deepEqual(ordered.map((d) => d.rel), ['b.png', 'd.mp4', 'a.png', 'c.png', 'e.png'],
    '收藏的两个前移（按**原顺序** b 在 d 前，而不是按收藏顺序），其余原样跟随')
  assert.equal(orderFavorites(docs, ['b.png'])[0].rel, 'b.png')
  assert.equal(orderFavorites(docs, []), docs, '没有收藏时**原样返回同一个数组**（省一次重渲染）')
  assert.deepEqual(orderFavorites([], ['a']), [], '空列表不炸')
  assert.deepEqual(orderFavorites(null, ['a']), [], '畸形输入不炸')
  assert.equal(orderFavorites(docs, new Set(['e.png']))[0].rel, 'e.png')
})


test('收藏：媒体网格里收藏的排最前，并在名字前带 ★', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody, FAV_KEY } = loadClientModule().exports.__test
  globalThis.window.localStorage.setItem(FAV_KEY, JSON.stringify({ '/p': ['demo.mp4'] }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const order = byClass(nodes, 'knit-media-card').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(order, ['demo.mp4', 'a.png'], '收藏的排最前；没有收藏的按原顺序跟在后面')
  const stars = byExactClass(nodes, 'knit-fav')
  assert.equal(stars.length, 1, '只有收藏的那一张带 ★')
  assert.equal(textOf(stars[0]), '★')
})

test('收藏：**全屏查看器**里有「收藏」按钮（预览头那条路已随单击预览一起撤掉），点一下就变成「已收藏」并落盘', async () => {
  const { FAV_KEY } = loadClientModule().exports.__test
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 0)
  const labels = byClass(nodes, 'knit-btn').map(textOf)
  assert.ok(labels.includes('收藏'), `查看器工具条应有「收藏」：${labels.join(' / ')}`)

  const btn = byClass(nodes, 'knit-btn').find((n) => textOf(n) === '收藏')
  btn.props.onClick()
  const after = render()
  const nowLabels = byClass(after, 'knit-btn').map(textOf)
  assert.ok(nowLabels.includes('已收藏'), `点过之后应显示「已收藏」：${nowLabels.join(' / ')}`)
  assert.ok(!nowLabels.includes('收藏'), '两个状态不许同时出现')
  const saved = JSON.parse(globalThis.window.localStorage.getItem(FAV_KEY) || '{}')
  assert.deepEqual(saved['/p'], ['m0.png'], '按工作区根存，记的就是查看器里这张')

  byClass(after, 'knit-btn').find((n) => textOf(n) === '已收藏').props.onClick()
  const third = render()
  assert.ok(byClass(third, 'knit-btn').map(textOf).includes('收藏'), '取消后回到「收藏」')
  assert.deepEqual(JSON.parse(globalThis.window.localStorage.getItem(FAV_KEY) || '{}'), {}, '取消后不留下空数组')
})

test('收藏：**文档档**没有这个按钮（「收藏」是媒体专属，别和 Context Pack 的「固定」混）', async () => {
  installFetch(kindResponder({ doc: listPayload() }))
  const { nodes } = await openPreviewForFind()
  const labels = byClass(nodes, 'knit-btn').map(textOf)
  assert.ok(!labels.includes('收藏') && !labels.includes('已收藏'),
    `文档预览头不该有收藏：${labels.join(' / ')}`)
})


function attachmentFixture(overrides = {}) {
  return {
    id: 'sha256:' + 'a'.repeat(64),
    name: 'D1_测试生成.png',
    mediaType: 'image/png',
    kind: 'image',
    width: 64,
    height: 64,
    bytes: 1024,
    at: Date.now() - 60000,
    ...overrides,
  }
}

test('对话图：媒体档把它和文件混排，带「对话」标记，src 指向附件路由（不是 raw）', async () => {
  const items = [attachmentFixture()]
  const { calls } = installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'a.png', title: 'a', text: '', truncated: false }
      : mediaPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.ok(calls.some((u) => u.includes('/api/attachments')), '媒体档要取一次附件列表')
  const rels = byClass(nodes, 'knit-media-card').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, ['a.png', items[0].id, 'demo.mp4'],
    `顺序：按时间倒序，对话图与文件在同一条时间轴上；实际 ${rels.join(' / ')}`)

  const marks = byExactClass(nodes, 'knit-conv').map(textOf)
  assert.deepEqual(marks, ['对话'], '对话里生成的图带一个「对话」标记（文字，承担信息）')

  const imgs = byClass(nodes, 'knit-thumb').flatMap((n) => (n.children || []).filter((c) => c && c.type === 'img'))
  const srcs = imgs.map((n) => String(n.props.src))
  assert.ok(srcs.some((u) => u.includes('/api/attachment?') && u.includes(encodeURIComponent(items[0].id))),
    `对话图的 src 必须走附件路由（只带 sha256）：${srcs.join(' | ')}`)
  assert.ok(srcs.some((u) => u.includes('/api/raw?')), '文件图仍然走 /api/raw（没有改动既有路径）')
})

test('对话图：文档档**不取**附件列表，也不出现「对话」标记（这条只在媒体档）', async () => {
  const { calls } = installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items: [attachmentFixture()] }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x.md', title: 'x', text: '正文', truncated: false }
      : listPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  assert.ok(!calls.some((u) => u.includes('/api/attachments')), '文档档不该打这个请求')
  assert.equal(byExactClass(nodes, 'knit-conv').length, 0, '文档档不该有「对话」标记')
})

test('对话图：接口失败/老宿主没有这条路由 ⇒ 静默（文件列表照常，不弹错）', async () => {
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: false, code: 'knit/not-found-route' }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'a.png', title: 'a', text: '', truncated: false }
      : mediaPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const rels = byClass(nodes, 'knit-media-card').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, ['a.png', 'demo.mp4'], '附件取不到 ⇒ 只显示文件，不空屏、不报错')
  assert.equal(byExactClass(nodes, 'knit-conv').length, 0)
})


test('悬停大图（纯）：边长按 `HOVER_SHOT_MAX` 封顶，按可用空间收缩，且优先摆在卡片左侧', () => {
  const { hoverShotBox, HOVER_SHOT_MAX } = loadClientModule().exports.__test
  const view = { width: 1440, height: 900 }
  const box = hoverShotBox({ left: 1000, top: 300, width: 200, height: 140 }, view)
  assert.equal(box.side, 'left', '面板在右边 ⇒ 浮窗往左让，不压住网格')
  assert.ok(box.width <= HOVER_SHOT_MAX && box.height <= HOVER_SHOT_MAX, `不许超过上限 ${HOVER_SHOT_MAX}：${box.width}×${box.height}`)
  assert.ok(box.left + box.width <= 1000, '不许压到卡片')
  assert.ok(box.left >= 12, '不许出视口左边')
  assert.ok(box.top >= 12 && box.top + box.height <= view.height - 12, '垂直方向必须夹在视口内')
  const tall = hoverShotBox({ left: 1000, top: 400, width: 200, height: 140 }, view)
  assert.equal(tall.top + tall.height / 2, 400 + 70, '放得下时中线对齐卡片')

  const flipped = hoverShotBox({ left: 20, top: 40, width: 200, height: 100 }, view)
  assert.equal(flipped.side, 'right')
  assert.ok(flipped.left >= 20 + 200, '翻到右边时不许压住卡片')
  assert.ok(flipped.left + flipped.width <= view.width - 12, '不许出视口右边')

  const tiny = hoverShotBox({ left: 300, top: 100, width: 120, height: 90 }, { width: 360, height: 640 })
  assert.ok(tiny.width <= 360 - 24, `窄视口要收缩：${tiny.width}`)
  assert.ok(tiny.left >= 12 && tiny.left + tiny.width <= 360 - 12)

  const noRect = hoverShotBox(null, view)
  assert.ok(noRect.width <= HOVER_SHOT_MAX && noRect.height <= HOVER_SHOT_MAX)
  assert.ok(Math.abs(noRect.left + noRect.width / 2 - view.width / 2) <= 1, '没有矩形就居中')
})

test('悬停大图：停一下才出现（不许鼠标扫过就闪），离开即收', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const card = byClass(nodes, 'knit-media-card')[0]
  assert.equal(typeof card.props.onMouseEnter, 'function', '媒体卡片要能感知悬停')
  card.props.onMouseEnter({ currentTarget: null })
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 0, '刚移上去不该立刻弹（会闪）')

  harness.tick()   // 替身没有时间概念：把挂起的定时器跑掉 = 延迟到了
  nodes = render()
  const shot = byExactClass(nodes, 'knit-shot')
  assert.equal(shot.length, 1, '延迟到了才出现')
  const img = (shot[0].children || []).find((c) => c && c.type === 'img')
  assert.ok(img, '浮窗里是一张图')
  assert.match(String(img.props.src), /\/api\/raw\?.*a\.png/, `src 应指向这张图：${img.props.src}`)
  assert.equal(img.props.alt, '', '纯装饰，alt 留空（文件名在卡片上已经有了）')

  byClass(nodes, 'knit-media-card')[0].props.onMouseLeave()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 1, '移开的一瞬间还留着（给鼠标挪进浮窗的时间）')
  harness.tick()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 0, '延迟到了就收')
})

test('悬停大图：没停够就移开 ⇒ 一次都不出现（不许闪一下）', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const card = byClass(nodes, 'knit-media-card')[0]
  card.props.onMouseEnter({ currentTarget: null })
  card.props.onMouseLeave()                      // 还没到点就移开
  harness.tick()                                 // 就算定时器还在，也不该弹
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 0)
})

test('悬停大图：只对图片 —— 视频卡片不弹（视频交给点击预览）', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()

  const video = byClass(nodes, 'knit-media-card').find((n) => String(n.props['data-knit-rel']).endsWith('.mp4'))
  assert.ok(video, '载荷里应有视频卡片')
  video.props.onMouseEnter({ currentTarget: null })
  harness.tick()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 0, '视频不弹悬停大图')
})

test('悬停大图：滚动列表就收起（fixed 定位不会跟着卡片走，留着就是错位）', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  byClass(nodes, 'knit-media-card')[0].props.onMouseEnter({ currentTarget: null })
  harness.tick()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 1, '前提：它已经弹出来了')

  const list = byExactClass(nodes, 'knit-list')[0]
  assert.equal(typeof list.props.onScroll, 'function', '列表要能感知滚动')
  list.props.onScroll()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-shot').length, 0, '一滚就收')
})

test('悬停大图：对话里生成的图走**附件地址**（不是 /api/raw）', async () => {
  const items = [attachmentFixture()]
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x', title: 'x', text: '', truncated: false }
      : mediaPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const conv = byClass(nodes, 'knit-media-card').find((n) => n.props['data-knit-rel'] === items[0].id)
  assert.ok(conv, '前提：对话图在网格里')
  conv.props.onMouseEnter({ currentTarget: null })
  harness.tick()
  nodes = render()
  const shot = byExactClass(nodes, 'knit-shot')[0]
  assert.ok(shot, '对话图也要能悬停看大图')
  const img = (shot.children || []).find((c) => c && c.type === 'img')
  assert.match(String(img.props.src), /\/api\/attachment\?/, `应走附件路由：${img.props.src}`)
  assert.ok(String(img.props.src).includes(encodeURIComponent(items[0].id)), '只带 sha256')
})

test('悬停大图：CSS 现在可点（评论入口），层级与入口浮窗同档', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start)).replace(/\/\*[\s\S]*?\*\//g, '')
  const box = css.match(/\.knit-shot\{([^}]*)\}/)
  assert.ok(box, '应有 .knit-shot 的样式')
  assert.match(box[1], /position:fixed/, 'fixed：不参与面板布局')
  assert.match(box[1], /pointer-events:auto/, '悬停大图现在是评论入口：必须能接住点击')
  assert.match(css, /\.knit-shot-hint\{[^}]*\}/, '要有「评论」提示（否则用户不知道这张大图能点）')
  assert.match(box[1], /z-index:60/, '与入口浮窗（.knit-peek）同一层级，别自己拍一个')
  const img = css.match(/\.knit-shot img\{([^}]*)\}/)
  assert.ok(img, '应有图的样式')
  assert.match(img[1], /object-fit:contain/, '等比铺满盒子，不许裁切变形')
})


test('媒体档排序：请求**一律 time**（不看「相关」偏好）；切回文档档照旧听偏好', async () => {
  const { calls } = installFetch(kindResponder({ media: mediaPayload(), doc: listPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  const mount = async (seed) => {
    harness.reset()
    harness.seed(seed)
    let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
    await harness.flush()
    return harness.render(h(KnitBody, { sessionId: 's1' }))
  }
  await mount(['', 'relevance', 'media'])
  const mediaUrls = calls.filter((u) => u.includes('kind=media'))
  assert.ok(mediaUrls.length > 0, '媒体档应该发过列表请求')
  assert.ok(mediaUrls.every((u) => u.includes('sort=time')),
    `媒体档必须请求时间序（宿主就不做无用的相关度计算）：${mediaUrls.join(' | ')}`)

  await mount(['', 'relevance', 'doc'])
  const docUrls = calls.filter((u) => u.includes('kind=doc'))
  assert.ok(docUrls.some((u) => u.includes('sort=relevance')),
    `文档档不该被这条改动影响：${docUrls.join(' | ')}`)
})

test('媒体档排序：网格**按时间倒序**，宿主给的顺序乱了也要自己排（对话图在同一条时间轴上）', async () => {
  const payload = mediaPayload()
  const reversed = mediaPayload({ docs: [payload.docs[1], payload.docs[0]] })
  installFetch(kindResponder({ media: reversed }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'relevance', 'media'])   // 偏好是「相关」，也不许影响媒体档
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const rels = byClass(nodes, 'knit-media-card').map((n) => n.props['data-knit-rel'])
  assert.deepEqual(rels, ['a.png', 'demo.mp4'],
    `最新在前（a.png 是 60 秒前、demo.mp4 是 9 亿毫秒前）；实际 ${rels.join(' / ')}`)
})

test('媒体档排序：那一组按钮**禁用**并如实显示「最新」在生效（偏好本身不丢）', async () => {
  installFetch(kindResponder({ media: mediaPayload(), doc: listPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  const mount = async (seed) => {
    harness.reset()
    harness.seed(seed)
    let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
    await harness.flush()
    return harness.render(h(KnitBody, { sessionId: 's1' }))
  }
  const media = await mount(['', 'relevance', 'media'])
  const segs = byClass(media, 'knit-seg-btn')
  assert.equal(segs.length, 2, '排序组仍是两个按钮（不删控件、布局不跳）')
  assert.ok(segs.every((b) => b.props.disabled === true), '媒体档里这组必须禁用')
  const active = segs.filter((b) => String(b.props.className).includes('active')).map(textOf)
  assert.deepEqual(active, ['最新'], `生效的是「最新」，不该显示「相关」：${active.join(' / ')}`)
  assert.match(String(segs[0].props.title), /图片一律按时间排序/, '悬停要解释为什么不能点')

  const doc = await mount(['', 'relevance', 'doc'])
  const docSegs = byClass(doc, 'knit-seg-btn')
  assert.ok(docSegs.every((b) => b.props.disabled !== true), '文档档不禁用')
  assert.deepEqual(docSegs.filter((b) => String(b.props.className).includes('active')).map(textOf), ['相关'])
})


test('全屏查看器（纯）：左侧带子取「当前这张附近」的 10 张，两头夹紧', () => {
  const { lightboxRail, LIGHTBOX_RAIL } = loadClientModule().exports.__test
  const docs = Array.from({ length: 30 }, (_, i) => ({ rel: `p${i}.png` }))
  const ids = (r) => r.items.map((d) => d.rel)

  const mid = lightboxRail(docs, 15)
  assert.equal(mid.items.length, LIGHTBOX_RAIL, `最多 ${LIGHTBOX_RAIL} 张`)
  assert.ok(ids(mid).includes('p15.png'), '当前这张必须在带子里（不然导航断在画面外）')
  assert.equal(mid.start, 11, '前面留 4 张（偏「刚看过的」）')

  assert.equal(lightboxRail(docs, 0).start, 0)
  assert.deepEqual(ids(lightboxRail(docs, 0)).slice(0, 2), ['p0.png', 'p1.png'])
  const tail = lightboxRail(docs, 29)
  assert.equal(tail.start, 30 - LIGHTBOX_RAIL, '到尾部时带子往前顶，正好铺满 10 张')
  assert.ok(ids(tail).includes('p29.png'))

  assert.deepEqual(ids(lightboxRail(docs.slice(0, 3), 1)), ['p0.png', 'p1.png', 'p2.png'])
  assert.deepEqual(lightboxRail([], 0).items, [])
  assert.deepEqual(lightboxRail(null, 3).items, [])
  assert.equal(lightboxRail(docs, 15, { size: 4 }).items.length, 4)
})

function manyMediaPayload() {
  const now = Date.now()
  const docs = Array.from({ length: 14 }, (_, i) => ({
    path: `/p/m${i}.png`, rel: `m${i}.png`, name: `m${i}.png`, title: `m${i}`,
    kind: 'image', summary: '', size: 1000 + i, mtimeMs: now - i * 60000, score: null,
  }))
  docs.push({
    path: '/p/v.mp4', rel: 'v.mp4', name: 'v.mp4', title: 'v',
    kind: 'video', summary: '', size: 9000, mtimeMs: now - 9e7, score: null,
  })
  return { ok: true, root: '/p', total: docs.length, mode: 'time', topic: '', kind: 'media', docs }
}

async function mountLightbox(payload, openIndex = 0) {
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items: [] }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x', title: 'x', text: '', truncated: false }
      : payload))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  const card = byClass(nodes, 'knit-media-card').filter((n) => String(n.props['data-knit-rel']).endsWith('.png'))[openIndex]
  assert.ok(card, '前提：有图片卡片')
  card.props.onDoubleClick()
  return { nodes: render(), render }
}

test('全屏查看器：双击图片就打开；图与带子都在，带子里最多 10 张且含当前这张', async () => {
  const payload = manyMediaPayload()
  const { nodes } = await mountLightbox(payload, 2)
  const box = byExactClass(nodes, 'knit-lightbox')
  assert.equal(box.length, 1, '双击应打开查看器')
  assert.equal(box[0].props.role, 'dialog')
  assert.equal(box[0].props['aria-modal'], 'true')

  const img = byExactClass(nodes, 'knit-lightbox-img')[0]
  assert.ok(img, '应有一张放大的图')
  assert.match(String(img.props.src), /\/api\/raw\?.*m2\.png/, `打开的是双击的那张：${img.props.src}`)

  const thumbs = byClass(nodes, 'knit-lightbox-thumb')
  assert.ok(thumbs.length > 0 && thumbs.length <= 10, `带子最多 10 张：${thumbs.length}`)
  const active = thumbs.filter((t) => String(t.props.className).includes('active'))
  assert.equal(active.length, 1, '带子里正好一张是「当前」')
  assert.match(String(active[0].props.title), /m2\.png/, '当前那张的缩略图被标出来')
})

test('全屏查看器：点**图片以外**关闭；点图片本身不关（否则想看清细节就点没了）', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 0)
  assert.equal(byExactClass(nodes, 'knit-lightbox').length, 1, '前提：开着')

  const img = byExactClass(nodes, 'knit-lightbox-img')[0]
  let stopped = 0
  img.props.onClick({ stopPropagation: () => { stopped += 1 } })
  assert.equal(stopped, 1, '点图片必须 stopPropagation（冒泡到遮罩就关了）')
  assert.equal(byExactClass(render(), 'knit-lightbox').length, 1, '还开着')

  byExactClass(nodes, 'knit-lightbox')[0].props.onClick()
  assert.equal(byExactClass(render(), 'knit-lightbox').length, 0, '点图片以外应关闭')
})

test('全屏查看器：点左侧缩略图换图（且不冒泡去关）', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 0)
  const thumbs = byClass(nodes, 'knit-lightbox-thumb')
  assert.ok(thumbs.length >= 2, '前提：带子里至少两张')

  let stopped = 0
  const rail = byExactClass(nodes, 'knit-lightbox-rail')[0]
  rail.props.onClick({ stopPropagation: () => { stopped += 1 } })
  assert.equal(stopped, 1, '点带子不许冒泡去关')

  thumbs[1].props.onClick()
  const after = render()
  assert.equal(byExactClass(after, 'knit-lightbox').length, 1, '换图不该关掉')
  const img = byExactClass(after, 'knit-lightbox-img')[0]
  const expect = String(thumbs[1].props.title)
  assert.ok(String(img.props.src).includes(encodeURIComponent(expect.replace('/p/', ''))) || String(img.props.src).includes(expect),
    `换成了第二张：${img.props.src}`)
})

test('全屏查看器：Esc 关、← → 翻页（键盘归它，不许漏到列表导航）', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 3)
  const rootOf = (n) => byClass(n, 'knit-root')[0]
  const key = (name) => {
    const calls = { prevented: 0, stopped: 0 }
    return [{
      key: name, preventDefault: () => { calls.prevented += 1 }, stopPropagation: () => { calls.stopped += 1 },
    }, calls]
  }
  const [right, rCalls] = key('ArrowRight')
  rootOf(nodes).props.onKeyDownCapture(right)
  assert.equal(rCalls.prevented, 1, '必须拦下（否则列表的键盘导航也跟着动）')
  let after = render()
  const img = byExactClass(after, 'knit-lightbox-img')[0]
  assert.match(String(img.props.src), /m4\.png/, `→ 应换成下一张（列表是 m0,m1,m2,m3,m4…；当前 m3）：${img.props.src}`)

  const [left] = key('ArrowLeft')
  rootOf(after).props.onKeyDownCapture(left)
  after = render()
  assert.match(String(byExactClass(after, 'knit-lightbox-img')[0].props.src), /m3\.png/, '← 应回去')

  const [esc, eCalls] = key('Escape')
  rootOf(after).props.onKeyDownCapture(esc)
  assert.equal(eCalls.stopped, 1, 'Esc 必须 stopPropagation（否则列表也会跟着关预览）')
  assert.equal(byExactClass(render(), 'knit-lightbox').length, 0, 'Esc 应关闭')
})

test('全屏查看器：**视频**双击不走这里（仍开新标签页）—— 视频没有「全屏看一张图」这个语义', async () => {
  const payload = manyMediaPayload()
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items: [] }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x', title: 'x', text: '', truncated: false }
      : payload))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  const video = byClass(nodes, 'knit-media-card').find((n) => String(n.props['data-knit-rel']).endsWith('.mp4'))
  assert.ok(video, '前提：有视频卡片')
  video.props.onDoubleClick()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  assert.equal(byExactClass(nodes, 'knit-lightbox').length, 0, '视频不该打开查看器')
})

test('全屏查看器：毛玻璃**随主题**（两套遮罩都定义），且图片以外的区域才可点关闭', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start))

  const scrims = [...css.matchAll(/--knit-scrim:([^;]+);/g)].map((m) => m[1].trim())
  assert.equal(scrims.length, 2, `浅色 / 深色各一套遮罩，实际 ${scrims.length} 套`)
  assert.match(scrims[0], /^rgba\(255,255,255,/, '浅色：半透明白')
  assert.match(scrims[1], /^rgba\(/, '深色：半透明（近黑）')
  assert.notEqual(scrims[0], scrims[1], '两套必须不同 —— 否则「随深色模式变化」是假的')

  const box = css.match(/\.knit-lightbox\{([^}]*)\}/)
  assert.ok(box, '应有 .knit-lightbox 的样式')
  assert.match(box[1], /position:fixed/, '整窗遮罩')
  assert.match(box[1], /background:var\(--knit-scrim\)/, '底色吃遮罩变量（这样才随主题）')
  assert.match(box[1], /backdrop-filter:blur\(/, '毛玻璃：必须真的模糊背后的内容')
  assert.match(box[1], /z-index:\d{6,}/, '必须是**模态级**层级：70 那一档压不住宿主自己的侧栏与对话（用户实测只盖住了面板那一块）')
  const img = css.match(/\.knit-lightbox-img\{([^}]*)\}/)
  assert.ok(img, '应有放大图的样式')
  assert.match(img[1], /object-fit:contain/, '等比铺满，不裁切')
  assert.match(img[1], /cursor:default/, '图片本身不是「点一下关闭」的抓手')
})

test('全屏查看器（纯）：能 portal 就 portal 到 document.body —— 否则 fixed 被侧栏的 transform 困住', () => {
  const { mountLightbox } = loadClientModule().exports.__test
  const node = { type: 'div', props: { className: 'knit-lightbox' } }
  const seen = []
  const renderer = { createPortal: (n, target) => { seen.push({ n, target }); return { $$portal: n, target } } }
  const body = { tag: 'body' }

  const out = mountLightbox(node, { dom: { body }, renderer })
  assert.equal(seen.length, 1, '有 document.body + createPortal ⇒ 必须走 portal')
  assert.equal(seen[0].target, body, '挂载点是 document.body')
  assert.ok(out.$$portal, '返回的是 portal 结果')

  assert.equal(mountLightbox(node, { dom: null, renderer }), node)
  assert.equal(mountLightbox(node, { dom: { body }, renderer: null }), node)
  assert.equal(mountLightbox(node, { dom: { body }, renderer: { createPortal: () => { throw new Error('boom') } } }), node,
    'portal 抛错要降级成就地渲染')
})

test('全屏查看器：渲染**必须**走 mountLightbox（这条是「整屏」的机制，测试替身验不到只能用形状守）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  assert.ok(source.includes('mountLightbox(lightboxContent)'),
    '整屏查看器必须经 mountLightbox 挂载 —— 直接在 .knit-root 里渲染会退回「只盖住面板」')
  assert.ok(source.includes("h('div', { className: 'knit-canvas' }, lightboxContent)"),
    '面板画布与整屏查看器必须共用同一份 lightboxContent（评论状态不丢、DOM 不分叉）')
  assert.match(source, /createPortal\(node, dom\.body\)/, 'portal 的挂载点是 document.body')
  assert.ok(source.includes('--knit-scrim:rgba(255,255,255,.62);'),
    '遮罩变量要定义在 .knit-lightbox 上（不是 .knit-root）')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start))
  assert.ok(css.includes('body[data-ds-dark-theme] .knit-lightbox'), '深色模式要在**全局选择器**上覆盖（portal 之后没有 .knit-root 可依赖）')
  const rootRule = css.match(/\.knit-root\{([^}]*)\}/)
  assert.ok(rootRule && !rootRule[1].includes('--knit-scrim'), '--knit-scrim 只许有一处真源（.knit-lightbox）')
})

test('全屏查看器：右上角有 ✕（照 DSH 自带查看器 —— 全屏之后必须有看得见的出口）', async () => {
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items: [] }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x', title: 'x', text: '', truncated: false }
      : manyMediaPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  byClass(nodes, 'knit-media-card')[0].props.onDoubleClick()
  nodes = render()

  const close = byExactClass(nodes, 'knit-lightbox-close')
  assert.equal(close.length, 1, '应有一个关闭按钮')
  assert.equal(close[0].type, 'button', '必须是真的 <button>（可聚焦、可读屏）')
  assert.equal(textOf(close[0]).trim(), '✕', '按钮上就是 ✕（和宿主那个一致）')
  assert.match(String(close[0].props.title), /Esc/, '悬停提示要告诉人还有 Esc 这条路')
  assert.ok(close[0].props['aria-label'], '要有 aria-label（读屏用户靠它）')

  close[0].props.onClick()
  assert.equal(byExactClass(render(), 'knit-lightbox').length, 0, '点 ✕ 应关闭')

  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  const start = source.indexOf('const CSS = `') + 'const CSS = `'.length
  const css = source.slice(start, source.indexOf('`', start))
  const rule = css.match(/\.knit-lightbox-close\{([^}]*)\}/)
  assert.ok(rule, '应有 .knit-lightbox-close 的样式')
  assert.match(rule[1], /position:absolute/, '定位在遮罩里')
  assert.match(rule[1], /top:/, '靠上')
  assert.match(rule[1], /right:/, '靠右')
  assert.match(rule[1], /cursor:pointer/, '要让人知道能点')
  assert.ok(/\.knit-lightbox-close:hover\{/.test(css), '悬停要有反馈')
})

test('键盘：媒体档 ↑↓ 只移光标不弹预览；Enter 在图片上进查看器、在视频上就地预览', async () => {
  installFetch(kindResponder({ media: mediaPayload() }))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  const listOf = (n) => byExactClass(n, 'knit-list')[0]
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()

  listOf(nodes).props.onKeyDown({ key: 'ArrowDown', preventDefault() {} })
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-preview').length, 0, '方向键不许弹就地预览')
  assert.ok(String(byClass(nodes, 'knit-media-card')[1].props.className).includes('cursor'), '光标应移到第二张')

  listOf(nodes).props.onKeyDown({ key: 'ArrowUp', preventDefault() {} })
  nodes = render()
  listOf(nodes).props.onKeyDown({ key: 'Enter', preventDefault() {} })
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-lightbox').length, 1, '图片上 Enter 应进查看器')
  assert.equal(byExactClass(nodes, 'knit-preview').length, 0, '而不是弹就地预览')

  byExactClass(nodes, 'knit-lightbox-close')[0].props.onClick()
  nodes = render()
  listOf(nodes).props.onKeyDown({ key: 'ArrowDown', preventDefault() {} })
  nodes = render()
  listOf(nodes).props.onKeyDown({ key: 'Enter', preventDefault() {} })
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-preview').length, 1, '视频上 Enter 应就地预览')
  assert.equal(byClass(nodes, 'knit-preview-media').length, 1, '而且是播放器那个预览体')
  assert.equal(byExactClass(nodes, 'knit-lightbox').length, 0, '视频不该进查看器')
})

test('查看器：对话里生成的图**没有**「收藏 / 本地打开」（它还没有工作区路径，别给死按钮）', async () => {
  const items = [attachmentFixture()]
  installFetch((url) => (url.includes('/api/attachments')
    ? { ok: true, items }
    : url.includes('/api/doc')
      ? { ok: true, rel: 'x', title: 'x', text: '', truncated: false }
      : mediaPayload()))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  await harness.flush()
  nodes = render()

  const conv = byClass(nodes, 'knit-media-card').find((n) => n.props['data-knit-rel'] === items[0].id)
  assert.ok(conv, '前提：对话图在网格里')
  conv.props.onDoubleClick()
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-lightbox').length, 1, '对话图也能全屏看')
  const labels = byClass(nodes, 'knit-btn').map(textOf)
  assert.ok(!labels.includes('收藏'), `对话图不该有「收藏」：${labels.join(' / ')}`)
  assert.ok(!labels.includes('本地打开'), `对话图不该有「本地打开」：${labels.join(' / ')}`)
  assert.equal(byExactClass(nodes, 'knit-lightbox-close').length, 1, '但关闭按钮必须在')
})

test('查看器：**↑↓ 也能翻页**；滚轮翻页已删除，改走显式的上一张 / 下一张', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 3)
  const rootOf = (n) => byClass(n, 'knit-root')[0]
  const key = (name) => ({ key: name, preventDefault() {}, stopPropagation() {} })

  rootOf(nodes).props.onKeyDownCapture(key('ArrowDown'))
  let after = render()
  assert.match(String(byExactClass(after, 'knit-lightbox-img')[0].props.src), /m4\.png/, '↓ 应到下一张')

  rootOf(after).props.onKeyDownCapture(key('ArrowUp'))
  after = render()
  assert.match(String(byExactClass(after, 'knit-lightbox-img')[0].props.src), /m3\.png/, '↑ 应回上一张')

  const stage = byExactClass(after, 'knit-lightbox-stage')[0]
  assert.ok(stage, '应有图片区（stage）')
  assert.equal(stage.props.onWheel, undefined, '滚轮不许再翻页')
  const rail = byExactClass(after, 'knit-lightbox-rail')[0]
  assert.equal(rail.props.onWheel, undefined, '左列也不许因为翻页被动过')

  const nextBtn = after.find((n) => n && n.props && n.props['data-knit-lightbox-next'] === '1')
  assert.ok(nextBtn, '整屏要有「下一张」按钮')
  nextBtn.props.onClick({ stopPropagation() {} })
  after = render()
  assert.match(String(byExactClass(after, 'knit-lightbox-img')[0].props.src), /m4\.png/, '点「下一张」要换图')
  const prevBtn = after.find((n) => n && n.props && n.props['data-knit-lightbox-prev'] === '1')
  assert.ok(prevBtn, '整屏要有「上一张」按钮')
  prevBtn.props.onClick({ stopPropagation() {} })
  after = render()
  assert.match(String(byExactClass(after, 'knit-lightbox-img')[0].props.src), /m3\.png/, '点「上一张」要回退')
})

test('查看器：换图时把当前缩略图滚进可视区（替身没有 DOM，这条只能守形状）', async () => {
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const source = readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  assert.ok(source.includes("active.scrollIntoView({ block: 'nearest' })"),
    '换图要把「当前那张」滚进视野（block:nearest —— 已在视野里就一格不动）')
  assert.ok(source.includes("rail.querySelector('.knit-lightbox-thumb.active')"), '找的是「当前那张」')
  assert.ok(source.includes("typeof rail.querySelector !== 'function'"), '没有 DOM（替身 / 老宿主）要能跳过')
})


test('纯：mediaFirstBatch 按列数估三行，并夹在 12–48 之间', () => {
  const { mediaFirstBatch, MEDIA_FIRST_MIN, MEDIA_FIRST_MAX } = loadClientModule().exports.__test
  assert.equal(MEDIA_FIRST_MIN, 12)
  assert.equal(MEDIA_FIRST_MAX, 48)
  assert.equal(mediaFirstBatch(1), 12, '一列也只有最少 12 张（不然一屏都铺不满）')
  assert.equal(mediaFirstBatch(2), 12)
  assert.equal(mediaFirstBatch(5), 15)
  assert.equal(mediaFirstBatch(10), 30)
  assert.equal(mediaFirstBatch(20), 48, '宽面板封顶 48，不无限挂')
  assert.equal(mediaFirstBatch(0), 12, '还没量到宽度时按一列兜底')
  assert.equal(mediaFirstBatch(NaN), 12)
})

test('纯：mediaNextCount 每次追加一批，且不超过总数', () => {
  const { mediaNextCount, MEDIA_BATCH } = loadClientModule().exports.__test
  assert.equal(MEDIA_BATCH, 24)
  assert.equal(mediaNextCount(12, 60), 36)
  assert.equal(mediaNextCount(36, 60), 60)
  assert.equal(mediaNextCount(60, 60), 60, '已经到底就不再涨')
  assert.equal(mediaNextCount(0, 5), 5, '总数比一批还少时直接到头')
  assert.equal(mediaNextCount(12, 0), 0)
})

test('纯：thumbEdgeFor 按格宽 ×2 采样，夹在 96–320', () => {
  const { thumbEdgeFor } = loadClientModule().exports.__test
  assert.equal(thumbEdgeFor(104), 208)
  assert.equal(thumbEdgeFor(105), 208, 'cell 105 与 104 必须落到同一个采样边长')
  assert.equal(thumbEdgeFor(60), 128)
  assert.equal(thumbEdgeFor(10), 96, '小格子也至少 96，太小会糊')
  assert.equal(thumbEdgeFor(400), 320, '大格子封顶 320，不回到原图尺寸')
  assert.equal(thumbEdgeFor(0), 208, '量不到格宽时按 104 基准')
  for (let cell = 60; cell <= 200; cell += 1) {
    assert.equal(thumbEdgeFor(cell) % 16, 0, `edge 必须是 16 的倍数（cell=${cell}）`)
  }
})

test('媒体：首屏只挂一批，滚到底的哨兵存在，计数仍是总数', async () => {
  const now = Date.now()
  const docs = Array.from({ length: 60 }, (_, i) => ({
    path: `/p/shot-${i}.jpg`, rel: `shot-${i}.jpg`, name: `shot-${i}.jpg`, title: `shot-${i}`,
    kind: 'image', summary: '', size: 1024, mtimeMs: now - i * 1000, score: null,
  }))
  installFetch(kindResponder({ media: mixedPayload({ total: docs.length, docs }) }))
  const { KnitBody } = loadClientModule().exports.__test
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = harness.render(h(KnitBody, { sessionId: 's1' }))
  await harness.flush()
  nodes = harness.render(h(KnitBody, { sessionId: 's1' }))

  const cards = byClass(nodes, 'knit-media-card')
  assert.ok(cards.length > 0, '首屏至少出一批')
  assert.ok(cards.length <= 48, `首屏不超过 48 张，实际 ${cards.length}`)
  assert.ok(cards.length < 60, '60 张不该一次全挂')
  assert.equal(textOf(byExactClass(nodes, 'knit-count')[0]), '60')
  assert.equal(byExactClass(nodes, 'knit-media-more').length, 1, '还有更多时要有滚动哨兵')
})

test('守卫：媒体网格必须分批 + 图片降采样 + 视频看得见才挂', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const body = readShard('50-body.js')
  const comps = readShard('40-components.js')
  assert.ok(!body.includes('mediaGrid(mediaDocs)'), '不许把整份 mediaDocs 一次全挂上网格')
  assert.match(body, /mediaGrid\(mediaVisibleDocs\(\)\)/, '上屏必须走 mediaVisibleDocs()')
  assert.match(body, /const mediaVisibleDocs = \(\) =>/, '分批函数必须存在')
  assert.match(comps, /function useThumb\(/, '必须有小图缓存 hook')
  assert.match(comps, /createImageBitmap\(blob, \{ resizeWidth: edge/, '解码时就缩到格宽')
  assert.match(comps, /THUMB_CONCURRENCY/, '解码必须限量并发')
  assert.match(comps, /decoding: 'async'/, '图片必须异步解码')
  assert.match(comps, /useNearViewport\(boxRef/, '视频缩略图必须视口门控')
})


test('查看器：图片必须装进窗口 —— 容器裁切、stage 有确定高度、img 双向封顶', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const css = readShard('30-styles.js')
  const rule = (sel) => {
    const at = css.indexOf(sel + '{')
    assert.ok(at >= 0, `缺少规则 ${sel}`)
    return css.slice(at, css.indexOf('}', at) + 1)
  }
  const root = rule('.knit-lightbox')
  assert.match(root, /align-items:stretch/, '根容器必须拉伸子项（center 会让 stage 没有确定高度）')
  assert.match(root, /overflow:hidden/, '根容器必须裁切，图片不许画到窗口外')
  assert.match(rule('.knit-lightbox-stage'), /height:100%/, 'stage 必须有确定高度')
  const img = rule('.knit-lightbox-img')
  assert.match(img, /max-height:100%/, '图片必须按 stage 高度封顶')
  assert.match(img, /max-width:100%/, '图片必须按 stage 宽度封顶')
})

test('查看器：整屏翻页是显式按钮，且不再挂滚轮', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const body = readShard('50-body.js')
  assert.ok(!/onWheel:\s*lightboxDock/.test(body), '画布根上不许再挂滚轮翻页')
  assert.ok(!/onWheel:\s*lightboxDock \? undefined/.test(body), 'stage 上不许再挂滚轮翻页')
  assert.match(body, /data-knit-lightbox-next/, '整屏要有「下一张」按钮')
  assert.match(body, /data-knit-lightbox-prev/, '整屏要有「上一张」按钮')
  const css2 = readShard('30-styles.js')
  assert.match(css2, /\.knit-lightbox-nav\{/, '箭头按钮要有样式')
})


test('纯：保存文件名 / MIME / DownloadURL', () => {
  const { downloadNameOf, imageMimeOf, downloadUrlFor, extOf } = loadClientModule().exports.__test
  assert.equal(extOf('a/b/Photo.JPG'), 'jpg')
  assert.equal(extOf('noext'), '')
  assert.equal(downloadNameOf({ rel: 'media/shot-01.jpg' }), 'shot-01.jpg')
  assert.equal(downloadNameOf({ name: 'clip.mp4' }), 'clip.mp4')
  assert.equal(downloadNameOf({ rel: 'media/no-ext' }), 'no-ext.png')
  assert.equal(downloadNameOf({ rel: 'media/no-ext' }), 'no-ext.png')
  assert.equal(downloadNameOf({ name: 'a:b*c?.png' }), 'a-b-c-.png')
  assert.equal(downloadNameOf(null), 'knit-image.png')

  assert.equal(imageMimeOf('x.png'), 'image/png')
  assert.equal(imageMimeOf('x.JPEG'), 'image/jpeg')
  assert.equal(imageMimeOf('x.webp'), 'image/webp')
  assert.equal(imageMimeOf('x.unknown'), 'application/octet-stream')

  assert.equal(downloadUrlFor('/knit/api/raw?rel=a.png', 'a.png', 'http://127.0.0.1:1'),
    'image/png:a.png:http://127.0.0.1:1/knit/api/raw?rel=a.png')
  assert.equal(downloadUrlFor('https://x/y.png', 'y.png', 'http://127.0.0.1:1'),
    'image/png:y.png:https://x/y.png', '绝对地址不许再拼 origin')
})

test('查看器：右键出「保存到本地」，点空白先收菜单、不关查看器', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 3)
  const stage = byExactClass(nodes, 'knit-lightbox-stage')[0]
  assert.ok(stage, '应有图片区')
  assert.equal(typeof stage.props.onContextMenu, 'function', '图片区要能右键')

  stage.props.onContextMenu({ clientX: 40, clientY: 50, preventDefault() {}, stopPropagation() {} })
  let after = render()
  const menu = byExactClass(after, 'knit-lightbox-menu')[0]
  assert.ok(menu, '右键后应出现菜单')
  const items = byExactClass(after, 'knit-lightbox-menu-item')
  assert.ok(items.some((n) => n.props['data-knit-save-local'] === '1'), '菜单里要有「保存到本地」')
  assert.ok(items.some((n) => n.props['data-knit-copy-path'] === '1'), '菜单里也要能复制相对路径')

  byExactClass(after, 'knit-lightbox')[0].props.onClick({})
  after = render()
  assert.equal(byExactClass(after, 'knit-lightbox-menu').length, 0, '点空白应收起菜单')
  assert.ok(byExactClass(after, 'knit-lightbox-img')[0], '查看器不许被一起关掉')
})

test('查看器：图片可拖拽，拖拽写入 DownloadURL（带文件名）', async () => {
  const { nodes } = await mountLightbox(manyMediaPayload(), 3)
  const img = byExactClass(nodes, 'knit-lightbox-img')[0]
  assert.equal(img.props.draggable, true, '图片必须可拖（拖到桌面即保存）')
  assert.equal(typeof img.props.onDragStart, 'function', '要有 dragstart')
  const store = {}
  img.props.onDragStart({
    dataTransfer: {
      set effectAllowed(v) { store.effectAllowed = v }, get effectAllowed() { return store.effectAllowed },
      setData(type, value) { store[type] = value },
    },
  })
  assert.match(String(store.DownloadURL), /^image\/[a-z+]+:[^:]+:\S+$/, 'DownloadURL 必须是 mime:name:url')
  assert.match(String(store.DownloadURL), /m3\.png/, '文件名要带扩展名')
  assert.equal(store.effectAllowed, 'copy')
})


test('纯：shortRelOf 只保留文件名 + 最近两层目录', () => {
  const { shortRelOf } = loadClientModule().exports.__test
  assert.equal(shortRelOf('a/b/c/deep.png', 2), 'b/c/deep.png')
  assert.equal(shortRelOf('a/b/c/deep.png', 1), 'c/deep.png')
  assert.equal(shortRelOf('a/b/c/deep.png', 0), 'deep.png')
  assert.equal(shortRelOf('only.png', 2), 'only.png', '层级不够就原样给全部')
  assert.equal(shortRelOf('', 2), '')
  assert.equal(shortRelOf(null, 2), '')
  assert.equal(shortRelOf('/a/b/c.png', 2), 'a/b/c.png', '前导斜杠不产生空段（只有三段就全留）')
})

test('媒体卡片：右键出菜单，复制的是「文件名 + 两层目录」', async () => {
  const now = Date.now()
  const payload = {
    ok: true, root: '/p', total: 1, mode: 'time', topic: '', kind: 'media',
    docs: [{ path: '/p/a/b/c/deep.png', rel: 'a/b/c/deep.png', name: 'deep.png', title: 'deep',
      kind: 'image', summary: '', size: 1024, mtimeMs: now, score: null }],
  }
  installFetch(kindResponder({ media: payload }))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()

  const card = byClass(nodes, 'knit-media-card')[0]
  assert.ok(card, '应有媒体卡片')
  assert.equal(typeof card.props.onContextMenu, 'function', '卡片要能右键')

  card.props.onContextMenu({ clientX: 30, clientY: 40, preventDefault() {}, stopPropagation() {} })
  nodes = render()
  assert.equal(byExactClass(nodes, 'knit-card-menu').length, 1, '右键后应有卡片菜单')

  const original = globalThis.navigator
  let copied = ''
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (value) => { copied = value } } },
  })
  try {
    const item = byExactClass(nodes, 'knit-card-menu')[0]
    const copyBtn = (function findIn(node, cls) {
      if (!node || typeof node !== 'object') return null
      if (node.props && node.props.className && String(node.props.className).split(/\s+/).includes(cls)) return node
      const kids = Array.isArray(node.children) ? node.children : []
      for (const child of kids) { const hit = findIn(child, cls); if (hit) return hit }
      return null
    })(item, 'knit-menu-item')
    assert.ok(copyBtn, '菜单里应有「复制相对路径」')
    assert.equal(copyBtn.props['data-knit-copy-path'], '1')
    copyBtn.props.onClick()
    await harness.flush()
    assert.equal(copied, 'b/c/deep.png', '只复制文件名 + 两层父目录')
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: original })
  }
})


test('查看器：菜单层 z-index 必须高于遮罩（不许只靠 portal 挂载次序）', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const css = readShard('30-styles.js')
  const zOf = (sel) => {
    const at = css.indexOf(sel + '{')
    assert.ok(at >= 0, `缺少规则 ${sel}`)
    const rule = css.slice(at, css.indexOf('}', at))
    const m = rule.match(/z-index:(\d+)/)
    assert.ok(m, `${sel} 必须有 z-index`)
    return Number(m[1])
  }
  const lightbox = zOf('.knit-lightbox')
  const layer = zOf('.knit-menu-layer')
  assert.ok(layer > lightbox, `菜单层 ${layer} 必须大于查看器 ${lightbox}`)
})

test('查看器：从查看器复制相对路径后，提示渲染在遮罩之内（看得见）', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 3)
  const stage = byExactClass(nodes, 'knit-lightbox-stage')[0]
  stage.props.onContextMenu({ clientX: 20, clientY: 30, preventDefault() {}, stopPropagation() {} })
  let after = render()
  const copyBtn = after.find((n) => n && n.props && n.props['data-knit-copy-path'] === '1')
  assert.ok(copyBtn, '查看器菜单里应有「复制相对路径」')

  const original = globalThis.navigator
  let copied = ''
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async (value) => { copied = value } } },
  })
  try {
    copyBtn.props.onClick()
    await harness.flush()
    after = render()
    assert.equal(copied, 'm3.png', '这一层的 rel 没有目录，原样复制文件名')
    const toast = byExactClass(after, 'knit-lightbox-notice')[0]
    assert.ok(toast, '查看器里必须有一条自己的提示（面板里那条在遮罩后面）')
    assert.match(textOf(toast), /已复制/, '提示要说明复制成功')
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: original })
  }
})


test('媒体卡片：视频不给「保存到本地」（整份 blob × 256 MB 会冻主线程）', async () => {
  const now = Date.now()
  const payload = {
    ok: true, root: '/p', total: 1, mode: 'time', topic: '', kind: 'media',
    docs: [{ path: '/p/clip.mp4', rel: 'clip.mp4', name: 'clip.mp4', title: 'clip',
      kind: 'video', summary: '', size: 9e6, mtimeMs: now, score: null }],
  }
  installFetch(kindResponder({ media: payload }))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  const card = byClass(nodes, 'knit-media-card')[0]
  assert.ok(card, '应有视频卡片')
  card.props.onContextMenu({ clientX: 10, clientY: 10, preventDefault() {}, stopPropagation() {} })
  nodes = render()
  assert.ok(byExactClass(nodes, 'knit-card-menu')[0], '视频卡片仍有菜单')
  assert.equal(byExactClass(nodes, 'knit-menu-item')
    .filter((n) => n.props['data-knit-save-local'] === '1').length, 0,
  '视频不提供保存（上限 256 MB，落盘是整份内存缓冲）')
  assert.ok(byExactClass(nodes, 'knit-menu-item')
    .some((n) => n.props['data-knit-copy-path'] === '1'), '视频仍可复制相对路径')
})

test('查看器：关掉查看器时右键菜单与遮罩必须一起收起', async () => {
  const { nodes, render } = await mountLightbox(manyMediaPayload(), 3)
  const stage = byExactClass(nodes, 'knit-lightbox-stage')[0]
  stage.props.onContextMenu({ clientX: 20, clientY: 30, preventDefault() {}, stopPropagation() {} })
  assert.ok(byExactClass(render(), 'knit-lightbox-menu')[0], '右键后菜单在')

  const root = byClass(render(), 'knit-root')[0]
  root.props.onKeyDownCapture({ key: 'Escape', preventDefault() {}, stopPropagation() {} })
  const after = render()
  assert.equal(byExactClass(after, 'knit-lightbox').length, 0, '查看器应关闭')
  assert.equal(byExactClass(after, 'knit-menu-layer').length, 0, '菜单的 inset:0 遮罩不许留下')
  await harness.flush()
  assert.equal(byExactClass(render(), 'knit-menu-layer').length, 0, 'effect 跑完也不许复现')
})

test('查看器：打开时清掉上一次的旧提示（notice 不会自动过期）', async () => {
  const now = Date.now()
  const payload = {
    ok: true, root: '/p', total: 1, mode: 'time', topic: '', kind: 'media',
    docs: [{ path: '/p/z.png', rel: 'z.png', name: 'z.png', title: 'z',
      kind: 'image', summary: '', size: 1, mtimeMs: now, score: null }],
  }
  installFetch(kindResponder({ media: payload }))
  const { KnitBody } = loadClientModule().exports.__test
  const render = () => harness.render(h(KnitBody, { sessionId: 's1' }))
  harness.reset()
  harness.seed(['', 'time', 'media'])
  let nodes = render()
  await harness.flush()
  nodes = render()
  const card = byClass(nodes, 'knit-media-card')[0]
  card.props.onContextMenu({ clientX: 5, clientY: 5, preventDefault() {}, stopPropagation() {} })
  const original = globalThis.navigator
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async () => {} } },
  })
  try {
    byExactClass(render(), 'knit-card-menu')[0]
    render().find((n) => n && n.props && n.props['data-knit-copy-path'] === '1').props.onClick()
    await harness.flush()
    assert.ok(byClass(render(), 'knit-notice')[0], '面板里先有一条提示')
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: original })
  }
  byClass(render(), 'knit-media-card')[0].props.onDoubleClick()
  const inViewer = render()
  assert.ok(byExactClass(inViewer, 'knit-lightbox')[0], '查看器应打开')
  assert.equal(byExactClass(inViewer, 'knit-lightbox-notice').length, 0, '查看器里不许出现旧提示')
})


test('媒体抖动：列表必须恒定预留滚动条槽位（否则宽度↔格子高度互为因果）', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const css = readShard('30-styles.js')
  const at = css.indexOf('.knit-list{')
  assert.ok(at >= 0, '缺少 .knit-list 规则')
  const rule = css.slice(at, css.indexOf('}', at))
  assert.match(rule, /scrollbar-gutter:\s*stable/,
    '.knit-list 必须 scrollbar-gutter:stable —— 出/收滚动条不能改变内容宽度')
})

test('媒体抖动：宽度变化不足 1px 时不许落状态；缩略图采样边长必须量化', async () => {
  const { readFileSync, existsSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const readShard = (name) => {
    const shard = fileURLToPath(new URL(`../tools/client-src/${name}`, import.meta.url))
    if (existsSync(shard)) return readFileSync(shard, 'utf8')
    return readFileSync(fileURLToPath(new URL('../src/client/client.js', import.meta.url)), 'utf8')
  }
  const body = readShard('50-body.js')
  assert.match(body, /Math\.abs\(width - prev\) < 1/,
    'ResizeObserver 的亚像素抖动不许触发重渲染（会连带重算 cell ⇒ 再触发滚动条）')
  const { thumbEdgeFor } = loadClientModule().exports.__test
  assert.equal(thumbEdgeFor(104), thumbEdgeFor(105), '104 与 105 必须同一边长')
  assert.equal(thumbEdgeFor(104), thumbEdgeFor(103), '103 与 104 必须同一边长')
})
