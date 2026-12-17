import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { makeWorkspace } from './fixture.mjs'
import {
  TOOL_NAME,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  clampLimit,
  agentScope,
  renderToolText,
  pickSnippet,
  knitDocsDefinition,
  registerKnitDocsTool,
} from '../src/host/tool.js'
import { scan, apply, readDocument, buildContextFor, publicScanPayload } from '../src/host/index.js'
import { SNIPPET_CHARS } from '../src/host/passage.js'
import { MAX_TOOL_RELATIONS_PER_ITEM } from '../src/host/relations.js'
import { validateAgainst } from '../tools/json-schema-subset.mjs'

const PROJECT_ROOT = makeWorkspace()

function fakeSession(events, header = {}) {
  return {
    header: { cwd: PROJECT_ROOT, id: 'sess-tool-test', ...header },
    snapshotEvents: () => events,
  }
}

function userMessage(seq, text) {
  return {
    type: 'user/message',
    seq,
    time: Date.now(),
    data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } },
  }
}

function fakeExec(session) {
  return session === undefined ? {} : { agent: { session } }
}

async function runTool(exec, args = {}, deps = {}) {
  const read = 'read' in deps ? deps.read : undefined
  const scanFn = 'scan' in deps ? deps.scan : scan
  const contextFor = 'contextFor' in deps ? deps.contextFor : buildContextFor
  const audit = 'audit' in deps ? deps.audit : undefined
  return knitDocsDefinition(scanFn, read, contextFor, audit).execute(args, exec)
}

function scanWithoutMatches(scanImpl) {
  return async (root, limit, options) => {
    const payload = await scanImpl(root, limit, options)
    return {
      ...payload,
      ranked: (payload.ranked || []).map((doc) => {
        const { matches, ...rest } = doc
        return rest
      }),
    }
  }
}

function allItems(result) {
  return [...(result.primary || []), ...(result.supporting || []), ...(result.related || [])]
}


function fakeToolCtx() {
  const state = { definitions: [], effects: [], disposed: 0 }
  return {
    state,
    ctx: {
      tools: {
        register: (definition) => {
          state.definitions.push(definition)
          return () => { state.disposed += 1 }
        },
      },
      effect: (fn, label) => {
        const dispose = fn()
        state.effects.push({ label, dispose })
        return dispose
      },
    },
  }
}

test('registerKnitDocsTool: 注册一个叫 knit_docs 的工具', () => {
  const { state, ctx } = fakeToolCtx()
  registerKnitDocsTool(ctx, scan)
  assert.equal(state.definitions.length, 1)
  assert.equal(state.definitions[0].name, TOOL_NAME)
  assert.equal(TOOL_NAME, 'knit_docs')
})

test('registerKnitDocsTool: 返回的注销函数能被调用', () => {
  const { state, ctx } = fakeToolCtx()
  const dispose = registerKnitDocsTool(ctx, scan)
  assert.equal(typeof dispose, 'function')
  dispose()
  assert.equal(state.disposed, 1, '注销应当透传到 tools.register 的返回值')
})

test('apply: 只给 tools（webServer 缺席）时仍然注册工具', () => {
  const registered = []
  const rootCtx = {
    on: () => {},
    inject: (deps, cb) => {
      if (deps.includes('tools')) {
        cb({
          tools: { register: (definition) => { registered.push(definition); return () => {} } },
          effect: (fn) => fn(),
        })
      }
    },
  }
  apply(rootCtx)
  assert.equal(registered.length, 1, 'webServer 缺席不该拖住工具的注册')
  assert.equal(registered[0].name, TOOL_NAME)
})

test('apply: webServer 与 tools 都缺席时不抛错', () => {
  assert.doesNotThrow(() => apply({ on: () => {}, inject: () => {} }))
})


test('定义形状: 参数与输出 schema 与 defineTool 的编译产物一致', () => {
  const definition = knitDocsDefinition(scan)
  assert.deepEqual(Object.keys(definition.parameters.properties), ['query', 'limit', 'audit', 'retrieval'])
  assert.equal(definition.parameters.properties.audit.type, 'boolean')
  assert.deepEqual(definition.parameters.properties.retrieval.enum, ['lexical', 'hybrid'])
  assert.equal(definition.parameters.type, 'object')
  assert.equal(definition.parameters.required, undefined)
  assert.equal(definition.output.schema.additionalProperties, false)
  assert.deepEqual(
    definition.output.schema.required,
    ['mode', 'topic', 'total', 'primary', 'supporting', 'related'],
  )
  assert.deepEqual(definition.output.schema.properties.mode.enum, ['relevance', 'time'])
  assert.equal(definition.output.schema.properties.total.type, 'integer')
  for (const tier of ['primary', 'supporting', 'related']) {
    const items = definition.output.schema.properties[tier].items
    assert.equal(items.additionalProperties, false, `${tier} 的条目必须是严格对象`)
    assert.deepEqual(
      items.required,
      ['rel', 'title', 'summary', 'mtimeMs', 'kind', 'source', 'reason', 'provenance'],
    )
    assert.deepEqual(
      items.properties.provenance.enum,
      ['retrieval', 'relation', 'manual', 'semantic'],
    )
    assert.deepEqual(
      Object.keys(items.properties.relations.items.properties), ['type', 'dir', 'other', 'line'],
      `${tier} 的关系事实只允许这四个字段（不下发正文、不下发绝对路径）`,
    )
    assert.deepEqual(
      items.properties.relations.items.required, ['type', 'dir', 'other'],
      '`line` 是可选：`tests` 的证据是文件名约定，没有行号，不编一个',
    )
    assert.ok(!Object.keys(items.properties).includes('score'), `${tier} 里不该有 score`)
    assert.ok(!Object.keys(items.properties).includes('raw'), `${tier} 里不该有 raw`)
    assert.equal(items.properties.kind.type, 'string', `${tier} 必须声明 kind`)
    assert.deepEqual(
      Object.keys(items.properties.reason.properties).sort(),
      ['code', 'fields', 'term', 'terms'],
      `${tier} 的 reason 只该有这四个字段`,
    )
    assert.deepEqual(
      items.properties.reason.required,
      ['code', 'terms', 'fields', 'term'],
      `${tier} 的 reason 四个字段都必填`,
    )
  }
  assert.equal(definition.output.schema.properties.totals.type, 'object')
  assert.deepEqual(definition.output.schema.properties.totals.required, ['matched', 'total'])
  assert.equal(definition.output.schema.properties.usage.type, 'string')
  assert.ok(
    !definition.output.schema.required.includes('usage'),
    'usage 必须可选：不传 audit 时它连键都不出现',
  )
  assert.equal(definition.output.schema.properties.docs.type, 'array')
  assert.deepEqual(
    Object.keys(definition.output.schema.properties.docs.items.properties).sort(),
    ['mtimeMs', 'rel', 'snippet', 'summary', 'title'],
  )
})

test('定义形状: 描述够短（它进每一次请求的系统提示词）', () => {
  const words = knitDocsDefinition(scan).description.split(/\s+/).length
  assert.ok(words <= 60, `工具描述 ${words} 个词，太长了`)
})


test('自洽性: 真实 execute() 的返回值必须通过它自己的 OUTPUT_SCHEMA', async () => {
  const schema = knitDocsDefinition(scan, readDocument, buildContextFor).output.schema

  const relevance = await runTool(
    fakeExec(fakeSession([userMessage(1, '相关性排序与 BM25 的长度归一化')])),
    {},
    { read: readDocument },
  )
  assert.equal(relevance.mode, 'relevance')
  assert.deepEqual(
    validateAgainst(schema, relevance),
    [],
    'relevance 模式的返回值必须通过自己的 schema',
  )
  assert.ok(allItems(relevance).length > 0, '应当有结果')
  assert.ok(relevance.totals, 'relevance 模式必须带 totals')
  const sample = allItems(relevance)[0]
  assert.ok(Number.isInteger(sample.mtimeMs), 'mtimeMs 必须是整数（fs 给的是浮点）')
  assert.equal(typeof sample.kind, 'string', 'kind 必须在返回值里')
  assert.equal(typeof sample.reason.term, 'string', 'reason.term 必须在返回值里')

  const time = await runTool(fakeExec(fakeSession([])), {}, { read: readDocument })
  assert.equal(time.mode, 'time')
  assert.deepEqual(
    validateAgainst(schema, time),
    [],
    'time 模式的返回值也必须通过自己的 schema（它走的是更窄的 `docs` 形状）',
  )
  assert.ok(time.docs.length > 0, 'time 模式应当给出最近改动的几篇')
})

test('自洽性: 校验器本身能抓到漏声明的字段（否则上面那条是空测试）', () => {
  const schema = knitDocsDefinition(scan).output.schema
  const good = {
    mode: 'relevance',
    topic: '',
    total: 0,
    primary: [],
    supporting: [],
    related: [],
    totals: { matched: 0, total: 0 },
  }
  assert.deepEqual(validateAgainst(schema, good), [], '合法形状不该报错')
  assert.match(
    validateAgainst(schema, { ...good, mode: undefined }).join('\n'),
    /"value\.mode" must be one of/,
  )
  assert.match(
    validateAgainst(schema, { ...good, bogus: 1 }).join('\n'),
    /"value\.bogus" is not a declared property/,
  )
  assert.match(
    validateAgainst(schema, { ...good, total: 1.5 }).join('\n'),
    /"value\.total" must be an integer/,
  )
})


test('不传 query: 用当前对话排序', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 是什么？相关性排序呢')])
  const result = await runTool(fakeExec(session))
  assert.equal(result.mode, 'relevance')
  const items = allItems(result)
  assert.ok(items.length > 0, '应当有结果')
  assert.equal(items[0].rel, 'README.md', '样本里只有 README 含 sidebar')
  assert.ok(result.topic.length > 0, '应当给出话题')
  assert.equal(result.primary[0].rel, 'README.md', '直接命中的那篇应当是主要上下文')
})

test('传 query: 用 query 排序，而不是用对话', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 是什么？')])
  const byConversation = await runTool(fakeExec(session))
  const byQuery = await runTool(fakeExec(session), { query: '笔记' })
  assert.equal(allItems(byConversation)[0].rel, 'README.md')
  assert.equal(allItems(byQuery)[0].rel, 'docs/notes.md', 'query 应当压过对话')
})

test('传 query 时不需要会话也能排序（query 不查会话缓存）', async () => {
  const result = await runTool(fakeExec(fakeSession([])), { query: 'sidebar' })
  assert.equal(result.mode, 'relevance')
  assert.equal(allItems(result)[0].rel, 'README.md')
})

test('对话为空且没传 query: 退回时间序并如实说明', async () => {
  const result = await runTool(fakeExec(fakeSession([])))
  assert.equal(result.mode, 'time')
  const text = renderToolText(result)
  assert.ok(/Not enough conversation/.test(text), `渲染文本要说实话：${text}`)
})


test('exec.agent 缺失: 抛错而不是返回空结果', async () => {
  await assert.rejects(() => runTool(fakeExec(undefined)), /requires an owning agent session/)
})

test('cwd 缺失: 抛错，且不兜底到 process.cwd()', async () => {
  const session = fakeSession([], { cwd: undefined })
  await assert.rejects(() => runTool(fakeExec(session)), /workspace root/)
})

test('clampLimit: 越界与非整数都回落到合法值', () => {
  assert.equal(clampLimit(undefined), DEFAULT_LIMIT)
  assert.equal(clampLimit('3'), DEFAULT_LIMIT, '字符串不是数字')
  assert.equal(clampLimit(1.9), 1)
  assert.equal(clampLimit(0), 1)
  assert.equal(clampLimit(-5), 1)
  assert.equal(clampLimit(999), MAX_LIMIT)
  assert.equal(clampLimit(Number.NaN), DEFAULT_LIMIT)
  assert.equal(clampLimit(Number.POSITIVE_INFINITY), DEFAULT_LIMIT)
})

test('limit: 只影响参与分层的候选池，不把 Context Pack 又切一刀', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const result = await runTool(fakeExec(session), { limit: 1 })
  assert.ok(allItems(result).length <= 3)
  assert.ok(allItems(result).every((item) => typeof item.rel === 'string'))
})

test('集成: 同一条任务下，knit_docs 的命中段与面板载荷逐条一致（v0.20 §15）', async () => {
  const session = fakeSession([userMessage(1, '相关性排序与 BM25 的长度归一化')])

  const payload = await scan(PROJECT_ROOT, 40, {
    session, sessionId: 'sess-tool-test', sort: 'relevance', kind: 'doc',
  })
  const panel = publicScanPayload(payload)
  const panelMatches = new Map(
    (panel.docs || []).map((doc) => [doc.rel, Array.isArray(doc.matches) ? doc.matches : []]),
  )
  const panelWithHits = [...panelMatches].filter(([, list]) => list.length > 0)
  assert.ok(panelWithHits.length > 0, '样本里至少该有一篇带命中段，否则这条是空测试')

  const value = await runTool(fakeExec(session), {}, { read: readDocument })
  const items = allItems(value)
  assert.ok(items.length > 0, '工具应当给出结果')

  const ranges = (list) => list.map((m) => [m.startLine, m.endLine])
  for (const [rel, list] of panelWithHits) {
    const item = items.find((entry) => entry.rel === rel)
    assert.ok(item, `面板给出了 ${rel} 的命中段，工具也必须给出这一篇`)
    assert.ok(
      Array.isArray(item.matches) && item.matches.length > 0,
      `${rel} 在工具侧也必须有命中段`,
    )
    assert.deepEqual(
      ranges(item.matches),
      ranges(list),
      `${rel} 的命中段行号：工具与面板必须是同一组（同一套判断的两种投影）`,
    )
  }

  for (const item of items) {
    if (!Array.isArray(item.matches) || item.matches.length === 0) continue
    assert.ok(
      (panelMatches.get(item.rel) || []).length > 0,
      `工具给出了 ${item.rel} 的命中段，面板载荷里也必须带`,
    )
  }
})

test('集成: 同一条任务下，关系行在面板与工具两侧同源（v0.21 §10.17）', async () => {
  const root = makeWorkspace([
    ['docs/spec.md', '# 规格\n\n实现见 `src/host/plugin.js`，另见 `docs/other.md` 与 `docs/third.md`。\n'],
    ['docs/other.md', '# 另一篇\n\n补充说明。\n'],
    ['docs/third.md', '# 第三篇\n\n补充说明。\n'],
    ['src/host/plugin.js', "import { load } from '../util/helper.js'\n\nexport const plugin = load()\n"],
    ['src/util/helper.js', 'export const load = () => 1\n'],
  ])
  const query = 'plugin 规格 helper'
  const session = fakeSession([userMessage(1, query)], { cwd: root, id: 'sess-rel-face' })

  const payload = await scan(root, 40, {
    session, sessionId: 'sess-rel-face', sort: 'relevance', kind: 'context', query,
  })
  const pack = await buildContextFor(root, {
    ranked: payload.ranked, topic: payload.topic, task: payload.task, total: payload.total,
  })
  const panelItems = new Map()
  for (const tier of ['pinned', 'primary', 'supporting', 'related']) {
    for (const item of pack[tier] || []) panelItems.set(item.rel, item)
  }
  const panelWithRel = [...panelItems].filter(([, item]) => (item.relations || []).length > 0)
  assert.ok(panelWithRel.length > 0, '夹具里至少该有一项带关系，否则这条是空测试')

  const value = await runTool(
    fakeExec(session), { limit: 40, query }, { scan: async () => payload, read: readDocument },
  )
  const items = allItems(value)

  for (const [rel, panel] of panelWithRel) {
    const item = items.find((entry) => entry.rel === rel)
    assert.ok(item, `面板给出了 ${rel} 的关系，工具也必须给出这一篇`)
    assert.deepEqual(
      item.relations,
      panel.relations.slice(0, MAX_TOOL_RELATIONS_PER_ITEM),
      `${rel} 的关系：工具必须是面板的前 ${MAX_TOOL_RELATIONS_PER_ITEM} 条（同一条、同一序号）`,
    )
  }
  for (const item of items) {
    if (!Array.isArray(item.relations) || item.relations.length === 0) continue
    assert.ok((panelItems.get(item.rel) || {}).relations, `工具给出了 ${item.rel} 的关系，面板也必须带`)
  }
  let truncated = 0
  for (const item of items) {
    if (!Array.isArray(item.relations)) continue
    assert.ok(item.relations.length <= MAX_TOOL_RELATIONS_PER_ITEM)
    const panel = panelItems.get(item.rel)
    if (panel.relations.length > MAX_TOOL_RELATIONS_PER_ITEM) {
      truncated += 1
      assert.equal(item.relationsTotal, panel.relationsTotal || panel.relations.length,
        `${item.rel} 被截断了，「relationsTotal」必须如实说出真数`)
    }
  }
  assert.ok(truncated > 0, '夹具里至少该有一项超过 2 条关系，否则截断那一段没被验到')
})

test('agentScope: 从 exec 里取出的三个字段都可用', () => {
  const session = fakeSession([])
  const scope = agentScope(fakeExec(session))
  assert.equal(scope.root, PROJECT_ROOT)
  assert.equal(scope.sessionId, 'sess-tool-test')
  assert.equal(scope.session, session)
})


test('结果不泄漏内部字段，也不给绝对路径', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const result = await runTool(fakeExec(session))
  const serialized = JSON.stringify(result)
  assert.ok(!serialized.includes('haystack'), '不该出现 haystack')
  assert.ok(!serialized.includes('"raw"'), '不该出现 raw')
  assert.ok(!serialized.includes('"score"'), '不该出现 score')
  assert.ok(!serialized.includes('"strength"'), '不该出现 strength')
  assert.ok(!serialized.includes('matchedTerms'), '不该出现 matchedTerms')
  assert.ok(!serialized.includes(PROJECT_ROOT), `不该出现绝对路径：${serialized}`)
  const items = allItems(result)
  assert.ok(items.length > 0)
  for (const doc of items) {
    assert.equal(typeof doc.rel, 'string')
    assert.ok(!doc.rel.startsWith('/'), 'rel 必须是工作区相对路径')
    assert.ok(Number.isInteger(doc.mtimeMs), 'mtimeMs 必须是整数')
    assert.equal(typeof doc.summary, 'string')
    assert.equal(typeof doc.reason.code, 'string', '每条都必须能说出为什么在这里')
  }
})

test('空工作区: 返回空数组并渲染出「没找到」', async () => {
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const bare = mkdtempSync(join(tmpdir(), 'knit-bare-'))
  const result = await runTool(fakeExec(fakeSession([], { cwd: bare })))
  assert.deepEqual(allItems(result), [])
  assert.match(renderToolText(result), /No documents or code files found/)
})


function packOf({ topic = '', total = 0, matched = 0, primary = [], supporting = [], related = [] } = {}) {
  const item = (row) => ({
    rel: row.rel,
    title: row.title,
    summary: row.summary == null ? '' : row.summary,
    mtimeMs: row.mtimeMs || 1,
    source: row.source || 'doc',
    reason: row.reason || { code: 'direct', terms: [topic].filter(Boolean), fields: 1 },
    ...(row.snippet ? { snippet: row.snippet } : {}),
  })
  return {
    mode: 'relevance',
    topic,
    total,
    primary: primary.map(item),
    supporting: supporting.map(item),
    related: related.map(item),
    totals: { matched, total },
  }
}

test('renderToolText: 三层各有序号、rel、标题、单行摘要与 Why 行', () => {
  const text = renderToolText(packOf({
    topic: '排序、sidebar',
    total: 9,
    matched: 3,
    primary: [{ rel: 'docs/a.md', title: '甲', summary: '第一行\n第二行', reason: { code: 'titleMatch', terms: ['排序'], fields: 1 } }],
    supporting: [
      { rel: 'docs/b.md', title: '乙', summary: '', reason: { code: 'bodyMatch', terms: ['sidebar'], fields: 1 } },
    ],
    related: [{ rel: 'CHANGELOG.md', title: '丙', summary: '', reason: { code: 'related', terms: [], fields: 0 } }],
  }))
  assert.match(text, /Context for 「排序、sidebar」: 3 matching of 9 documents and code files/)
  assert.match(text, /split into primary \/ supporting \/ related by deterministic local rules/)
  assert.match(text, /Primary \(read these first\):/)
  assert.match(text, /Supporting \(evidence, implementation, next step\):/)
  assert.match(text, /Related \(background — do not start here\):/)
  assert.match(text, /1\. docs\/a\.md — 甲/)
  assert.match(text, /第一行 第二行/, '摘要要压成一行')
  assert.match(text, /Why: matched in the title \(排序\)/)
  assert.match(text, /Why: matched in the body \(sidebar\)/)
  assert.match(text, /Why: related in the current workspace/)
})

test('renderToolText: 头部同时回答「漏没错」与「凭什么信这个排名」', () => {
  const relevance = renderToolText(packOf({
    topic: 'x', total: 21, matched: 4,
    primary: [{ rel: 'a.md', title: '甲', summary: '' }],
  }))
  assert.match(relevance, /of 21 documents and code files/, '要回答「一共多少篇」')
  assert.match(relevance, /not a flat relevance list/, '要回答「这跟平铺列表有什么不一样」')
  assert.match(relevance, /IDF-weighted relevance/, '要说清排名口径')

  const time = renderToolText({
    mode: 'time', topic: '', total: 21, docs: [{ rel: 'a.md', title: '甲', summary: '', mtimeMs: 1 }],
  })
  assert.match(time, /most recently modified of 21 documents and code files/)
  assert.match(time, /Not enough conversation/)

  const fallback = renderToolText(packOf({
    topic: '', total: 0, matched: 1, primary: [{ rel: 'a.md', title: '甲', summary: '' }],
  }))
  assert.ok(!fallback.includes('undefined'))
})

test('renderToolText: 只有一篇时用单数', () => {
  const text = renderToolText(packOf({
    total: 1, matched: 1, primary: [{ rel: 'a.md', title: '甲', summary: '' }],
  }))
  assert.match(text, /1 matching of 1 document and code file,/)
  assert.ok(!text.includes('1 matching documents'))
})

test('renderToolText: 超长摘要被截断', () => {
  const text = renderToolText(packOf({
    matched: 1, primary: [{ rel: 'a.md', title: '甲', summary: 'x'.repeat(500) }],
  }))
  assert.ok(!text.includes('x'.repeat(200)), '摘要必须截断')
  assert.match(text, /…/)
})

test('renderToolText: 没有话题时不写空引号', () => {
  const text = renderToolText(packOf({ matched: 1, primary: [{ rel: 'a.md', title: '甲', summary: '' }] }))
  assert.match(text, /Context for the current conversation/)
  assert.ok(!text.includes('「」'))
})

test('renderToolText: 三层都空时才说「没找到」', () => {
  assert.match(renderToolText(packOf({})), /No documents or code files found/)
  const onlyRelated = renderToolText(packOf({
    matched: 0, total: 5, related: [{ rel: 'a.md', title: '甲', summary: '' }],
  }))
  assert.match(onlyRelated, /Related \(background — do not start here\):/)
  assert.ok(!onlyRelated.includes('No documents or code files found'))
})

test('renderToolText: 工作区有文档或代码、但话题一个词都没命中 —— 不许说成「工作区里是空的」', () => {
  const text = renderToolText(packOf({ total: 49 }))
  assert.ok(!text.includes('No documents or code files found'), '总数为 49 时不能说「一篇都没有」')
  assert.match(text, /No document or code file matched the current topic/)
  assert.match(text, /0 of 49 documents and code files/)
  assert.match(text, /searched in full/) // v0.20：全文都搜过了
  assert.match(text, /256 KB/) // 单文件上限（必须与 index.js 的 MAX_BODY_BYTES 一致）
  assert.match(text, /images and videos have no searchable text/) // 媒体没有正文
  assert.ok(!/2500/.test(text), '不许再提 2500 字的窗口')
  assert.ok(!/grep/.test(text), '不许再叫模型去 grep「更深的」内容')

  assert.match(renderToolText(packOf({ total: 0 })), /No documents or code files found in the workspace\./)
})


test('pickSnippet: 空输入 / 空命中词 → 空串', () => {
  assert.equal(pickSnippet('', ['a']), '')
  assert.equal(pickSnippet('正文。', []), '')
  assert.equal(pickSnippet(null, ['a']), '')
  assert.equal(pickSnippet('正文。', ['', '  ']), '', '空词被过滤后也应当是空串')
})

test('pickSnippet: 一块都没命中 → 空串（**不编造**）', () => {
  assert.equal(pickSnippet('第一段。\n\n第二段。\n\n第三段。', ['不存在的词']), '')
})

test('pickSnippet: 选**含命中词的那一段**，不是第一段', () => {
  const text = '开头这段无关。\n\n中段才讲 BM25 的加权方式。\n\n结尾也无关。'
  const snippet = pickSnippet(text, ['bm25'])
  assert.match(snippet, /BM25/, '要含命中词')
  assert.ok(!snippet.includes('开头这段无关'), '不能给第一段')
  assert.ok(!snippet.includes('结尾也无关'), '不能给最后一段')
})

test('pickSnippet: 保留**原文大小写**（不是 haystack 的小写）', () => {
  const snippet = pickSnippet('前段。\n\n这里讲 BM25 与 IDF。\n\n后段。', ['bm25', 'idf'])
  assert.match(snippet, /BM25/)
  assert.match(snippet, /IDF/)
  assert.ok(!snippet.includes('bm25'), '不能是小写')
})

test('pickSnippet: 跳过与标题重复的块', () => {
  const text = '# BM25 入门\n\n这一节才展开讲 BM25 的饱和函数。\n'
  const withTitle = pickSnippet(text, ['bm25'], { title: 'BM25 入门' })
  assert.match(withTitle, /饱和函数/, '应当跳到正文那一块')
  assert.ok(!withTitle.includes('入门'), '不能是标题本身')

  assert.match(pickSnippet(text, ['bm25']), /入门/)
})

test('pickSnippet: 超长块**以命中词为中心**截，不是从头截', () => {
  const head = '甲'.repeat(400)
  const text = `${head}这里有 BM25。${'乙'.repeat(400)}`
  const snippet = pickSnippet(text, ['bm25'])
  assert.ok(snippet.length <= 205, `应当截断，实际 ${snippet.length}`)
  assert.match(snippet, /BM25/, '命中词必须还在截断结果里')
  assert.match(snippet, /^…/, '左边被截掉要有省略号')
  assert.match(snippet, /…$/, '右边被截掉要有省略号')
})

test('pickSnippet: 全文分块 —— 2500 字之后的内容同样抽得出来（v0.20 取消了窗口）', () => {
  const text = `${'甲'.repeat(3000)}\n\nBM25 在很后面。`
  assert.equal(pickSnippet(text, ['bm25']), 'BM25 在很后面。')
})

test('execute: 传了 read 时命中的那篇带 snippet；没有命中词的篇**不带这个字段**', async () => {
  const exec = fakeExec(fakeSession([userMessage(1, 'sidebar')]))
  const withRead = await runTool(exec, { query: 'sidebar', limit: 3 }, { read: readDocument })
  const readme = allItems(withRead).find((d) => d.rel === 'README.md')
  assert.ok(readme, '样本里应当有 README.md')
  assert.match(String(readme.snippet), /sidebar/, '命中的那篇要带段落')

  const others = allItems(withRead).filter((d) => d.rel !== 'README.md')
  for (const doc of others) {
    assert.equal('snippet' in doc, false, `${doc.rel} 不该有 snippet 字段`)
  }
})

test('execute: 不传 read → 命中的那篇照样带 matches（v0.20 起片段来自扫描，不再读盘）', async () => {
  const exec = fakeExec(fakeSession([userMessage(1, 'sidebar')]))
  const out = await runTool(exec, { query: 'sidebar', limit: 3 })
  assert.ok(allItems(out).length > 0, '不给 read 也要照常分层')
  const readme = allItems(out).find((d) => d.rel === 'README.md')
  assert.ok(readme, '样本里应当有 README.md')
  assert.ok(Array.isArray(readme.matches) && readme.matches.length > 0, '片段由 scan() 提供')
  for (const m of readme.matches) {
    assert.ok(Number.isInteger(m.startLine) && Number.isInteger(m.endLine), '片段必须带行号')
    assert.ok(Number.isInteger(m.startOffset) && Number.isInteger(m.endOffset), '片段必须带偏移量')
    assert.ok(Array.isArray(m.terms) && m.terms.length > 0, '片段必须说清命中了哪些词')
    assert.equal(typeof m.snippet, 'string')
  }
  const other = allItems(out).find((d) => !d.matches)
  if (other) assert.equal('snippet' in other, false)
})

test('execute: read 抛错时**不影响**整次调用（兜底路径也只是少一段）', async () => {
  const exec = fakeExec(fakeSession([userMessage(1, 'sidebar')]))
  const boom = async () => { throw new Error('读盘炸了') }
  const out = await runTool(exec, { query: 'sidebar', limit: 3 },
    { read: boom, scan: scanWithoutMatches(scan) })
  assert.ok(allItems(out).length > 0, '排序结果照常返回')
  for (const doc of allItems(out)) {
    assert.equal('snippet' in doc, false)
    assert.equal('matches' in doc, false)
  }
})

test('execute: read 返回失败信封时也只是少一段，不抛', async () => {
  const exec = fakeExec(fakeSession([userMessage(1, 'sidebar')]))
  const denied = async () => ({ ok: false, code: 'knit/outside-workspace' })
  const out = await runTool(exec, { query: 'sidebar', limit: 3 },
    { read: denied, scan: scanWithoutMatches(scan) })
  assert.ok(allItems(out).length > 0)
  for (const doc of allItems(out)) {
    assert.equal('snippet' in doc, false)
    assert.equal('matches' in doc, false)
  }
})

test('execute: 时间序（无命中词）时不抽段落，也不硬凑三层', async () => {
  const exec = fakeExec(fakeSession([]))   // 没有对话 ⇒ mode=time
  const out = await runTool(exec, { limit: 3 }, { read: readDocument })
  assert.equal(out.mode, 'time')
  assert.deepEqual([out.primary, out.supporting, out.related], [[], [], []], '时间序不假装分了层')
  assert.ok(out.docs.length > 0, '时间序仍然给一列最近改动')
  for (const doc of out.docs) assert.equal('snippet' in doc, false, '时间序没有命中词可抽')
})

test('execute: 不注入 contextFor 时退化成空的三层（不抛、也没有平铺）', async () => {
  const exec = fakeExec(fakeSession([userMessage(1, 'sidebar')]))
  const out = await runTool(exec, { query: 'sidebar' }, { contextFor: undefined })
  assert.equal(out.mode, 'relevance')
  assert.deepEqual([out.primary, out.supporting, out.related], [[], [], []])
})

test('renderToolText: 有段落时多一行 `match:`，且行序是 标题 / 摘要 / Why / match', () => {
  const value = {
    mode: 'relevance', topic: '排序', total: 2,
    primary: [
      { rel: 'a.md', title: '甲', summary: '摘要甲', mtimeMs: 1, source: 'doc', reason: { code: 'titleMatch', terms: ['排序'], fields: 1 }, snippet: '命中段落甲' },
      { rel: 'b.md', title: '乙', summary: '摘要乙', mtimeMs: 2, source: 'doc', reason: { code: 'bodyMatch', terms: ['排序'], fields: 1 } },
    ],
    supporting: [], related: [], totals: { matched: 2, total: 2 },
  }
  const text = renderToolText(value, (item) => item.snippet || '')
  const lines = text.split('\n')
  const at = lines.findIndex((l) => l === '1. a.md — 甲')
  assert.ok(at > 0, `应有序号行：${text}`)
  assert.equal(lines[at + 1], '   摘要甲', '摘要行紧跟标题行')
  assert.equal(lines[at + 2], '   Why: matched in the title (排序)', 'Why 行在摘要之后')
  assert.equal(lines[at + 3], '   match: 命中段落甲', '段落行在 Why 之后且带 match: 前缀')
  assert.ok(!text.includes('match: \n'), '没有段落时不该出现空的 match 行')
})

test('renderToolText: v0.20 命中片段带行号，且**只渲染第一段**（第二、三段都不给）', () => {
  const match = (startLine, endLine, snippet) => ({
    startLine, endLine, startOffset: startLine * 10, endOffset: endLine * 10 + 5, terms: ['排序'], snippet,
  })
  const value = {
    mode: 'relevance', topic: '排序', total: 1,
    primary: [{
      rel: 'a.md',
      title: '甲',
      summary: '',
      mtimeMs: 1,
      source: 'doc',
      reason: { code: 'bodyMatch', terms: ['排序'], fields: 1 },
      matches: [match(147, 163, '片段甲'), match(900, 912, '片段乙'), match(2000, 2010, '片段丙')],
    }],
    supporting: [], related: [], totals: { matched: 1, total: 1 },
  }
  const lines = renderToolText(value).split('\n')
  const at = lines.findIndex((l) => l.startsWith('   match: '))
  assert.ok(at > 0, '应当有 match 行')
  assert.equal(lines[at], '   match: lines 147–163 — 片段甲', '第一段带行号')
  const matchLines = lines.filter((l) => l.startsWith('   match: '))
  assert.equal(matchLines.length, 1, `一条结果只渲染一段：${matchLines.join(' | ')}`)
  assert.ok(!lines.some((l) => l.includes('片段乙')), '第二段不许出现')
  assert.ok(!lines.some((l) => l.includes('片段丙')), '第三段不许出现')
  assert.ok(!lines.some((l) => l.startsWith('   also:')), '不再有 also: 行')
})

test('renderToolText: 没有 matches 时才走注入的 readSnippet（v0.19 兜底路径）', () => {
  const item = {
    rel: 'a.md', title: '甲', summary: '', mtimeMs: 1, source: 'doc',
    reason: { code: 'bodyMatch', terms: ['排序'], fields: 1 },
  }
  const value = {
    mode: 'relevance', topic: '排序', total: 1,
    primary: [item], supporting: [], related: [], totals: { matched: 1, total: 1 },
  }
  const withRead = renderToolText(value, () => '兜底片段')
  assert.ok(withRead.includes('   match: 兜底片段'), `兜底路径要渲染：${withRead}`)
  assert.ok(!withRead.includes('lines '), '兜底路径没有行号，不许编一个')
  const withBoth = renderToolText({
    ...value,
    primary: [{
      ...item,
      matches: [{ startLine: 3, endLine: 4, startOffset: 0, endOffset: 9, terms: ['排序'], snippet: '片段' }],
    }],
  }, () => '兜底片段')
  assert.ok(withBoth.includes('   match: lines 3–4 — 片段'), `优先用 matches：${withBoth}`)
  assert.ok(!withBoth.includes('兜底片段'), '有 matches 就不该再读盘抽段落')
})

test('R2 预算：片段只带来有界增量 —— 每条结果一行 `match:`，且长度 ≤ SNIPPET_CHARS + 24', async () => {
  const para = (n, word) => `第 ${n} 段：关于 ${word} 的说明放在这里，后面跟着一些不重要的叙述，`
    + '用来把这一段撑到接近一个正常段落该有的长度，免得测试量到的是一个玩具样本。'.repeat(4)
  const extra = []
  for (let i = 1; i <= 6; i += 1) {
    extra.push([`docs/budget-${i}.md`, [
      `# 预算 ${i}`,
      '',
      para(1, '无关内容'),
      '',
      `命中：woollybear 的处理入口在预算 ${i} 这一段的开头，${'后面继续展开细节，'.repeat(8)}`,
      '',
      para(3, '无关内容'),
      '',
      `再次提到 woollybear 是作为对照。`,
      '',
    ].join('\n')])
  }
  const root = makeWorkspace(extra)
  const exec = fakeExec(fakeSession([{ role: 'user', text: 'woollybear 怎么处理' }], { cwd: root }))
  const args = { query: 'woollybear', limit: 5 }
  const render = async (def) => {
    const value = await def.execute(args, exec)
    return def.output.render({}, value)[0].text
  }
  const v020 = await render(knitDocsDefinition(scan, readDocument, buildContextFor, undefined))
  const v019 = await render(knitDocsDefinition(scanWithoutMatches(scan), readDocument, buildContextFor, undefined))
  const items = v020.split('\n').filter((l) => /^\d+\. /.test(l)).length
  const matchLines = v020.split('\n').filter((l) => l.startsWith('   match: '))
  assert.ok(items > 0, `要有结果才量得到：${v020}`)
  assert.ok(matchLines.length > 0, `v0.20 要带行号片段：${v020}`)
  assert.ok(matchLines.length <= items, `一条结果最多一行 match:，实测 ${matchLines.length} 行 / ${items} 条`)
  for (const line of matchLines) {
    assert.ok(line.length <= SNIPPET_CHARS + 24, `单条片段超长（${line.length}）：${line}`)
  }
  assert.ok(v019.includes('   match: '), `v0.19 兜底也要有片段，否则这个对比没意义：${v019}`)
  assert.equal(v019.includes('lines '), false, '兜底路径不许有行号')
  const perItem = (v020.length - v019.length) / items
  assert.ok(v020.length > v019.length, 'v0.20 应当多出片段信息（否则守卫是假的）')
  assert.ok(
    perItem <= SNIPPET_CHARS + 24,
    `R2 超预算：每条结果多出 ${perItem.toFixed(0)} 字符 > ${SNIPPET_CHARS + 24}`,
  )
  console.log(`    R2 实测：v0.20 ${v020.length} 字符 / v0.19 ${v019.length} 字符 = `
    + `${(v020.length / v019.length).toFixed(2)}×（${items} 条结果）`)
})

test('镜像常量：工具里的单文件上限与片段长度必须和宿主一致', () => {
  const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8')
  const toolSrc = src('../src/host/tool.js')
  const indexSrc = src('../src/host/index.js')
  const kb = Number((toolSrc.match(/const MAX_INDEXED_KB = (\d+)/) || [])[1])
  const bytesKb = Number((indexSrc.match(/const MAX_BODY_BYTES = (\d+) \* 1024/) || [])[1])
  assert.ok(Number.isFinite(kb) && Number.isFinite(bytesKb), '两处常量都要能解析出来')
  assert.equal(kb, bytesKb, `工具说 ${kb} KB，宿主实际读 ${bytesKb} KB`)
  const toolSnippet = Number((toolSrc.match(/const SNIPPET_CHARS = (\d+)/) || [])[1])
  assert.equal(toolSnippet, SNIPPET_CHARS, `工具渲染上限 ${toolSnippet} vs 评分侧 ${SNIPPET_CHARS}`)
})

test('renderToolText: 不传 readSnippet → 段落字段被忽略（渲染函数无副作用）', () => {
  const value = {
    mode: 'relevance', topic: '', total: 1,
    primary: [{ rel: 'a.md', title: '甲', summary: '', mtimeMs: 1, source: 'doc', reason: { code: 'direct', terms: [], fields: 0 }, snippet: '不该出现' }],
    supporting: [], related: [], totals: { matched: 1, total: 1 },
  }
  const text = renderToolText(value)
  assert.ok(!text.includes('不该出现'), '没给 readSnippet 时不该读 snippet')
  assert.ok(!text.includes('match:'))
})

test('renderToolText: 段落用 SNIPPET_CHARS 截，**不是**摘要那个 90', () => {
  const long = '丙'.repeat(200)
  const value = {
    mode: 'relevance', topic: '', total: 1,
    primary: [{ rel: 'a.md', title: '甲', summary: '', mtimeMs: 1, source: 'doc', reason: { code: 'direct', terms: [], fields: 0 }, snippet: long }],
    supporting: [], related: [], totals: { matched: 1, total: 1 },
  }
  const text = renderToolText(value, (item) => item.snippet)
  const matchLine = text.split('\n').find((l) => l.startsWith('   match: '))
  assert.ok(matchLine, '应当有 match 行')
  assert.ok(matchLine.length > 120, `段落不该被截到 90，实际 ${matchLine.length - 10}`)
})

test('renderToolText: 头部的命中数走 totals.matched —— 不能恒为 0', () => {
  const value = {
    mode: 'relevance', topic: '排序', total: 44,
    primary: [{ rel: 'a.md', title: '甲', summary: '', mtimeMs: 1, source: 'doc', reason: { code: 'titleMatch', terms: ['排序'], fields: 1 } }],
    supporting: [], related: [],
    totals: { matched: 32, total: 44 },
  }
  const head = renderToolText(value).split('\n')[0]
  assert.match(head, /32 matching of 44 documents and code files/, head)
  assert.ok(!head.includes('0 matching'), '头部不能写 0 而下面列着结果')
})

test('execute: 返回的 totals 带上 matched 与 total', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const out = await runTool(fakeExec(session))
  assert.ok(out.totals, '结果必须带 totals —— 渲染层靠它写头部的命中数')
  assert.equal(out.totals.total, 4, '样本工作区有 3 篇 Markdown + 1 个 package.json')
  assert.ok(out.totals.matched >= 1, `命中了应当 > 0，实际 ${out.totals.matched}`)
  const head = renderToolText(out).split('\n')[0]
  assert.ok(!head.includes('0 matching'), head)
})


function fakeBridge({ summary = () => 'Usage since the last pack: 0 reads', note = () => null } = {}) {
  const calls = []
  return {
    calls,
    bridge: {
      summary: (sessionId) => {
        calls.push({ fn: 'summary', sessionId })
        return summary(sessionId)
      },
      note: (sessionId, pack) => {
        calls.push({ fn: 'note', sessionId, pack })
        return note(sessionId, pack)
      },
    },
  }
}

test('audit: 不传 audit 时返回里没有 usage 键，桥一个方法都不许被碰', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const { bridge, calls } = fakeBridge()
  const out = await runTool(fakeExec(session), {}, { audit: bridge })
  assert.ok(!('usage' in out), '默认（不传 audit）时不许出现 usage 键')
  assert.deepEqual(calls, [], '默认时不许碰记账桥 —— 它默认不是观测者，是关闭的')
  assert.ok(allItems(out).length > 0, '少了 usage 不该影响排序结果')
})

test('audit: true 时先问 summary 再 note，并把这一行放进返回的 usage', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const { bridge, calls } = fakeBridge()
  const out = await runTool(fakeExec(session), { audit: true }, { audit: bridge })
  assert.equal(out.usage, 'Usage since the last pack: 0 reads')
  assert.deepEqual(
    calls.map((c) => c.fn),
    ['summary', 'note'],
    '顺序是契约：summary 报告的是**上一份**包，必须先问；note 记的是刚交出的这份',
  )
  const noted = calls.find((c) => c.fn === 'note')
  assert.equal(noted.sessionId, 'sess-tool-test', 'note 拿到的是会话 id')
  assert.equal(noted.root, undefined, 'v0.16：桥不再收工作区根（读路径由订阅回调自己归一化）')
  assert.equal(noted.hasSession, undefined, 'v0.16：桥不再收会话对象（它不再去拉事件）')
  assert.ok(noted.pack && noted.pack.totals, 'note 记的是刚交出去的那份包（含 totals）')
  assert.equal(noted.pack.totals.total, 4)
})

test('audit: 桥抛错 / 返回非字符串时，工具照常返回且不带 usage', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const boom = fakeBridge({
    summary: () => { throw new Error('记账坏了') },
    note: () => { throw new Error('记账坏了') },
  })
  const out = await runTool(fakeExec(session), { audit: true }, { audit: boom.bridge })
  assert.ok(!('usage' in out), '桥坏了就没有 usage —— 但不许把整次调用搞失败')
  assert.ok(allItems(out).length > 0, '排序结果必须照常给出')

  const weird = fakeBridge({ summary: () => 42, note: () => null })
  const out2 = await runTool(fakeExec(session), { audit: true }, { audit: weird.bridge })
  assert.ok(!('usage' in out2), '桥返回非字符串时当「没什么可说的」，不许把 42 塞进文本')

  const empty = fakeBridge({ summary: () => '' })
  const out3 = await runTool(fakeExec(session), { audit: true }, { audit: empty.bridge })
  assert.ok(!('usage' in out3), '空串同样不加这个键')
})

test('audit: 只给 audit 桥、没有会话（非 agent 调用方）时抛错照旧，不静默出空结果', async () => {
  const { bridge } = fakeBridge()
  await assert.rejects(
    () => runTool({}, { audit: true }, { audit: bridge }),
    /requires an owning agent session/,
  )
})

test('audit: audit 传字符串 "true" 不算数（只有真布尔才记账）', async () => {
  const session = fakeSession([userMessage(1, 'sidebar 相关性排序')])
  const { bridge, calls } = fakeBridge()
  const out = await runTool(fakeExec(session), { audit: 'true' }, { audit: bridge })
  assert.ok(!('usage' in out), '宽松的真值判断会让「字符串 true」也打开记账 —— 不接受')
  assert.deepEqual(calls, [])
})

test('registerKnitDocsTool: 第五个参数（记账桥）被透传给工具定义', () => {
  const { ctx, state } = fakeToolCtx()
  const { bridge } = fakeBridge()
  registerKnitDocsTool(ctx, scan, undefined, buildContextFor, bridge)
  assert.equal(state.definitions.length, 1)
  assert.deepEqual(Object.keys(state.definitions[0].parameters.properties), ['query', 'limit', 'audit', 'retrieval'])
})

test('renderToolText: 有 usage 时它单独占最后一行，且不影响三层正文', () => {
  const value = {
    mode: 'relevance', topic: '排序', total: 44,
    primary: [{ rel: 'a.md', title: '甲', summary: '摘要', mtimeMs: 1, source: 'doc', reason: { code: 'titleMatch', terms: ['排序'], fields: 1 } }],
    supporting: [], related: [],
    totals: { matched: 32, total: 44 },
    usage: 'Usage since the last pack: 2 reads',
  }
  const text = renderToolText(value)
  const lines = text.split('\n')
  assert.equal(lines[lines.length - 1], 'Usage since the last pack: 2 reads')
  assert.equal(lines[lines.length - 2], '', '摘要与 usage 之间留一个空行')
  assert.match(text, /甲/, '三层正文照旧')
  const without = renderToolText({ ...value, usage: undefined })
  assert.ok(!without.endsWith('\n'), without)
})


test('v0.23 工具面：默认（词法）调用不留痕迹 —— 值里没有 `retrieval`，渲染里没有那一行', async () => {
  const value = await runTool(fakeExec(fakeSession([userMessage(1, '相关性排序与 BM25')])))
  assert.equal('retrieval' in value, false, '不传 retrieval ⇒ 值里不许出现这个键')
  const text = renderToolText(value)
  assert.ok(!text.includes('Retrieval:'), `默认调用的输出不许提检索模式：${text.slice(0, 120)}`)
})

test('v0.23 工具面：要了 `hybrid` 而没有 provider ⇒ 如实写「已回退词法」（判据 5）', async () => {
  const value = await runTool(fakeExec(fakeSession([userMessage(1, '相关性排序与 BM25')])), { retrieval: 'hybrid' })
  assert.equal(typeof value.retrieval, 'string', '要了混合就必须写出实际模式')
  assert.match(value.retrieval, /fell back from hybrid \(no-provider\)/)
  const text = renderToolText(value)
  assert.match(text, /^Retrieval: lexical — fell back from hybrid \(no-provider\)$/m)
  for (const item of allItems(value)) assert.notEqual(item.reason.code, 'semantic')
})

test('v0.23 工具面：`semantic` 理由码有自己的说法，且**不许**落进 `related` 那句兜底话（判据 6）', () => {
  const value = {
    mode: 'relevance',
    topic: '语义检索',
    totals: { matched: 1, total: 2 },
    primary: [{
      rel: 'main.md', title: '主文档', summary: '摘要', mtimeMs: 0, kind: 'md', source: 'doc',
      reason: { code: 'titleMatch', terms: ['语义检索'], fields: 1, term: '语义检索' },
      provenance: 'retrieval',
    }],
    supporting: [],
    related: [{
      rel: 'sem.md', title: '语义文档', summary: '摘要', mtimeMs: 0, kind: 'md', source: 'doc',
      reason: { code: 'semantic', terms: [], fields: 0, term: '' },
      provenance: 'semantic',
    }],
  }
  const text = renderToolText(value)
  assert.match(text, /Why: semantic candidate/)
  assert.ok(
    !text.includes('related in the current workspace'),
    '`semantic` 必须有自己的说法 —— 落进兜底那句就是「无法验证的推断」（正是需求 §九 禁止的）',
  )
})
