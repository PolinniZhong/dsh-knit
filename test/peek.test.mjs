import test from 'node:test'
import assert from 'node:assert/strict'

import { loadClientModule, createHarness, byClass, byExactClass, textOf, makeLocale } from './harness.mjs'

const harness = createHarness()
const React = globalThis.__knitReact
const h = React.createElement


function listPayload(count = 3) {
  return {
    ok: true,
    root: '/p',
    total: count,
    mode: 'time',
    topic: '',
    docs: Array.from({ length: count }, (_, i) => ({
      path: `/p/d${i}.md`,
      rel: `d${i}.md`,
      name: `d${i}.md`,
      title: `文档 ${i}`,
      summary: 's',
      mtimeMs: Date.now() - i * 60000,
      score: null,
    })),
  }
}

function boot(options = {}) {
  const loaded = loadClientModule()
  const log = { effects: [] }
  const fetches = []
  const { locale } = makeLocale({ active: 'zh' })
  const count = options.docs === undefined ? 3 : options.docs
  const legacy = options.legacyCurrent

  globalThis.fetch = async (url) => {
    fetches.push(url)
    return { json: async () => listPayload(count) }
  }

  const services = {
    slots: { inject(n, cb) { cb(); return () => {} }, register() { return () => {} } },
    sessions: {
      list: {
        getSnapshot: () => ({
          ids: [],
          byId: {},
          phase: 'ready',
          projectionsBySession: {},
          ...(legacy === undefined ? {} : { current: legacy }),
        }),
      },
    },
  }

  const ctx = {
    slots: services.slots,
    locale,
    effect(fn, label) { log.effects.push(label); return fn() },
    get: (name) => services[name],
    inject(deps, cb) {
      for (const d of deps) if (!services[d]) return
      cb({ ...services, effect: (fn) => fn() })
    },
  }

  loaded.exports.apply(ctx)
  return { exports: loaded.exports, log, fetches }
}

const buttonOf = (nodes) => byExactClass(nodes, 'knit-entry')[0]
const anchorOf = (nodes) => byClass(nodes, 'knit-peek-anchor')[0]
const peekOf = (nodes) => byExactClass(nodes, 'knit-peek')[0]


test('悬停：进入后延迟才显示，不是一碰就弹', async () => {
  const { exports } = boot()
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.equal(peekOf(nodes), undefined, '初始没有浮层')

  anchorOf(nodes).props.onMouseEnter()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.equal(peekOf(nodes), undefined, '刚进入还不该有（要等延时）')
  assert.ok(harness.pendingTimers() >= 1, '应排了一个延时')

  harness.tick()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.ok(peekOf(nodes), '延时到点后才出现')
})

test('悬停：延时到点后浮层出现，并去拉列表', async () => {
  const { exports, fetches } = boot()
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()                       // 跑掉「延迟显示」
  await harness.flush()                // 等拉列表
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  const peek = peekOf(nodes)
  assert.ok(peek, '延时到点后应出现浮层')
  assert.equal(fetches.length, 1, '应去拉一次列表')
  assert.match(fetches[0], /\/knit\/api\/recent/, '拉的是列表接口')
  assert.match(fetches[0], /sessionId=s-1/, '带上当前会话')
})

test('悬停：浮层列出文档标题与相对时间', async () => {
  const { exports } = boot({ docs: 3 })
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  const docs = byClass(nodes, 'knit-peek-doc')
  assert.equal(docs.length, 3, '三篇都列出来')
  assert.match(textOf(docs[0]), /文档 0/)
  assert.equal(byClass(nodes, 'knit-peek-time').length, 3, '每篇带相对时间')
  assert.equal(byClass(nodes, 'knit-peek-hint').length, 0, '有文档时浮层没有多余提示行')
})

test('悬停：没有当前会话时给出空态而不是一直转圈', async () => {
  const { exports } = boot()
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: '' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: '' }))

  assert.ok(peekOf(nodes), '浮层仍在')
  assert.match(textOf(byClass(nodes, 'knit-peek-hint')[0]), /还没有/)
})


test('会话 id：取座位 props（session 标准 props），不依赖列表快照的 current', async () => {
  const { exports, fetches } = boot()          // 假件按现行契约写：没有 current
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-9' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-9' }))

  assert.equal(fetches.length, 1, '应照常去拉列表')
  assert.match(fetches[0], /sessionId=s-9/, '用座位给的会话 id')
  assert.equal(byClass(nodes, 'knit-peek-doc').length, 3, '浮层里真的列出文档')
})

test('会话 id：旧内核没有座位 props 时，退回列表快照的 current', async () => {
  const { exports, fetches } = boot({ legacyCurrent: 's-7' })
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, {}))     // 旧内核：座位不给 sessionId
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()

  assert.equal(fetches.length, 1, '兜底路径也应拉列表')
  assert.match(fetches[0], /sessionId=s-7/, '退回快照里的 current')
})


test('离开：延迟收起，鼠标移进浮层可取消', async () => {
  const { exports } = boot()
  const Button = exports.__test.makeEntryButton(() => true)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.ok(peekOf(nodes), '先显示出来')

  anchorOf(nodes).props.onMouseLeave()
  peekOf(nodes).props.onMouseEnter()
  harness.tick()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.ok(peekOf(nodes), '移进浮层后不该被收起')

  peekOf(nodes).props.onMouseLeave()
  harness.tick()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.equal(peekOf(nodes), undefined, '离开后应收起')
})


test('点击按钮：收起浮层并打开面板', async () => {
  const { exports } = boot()
  const opened = []
  const Button = exports.__test.makeEntryButton(() => { opened.push(1); return true })

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  let prevented = false
  let stopped = false
  buttonOf(nodes).props.onClick({ preventDefault() { prevented = true }, stopPropagation() { stopped = true } })

  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.equal(peekOf(nodes), undefined, '点击后浮层应收起')
  assert.equal(opened.length, 1, '应打开面板')
  assert.equal(prevented, true)
  assert.equal(stopped, true)
})

test('点击浮层里的某一篇：打开面板并记住要预览哪一篇', async () => {
  const { exports } = boot({ docs: 3 })
  const opened = []
  const Button = exports.__test.makeEntryButton(() => { opened.push(1); return true })

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  byClass(nodes, 'knit-peek-doc')[1].props.onClick()   // 点第二篇

  nodes = harness.render(h(Button, { sessionId: 's-1' }))
  assert.equal(peekOf(nodes), undefined, '点完应收起浮层')
  assert.equal(opened.length, 1, '应打开面板')

  const { KnitBody } = exports.__test
  harness.reset()
  let panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()
  panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.ok(byExactClass(panel, 'knit-preview').length === 1, '面板应直接展开那一篇的预览')
})

test('点击浮层里的某一篇：只消费一次，不粘住下一次打开', async () => {
  const { exports } = boot({ docs: 3 })
  const Button = exports.__test.makeEntryButton(() => true)
  const { KnitBody } = exports.__test

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  byClass(nodes, 'knit-peek-doc')[0].props.onClick()

  harness.reset()
  let first = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()
  first = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(first, 'knit-preview').length, 1)

  harness.reset()
  let second = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()
  second = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(second, 'knit-preview').length, 0, 'pendingPreviewRel 应已被消费掉')
})

test('浮层：没有可用宿主时点击也不抛错', async () => {
  const { exports } = boot()
  const Button = exports.__test.makeEntryButton(() => false)

  harness.reset()
  let nodes = harness.render(h(Button, { sessionId: 's-1' }))
  anchorOf(nodes).props.onMouseEnter()
  harness.tick()
  await harness.flush()
  nodes = harness.render(h(Button, { sessionId: 's-1' }))

  assert.doesNotThrow(() => buttonOf(nodes).props.onClick({ preventDefault() {}, stopPropagation() {} }))
})


test('即时响应：面板已挂着时，点浮层某篇立刻展开预览，不等列表也不等轮询', async () => {
  const { exports } = boot({ docs: 3 })
  const { KnitBody, requestPreview } = exports.__test

  globalThis.fetch = (url) => (String(url).includes('/api/doc')
    ? Promise.resolve({ json: async () => ({ ok: true, rel: 'target.md', title: '目标', text: '# 目标', truncated: false }) })
    : new Promise(() => {}))

  harness.reset()
  let panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()                     // 订阅建立；列表请求挂住不返回
  panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(panel, 'knit-preview').length, 0, '此时还没有预览')

  requestPreview({ rel: 'target.md', title: '目标' })   // 等价于点浮层里那一篇
  panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(panel, 'knit-preview').length, 1, '不等列表就该展开')

  await harness.flush()                     // 只等文档接口
  panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.match(textOf(byExactClass(panel, 'knit-preview')[0]), /target\.md/, '预览头应指向被点的那一篇')
  assert.equal(byExactClass(panel, 'knit-preview-note').length, 0, '正文应已到 ready，不该还停在 loading')
})

test('即时响应：面板还没挂时，信号留成挂起值，挂载第一帧就取走', async () => {
  const { exports } = boot({ docs: 3 })
  const { KnitBody, requestPreview } = exports.__test

  requestPreview({ rel: 'queued.md', title: '排队的目标' })

  globalThis.fetch = (url) => (String(url).includes('/api/doc')
    ? Promise.resolve({ json: async () => ({ ok: true, rel: 'queued.md', title: '排队的目标', text: '# 排队的目标', truncated: false }) })
    : Promise.resolve({ json: async () => listPayload(3) }))

  harness.reset()
  let panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()
  panel = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(panel, 'knit-preview').length, 1, '挂载后应自动展开挂起的那一篇')

  harness.reset()
  let again = harness.render(h(KnitBody, { sessionId: 's-1' }))
  await harness.flush()
  again = harness.render(h(KnitBody, { sessionId: 's-1' }))
  assert.equal(byExactClass(again, 'knit-preview').length, 0, '不该粘住')
})
