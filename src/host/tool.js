/**
 * Knit · agent 文档工具（v0.7）
 *
 * 把一个**只读**工具交给模型：`knit_docs` —— 列出这个项目里已有的**文档与代码文件**，
 * 按与当前对话（或调用方给出的 query）的相关性排序。
 *
 * 解决的问题：agent 想引用项目里已有的文档时只能靠猜路径、或者把 glob 出来的
 * 路径一个个 read 试过去。而这份排序 Knit 每一轮**已经算好了**（面板在用），
 * 这里只是同一个结果**再开一个口子给模型**。
 *
 * ── 为什么不用 `defineTool` ───────────────────────────
 *
 * 官方的写法是 `import { defineTool } from '@deepseek-ai/dsh-tools'`。**这个包不能引**：
 * Knit 是被 `link:` 挂进 DSH profile 的，它的真实路径在 profile 的 `node_modules` **之外**，
 * 所以裸 Node 解析不到 `@deepseek-ai/*`（实测 `ERR_MODULE_NOT_FOUND`）。
 * 本机另外两个 `link:` 的开发插件同样是零依赖、从不 import DSH 的包。
 *
 * 所以这里**手写 `ToolDefinition`**。这不是猜：`defineTool` 的实现只是把参数
 * 规格编译成 JSON Schema 再包一层校验，产物就是下面这两个常量 —— 它们是
 * 用真实的 `parameterSchemaSpecToJsonSchema` / `valueSchemaSpecToJsonSchema`
 * 跑出来的结果照抄的。丢掉的那层参数校验由 `clampLimit` 等显式检查补上。
 *
 * 这样 Knit 保持**零依赖**（README 的承诺、也是装完不用 npm install 的前提），
 * 且在「开发目录 / clone / 装进 node_modules」三种布局下都能跑。
 *
 * ── 安全 ─────────────────────────────────────────────
 *
 * 只读。复用的是宿主那条已经加固过的扫描路径（工作区内、跳过 node_modules / .git / dist），
 * **不新增任何 HTTP 路由**，攻击面没有变大。结果里只出现工作区**相对**路径。
 */

export const TOOL_NAME = 'knit_docs'

export const DEFAULT_LIMIT = 5

export const MAX_LIMIT = 20

const SUMMARY_CHARS = 90

const SNIPPET_CHARS = 200

import { MAX_TOOL_RELATIONS_PER_ITEM } from './relations.js'


const MAX_INDEXED_KB = 256

const FULLTEXT_NOTE =
  `Every document and code file was searched in full (files over ${MAX_INDEXED_KB} KB are `
  + 'indexed only up to that size); images and videos have no searchable text.'

const DESCRIPTION = 'Project context for the current task, from the workspace documents and code: '
  + 'primary (read first) / supporting (evidence, implementation) / related, each with its '
  + 'matched passages (line range + snippet). '
  + 'Ranked by IDF-weighted relevance (or explicit query), then split '
  + 'by deterministic rules — prefer it to globbing or counting keyword hits. '
  + 'Reads the workspace; stores nothing, calls no model.'

const PARAMETERS = {
  type: 'object',
  properties: {
    query: {
      type: 'string',
      description: 'Optional search text. Omit to rank by the current conversation.',
    },
    limit: {
      type: 'integer',
      description: `How many documents to consider (1-${MAX_LIMIT}, default ${DEFAULT_LIMIT}). `
        + 'They are grouped into the context tiers, not returned as one flat list.',
    },
    audit: {
      type: 'boolean',
      description: 'Set true to append a one-line usage summary of the PREVIOUS context pack: '
        + 'whether its primary document has been read since, how many supporting documents were read, '
        + 'and how many reads fell outside the pack. Counts only — no scores, no confidence. '
        + 'Default false.',
    },
    retrieval: {
      type: 'string',
      enum: ['lexical', 'hybrid'],
      description: 'Retrieval mode. "lexical" (default) is pure local BM25 — no model calls, no network. '
        + '"hybrid" additionally asks the user-configured embedding provider for bounded semantic '
        + 'candidates; it falls back to lexical (with a stated reason) when no provider is configured '
        + 'or reachable. Semantic candidates never replace or re-rank the lexical results.',
    },
  },
}

const ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    rel: { type: 'string' },
    title: { type: 'string' },
    summary: { type: 'string' },
    mtimeMs: { type: 'integer' },
    source: { type: 'string', enum: ['impl', 'test', 'config', 'design', 'doc'] },
    kind: { type: 'string' },
    reason: {
      type: 'object',
      additionalProperties: false,
      properties: {
        code: {
          type: 'string',
          enum: [
            'direct', 'titleMatch', 'filenameMatch', 'summaryMatch', 'pathMatch', 'bodyMatch',
            'linkTarget', 'linkSource', 'related',
            'semantic',
          ],
        },
        terms: { type: 'array', items: { type: 'string' } },
        fields: { type: 'integer' },
        term: { type: 'string' },
      },
      required: ['code', 'terms', 'fields', 'term'],
    },
    provenance: { type: 'string', enum: ['retrieval', 'relation', 'manual', 'semantic'] },
    relations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          type: { type: 'string', enum: ['references', 'imports', 'tests', 'documents'] },
          dir: { type: 'string', enum: ['in', 'out'] },
          other: { type: 'string' },
          line: { type: 'integer' },
        },
        required: ['type', 'dir', 'other'],
      },
    },
    relationsTotal: { type: 'integer' },
    snippet: { type: 'string' },
    matches: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          startLine: { type: 'integer' },
          endLine: { type: 'integer' },
          startOffset: { type: 'integer' },
          endOffset: { type: 'integer' },
          terms: { type: 'array', items: { type: 'string' } },
          snippet: { type: 'string' },
        },
        required: ['startLine', 'endLine', 'startOffset', 'endOffset', 'terms', 'snippet'],
      },
    },
  },
  required: ['rel', 'title', 'summary', 'mtimeMs', 'kind', 'source', 'reason', 'provenance'],
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    mode: { type: 'string', enum: ['relevance', 'time'] },
    topic: { type: 'string' },
    total: { type: 'integer' },
    primary: { type: 'array', items: ITEM_SCHEMA },
    supporting: { type: 'array', items: ITEM_SCHEMA },
    related: { type: 'array', items: ITEM_SCHEMA },
    pinned: { type: 'array', items: ITEM_SCHEMA },
    totals: {
      type: 'object',
      additionalProperties: false,
      properties: {
        matched: { type: 'integer' },
        total: { type: 'integer' },
      },
      required: ['matched', 'total'],
    },
    retrieval: { type: 'string' },
    usage: { type: 'string' },
    docs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          rel: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'string' },
          mtimeMs: { type: 'integer' },
          snippet: { type: 'string' },
        },
        required: ['rel', 'title', 'summary', 'mtimeMs'],
      },
    },
  },
  required: ['mode', 'topic', 'total', 'primary', 'supporting', 'related'],
}

export function clampLimit(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_LIMIT
  const n = Math.trunc(value)
  if (n < 1) return 1
  if (n > MAX_LIMIT) return MAX_LIMIT
  return n
}

export function agentScope(exec) {
  const session = exec && exec.agent ? exec.agent.session : undefined
  const header = session && session.header ? session.header : undefined
  const root = header && typeof header.cwd === 'string' ? header.cwd : ''
  const sessionId = header && typeof header.id === 'string' ? header.id : ''
  return { root, sessionId, session }
}

function flatten(text, cap) {
  const flat = String(text == null ? '' : text).replace(/\s+/g, ' ').trim()
  return flat.length > cap ? `${flat.slice(0, cap)}…` : flat
}

function oneLine(text) {
  return flatten(text, SUMMARY_CHARS)
}

/**
 * 从**原文**里挑出「命中的那一段」，给模型判断「要不要读整篇」用（v0.11）。
 *
 * 三条设计约束，每条都有原因：
 *
 * 1. **在原文上切，不在 `haystack` 上切。** `haystack.body` 是 `.toLowerCase()` 过的
 *    （`index.js:240`），在它上面切会把 `BM25` 变成 `bm25` ——
 *    与「标签是你自己打的字，大小写原样保留」这条既有承诺直接冲突。
 * 2. **全文分块**（v0.20）。以前只看每篇前 2500 字，是为了与评分窗口对齐
 *    （否则会出现「排上来但段落里没命中词」）。窗口取消后评分看全文，这里也看全文 ——
 *    不过正常路径上命中片段已由 `passage.js` 在评分时算好（`doc.matches`），
 *    这个函数现在是「没有片段数据时的兜底」。
 * 3. **块太长时以命中词为中心截**，不是从头截 —— 否则命中那句话可能正好被截掉，
 *    段落就白给了。
 * 4. **跳过与标题重复的块。** 拿真实工作区试跑时发现的：一篇文档的 H1 标题里含全部命中词，
 *    于是「命中词最多的块」就是标题本身 —— 而标题**第 1 行已经给过了**。
 *    这种段落是纯浪费，正是要避免的「负收益」情形。
 *
 * 纯函数：不读盘、不看时钟、无副作用。抽不出命中段落时返回空串
 * （**不编造** —— 「没有命中」和「命中在别处」都不该被伪装成有一段）。
 *
 * @param {string} text - 文档**原文**
 * @param {string[]} terms - 命中词（来自 `scan()` 的 `keywords`，即语料里真实存在的词）
 * @param {{title?: string}} [options] - `title` 用于排除「与标题重复」的块
 * @returns {string} 命中段落（已压成单行、截断），或空串
 */
export function pickSnippet(text, terms, options = {}) {
  const source = String(text == null ? '' : text)
  const words = (Array.isArray(terms) ? terms : [])
    .map((term) => String(term == null ? '' : term).trim().toLowerCase())
    .filter(Boolean)
  if (!source || words.length === 0) return ''

  const norm = (s) => String(s).replace(/[#*|`>\s]+/g, ' ').trim().toLowerCase()
  const titleNorm = norm(options.title || '')

  const blocks = source.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean)
  if (blocks.length === 0) return ''

  const scored = blocks.map((block) => {
    const lower = block.toLowerCase()
    let hits = 0
    for (const word of words) if (lower.includes(word)) hits += 1
    return { block, hits, norm: norm(block) }
  })

  const usable = scored.filter((item) => !(titleNorm && item.norm && titleNorm.includes(item.norm)))
  if (usable.length === 0) return ''

  let best = null
  for (const item of usable) {
    if (item.hits > 0 && (best === null || item.hits > best.hits)) best = item
  }
  if (best === null) return ''

  const flat = best.block.replace(/\s+/g, ' ').trim()
  if (flat.length <= SNIPPET_CHARS) return flat

  const lowerFlat = flat.toLowerCase()
  let at = -1
  for (const word of words) {
    const found = lowerFlat.indexOf(word)
    if (found >= 0 && (at < 0 || found < at)) at = found
  }
  const maxStart = flat.length - SNIPPET_CHARS
  const start = at < 0 ? 0 : Math.max(0, Math.min(at - Math.floor(SNIPPET_CHARS / 3), maxStart))
  const head = start > 0 ? '…' : ''
  const tail = start < maxStart ? '…' : ''
  return `${head}${flat.slice(start, start + SNIPPET_CHARS).trim()}${tail}`
}

/**
 * 把 Context Pack 渲染成模型看的文本。
 *
 * **英文**：模型面向文本要的是词表稳定，不跟随界面语言 —— 官方工具
 * （`todo_write`、`present`）也都是英文硬编码。这不是 i18n 违约：
 * AGENTS.md §4.5 那条规则管的是**用户可见**文案，而这里由模型消费。
 *
 * **头部要说清「一共多少篇」**（v0.8）：真机验收里 agent 每次拿到结果都还要
 * 自己 `find` 一遍来确认没漏 —— 把总数写在第一行，是为了消掉这次多余的调用。
 *
 * **v0.14 改的是什么**：以前是一条按相关度排的平铺列表（`Top 5 of 23 …`），
 * 现在是一条**带层级的任务上下文**（Primary / Supporting / Related），
 * 每一项都带 `Why:`。真机上 agent 拿到平铺列表后仍然要自己判断
 * 「哪篇是主文档、哪篇只是背景」—— 那正是这一版要替它省掉的判断。
 *
 * @param {{mode: string, topic: string, total?: number, primary?: Array<object>,
 *   supporting?: Array<object>, related?: Array<object>,
 *   docs?: Array<object>}} value - 工具结果（兼容 v0.13 的 `docs` 形状，供时间序使用）
 * @param {Function} [readSnippet] - 可选：从一条结果里取它的命中段落（`doc.snippet`）。
 *   **注入成函数而不是直接读字段**，是为了让「段落从哪来」这件事留在 `execute` 里，
 *   渲染函数保持无副作用、可单测。
 * @returns {string} 文本
 */
export function renderToolText(value, readSnippet) {
  const mode = value && value.mode === 'relevance' ? 'relevance' : 'time'
  const topic = value && typeof value.topic === 'string' ? value.topic : ''
  const total = Number.isInteger(value && value.total) ? value.total : 0

  const files = (n) => `${n} document${n === 1 ? '' : 's'} and code file${n === 1 ? '' : 's'}`
  const EMPTY = 'No documents or code files found in the workspace.'

  if (mode !== 'relevance') {
    const docs = (value && Array.isArray(value.docs)) ? value.docs : []
    if (docs.length === 0) return EMPTY
    const scope = ` of ${files(total)}`
    return [`Not enough conversation to rank by relevance — showing the ${docs.length} most recently modified${scope}:`,
      ...docs.map((doc, index) => `${index + 1}. ${doc.rel} — ${doc.title}`)].join('\n')
  }

  const primary = (value && Array.isArray(value.primary)) ? value.primary : []
  const supporting = (value && Array.isArray(value.supporting)) ? value.supporting : []
  const related = (value && Array.isArray(value.related)) ? value.related : []
  const pinned = (value && Array.isArray(value.pinned)) ? value.pinned : []

  if (primary.length + supporting.length + related.length + pinned.length === 0) {
    if (total === 0) return EMPTY
    return [
      `No document or code file matched the current topic — 0 of ${files(total)} contain the query terms.`,
      FULLTEXT_NOTE,
    ].join('\n')
  }

  const matchLine = (item) => {
    const matches = item && Array.isArray(item.matches) ? item.matches : []
    const first = matches.find((m) => m && typeof m.snippet === 'string' && m.snippet)
    if (first) {
      const range = Number.isInteger(first.startLine) && Number.isInteger(first.endLine)
        ? `lines ${first.startLine}–${first.endLine} — ` : ''
      return `${range}${flatten(first.snippet, SNIPPET_CHARS)}`
    }
    const raw = typeof readSnippet === 'function' ? readSnippet(item) : ''
    return raw ? flatten(raw, SNIPPET_CHARS) : ''
  }

  const relationLine = (item) => {
    const list = item && Array.isArray(item.relations) ? item.relations : []
    return list
      .slice(0, MAX_TOOL_RELATIONS_PER_ITEM)
      .map((r) => {
        if (!r || !r.other) return ''
        const arrow = r.dir === 'in' ? '←' : '→'
        const at = Number.isInteger(r.line) ? `:${r.line}` : ''
        return `${String(r.type || 'related')} ${arrow} ${r.other}${at}`
      })
      .filter(Boolean)
      .join('; ')
  }

  const lines = (items) => items.map((item, index) => {
    const summary = oneLine(item.summary)
    const why = whyText(item.reason)
    const snippet = matchLine(item)
    const links = relationLine(item)
    return `${index + 1}. ${item.rel} — ${item.title}`
      + `${summary ? `\n   ${summary}` : ''}`
      + `${why ? `\n   Why: ${why}` : ''}`
      + `${links ? `\n   relations: ${links}` : ''}`
      + `${snippet ? `\n   match: ${snippet}` : ''}`
  })

  const out = []
  if (value && typeof value.retrieval === 'string' && value.retrieval) {
    out.push(`Retrieval: ${value.retrieval}`)
  }
  const matched = (value && value.totals && Number.isInteger(value.totals.matched))
    ? value.totals.matched : 0
  out.push(`Context for ${topic ? `「${topic}」` : 'the current conversation'}: `
    + `${matched} matching of ${files(total)}, split into `
    + 'primary / supporting / related by deterministic local rules (first-read order — '
    + 'not a flat relevance list; each tier is still ranked by IDF-weighted relevance):')

  if (pinned.length > 0) {
    out.push('', 'Pinned by the user (always in scope, in the order they were pinned):', ...lines(pinned))
  }
  if (primary.length > 0) {
    out.push('', 'Primary (read these first):', ...lines(primary))
  }
  if (supporting.length > 0) {
    out.push('', 'Supporting (evidence, implementation, next step):', ...lines(supporting))
  }
  if (related.length > 0) {
    out.push('', 'Related (background — do not start here):', ...lines(related))
  }
  const usage = (value && typeof value.usage === 'string') ? value.usage : ''
  if (usage) out.push('', usage)
  return out.join('\n')
}

function whyText(reason) {
  const code = reason && reason.code ? String(reason.code) : ''
  const terms = reason && Array.isArray(reason.terms) ? reason.terms.join(', ') : ''
  switch (code) {
    case 'direct': return terms ? `direct topic match in the title (${terms})` : 'direct topic match in the title'
    case 'titleMatch': return terms ? `matched in the title (${terms})` : 'matched in the title'
    case 'filenameMatch': return terms ? `matched in the filename (${terms})` : 'matched in the filename'
    case 'summaryMatch': return terms ? `matched in the summary (${terms})` : 'matched in the summary'
    case 'pathMatch': return terms ? `matched in the path (${terms})` : 'matched in the path'
    case 'bodyMatch': return terms ? `matched in the body (${terms})` : 'matched in the body'
    case 'linkTarget': return 'referenced by a primary document'
    case 'linkSource': return 'references a primary document'
    case 'semantic': return 'semantic candidate (title / summary similarity — no keyword match)'
    default: return 'related in the current workspace'
  }
}

function auditSummary(audit, sessionId) {
  if (!audit || typeof audit.summary !== 'function' || !sessionId) return ''
  try {
    const line = audit.summary(sessionId)
    return typeof line === 'string' ? line : ''
  } catch {
    return ''
  }
}

export function knitDocsDefinition(scan, read, contextFor, audit) {
  async function snippetFor(root, rel, terms, title) {
    if (typeof read !== 'function' || !rel || terms.length === 0) return ''
    try {
      const doc = await read(root, rel)
      if (!doc || doc.ok !== true) return ''
      return pickSnippet(doc.text, terms, { title })
    } catch {
      return ''
    }
  }

  return {
    name: TOOL_NAME,
    description: DESCRIPTION,
    parameters: PARAMETERS,
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => [{
        type: 'text',
        text: renderToolText(value, (item) => (item && item.snippet) || ''),
      }],
    },
    async execute(args, exec) {
      const { root, sessionId, session } = agentScope(exec)

      if (!root) throw new Error(`${TOOL_NAME} requires an owning agent session with a workspace root`)

      const query = typeof (args && args.query) === 'string' ? args.query.trim() : ''
      const limit = clampLimit(args && args.limit)
      const auditRequested = !!(args && args.audit === true)

      const retrieval = args && args.retrieval === 'hybrid' ? 'hybrid' : 'lexical'

      const payload = await scan(root, limit, {
        session,
        sessionId,
        sort: 'relevance',
        query,
        retrieval,
        kind: 'context',
      })

      const semantic = payload.semantic && typeof payload.semantic === 'object' ? payload.semantic : null
      const retrievalLine = (retrieval !== 'hybrid' || !semantic)
        ? null
        : (semantic.mode === 'hybrid'
          ? `hybrid (semantic candidates: ${Number(semantic.candidates) || 0})`
          : `lexical — fell back from hybrid (${semantic.reason || 'unavailable'})`)

      const terms = Array.isArray(payload.keywords) ? payload.keywords : []

      const snippetOf = async (item) => {
        const own = (item.reason && Array.isArray(item.reason.terms)) ? item.reason.terms : []
        return snippetFor(root, item.rel, own, item.title)
      }

      if (payload.mode !== 'relevance') {
        const recent = await Promise.all((payload.docs || []).map(async (doc) => {
          const row = {
            rel: String(doc.rel || ''),
            title: String(doc.title || ''),
            summary: doc.summary == null ? '' : String(doc.summary),
            mtimeMs: Number.isFinite(doc.mtimeMs) ? Math.trunc(doc.mtimeMs) : 0,
          }
          const snippet = await snippetFor(root, row.rel, terms, row.title)
          if (snippet) row.snippet = snippet
          return row
        }))
        return {
          mode: 'time',
          topic: '',
          total: Number.isInteger(payload.total) ? payload.total : 0,
          ...(retrievalLine ? { retrieval: retrievalLine } : {}),
          primary: [],
          supporting: [],
          related: [],
          docs: recent,
        }
      }

      const pack = typeof contextFor === 'function'
        ? await contextFor(root, {
          ranked: Array.isArray(payload.ranked) ? payload.ranked : [],
          topic: payload.topic,
          task: payload.task,
          total: Number.isInteger(payload.total) ? payload.total : 0,
        })
        : { mode: 'relevance', topic: payload.topic || '', total: 0, primary: [], supporting: [], related: [] }

      const project = (item) => {
        const row = {
          ...item,
          mtimeMs: Number.isFinite(item.mtimeMs) ? Math.trunc(item.mtimeMs) : 0,
        }
        if (Array.isArray(row.relations) && row.relations.length > MAX_TOOL_RELATIONS_PER_ITEM) {
          row.relationsTotal = Number.isInteger(row.relationsTotal) ? row.relationsTotal : row.relations.length
          row.relations = row.relations.slice(0, MAX_TOOL_RELATIONS_PER_ITEM)
        }
        return row
      }

      const matchesByRel = new Map()
      for (const doc of (Array.isArray(payload.ranked) ? payload.ranked : [])) {
        if (Array.isArray(doc.matches) && doc.matches.length > 0) {
          matchesByRel.set(String(doc.rel || ''), doc.matches)
        }
      }

      const withSnippets = async (items) => Promise.all(items.map(async (raw) => {
        const item = project(raw)
        const matches = matchesByRel.get(String(item.rel || ''))
        if (matches) {
          const first = matches.find((m) => m && typeof m.snippet === 'string' && m.snippet)
          return first ? { ...item, matches, snippet: first.snippet } : { ...item, matches }
        }
        const snippet = await snippetOf(item)
        return snippet ? { ...item, snippet } : item
      }))

      const usage = auditRequested ? auditSummary(audit, sessionId) : ''
      if (auditRequested && audit && typeof audit.note === 'function' && sessionId) {
        try {
          audit.note(sessionId, pack)
        } catch {
        }
      }

      return {
        mode: 'relevance',
        topic: typeof pack.topic === 'string' ? pack.topic : '',
        total: Number.isInteger(pack.totals && pack.totals.total) ? pack.totals.total : 0,
        ...(retrievalLine ? { retrieval: retrievalLine } : {}),
        totals: {
          matched: Number.isInteger(pack.totals && pack.totals.matched) ? pack.totals.matched : 0,
          total: Number.isInteger(pack.totals && pack.totals.total) ? pack.totals.total : 0,
        },
        primary: await withSnippets(pack.primary || []),
        supporting: await withSnippets(pack.supporting || []),
        related: await withSnippets(pack.related || []),
        ...(Array.isArray(pack.pinned) && pack.pinned.length > 0
          ? { pinned: await withSnippets(pack.pinned) }
          : {}),
        ...(usage ? { usage } : {}),
      }
    },
  }
}

export function registerKnitDocsTool(ctx, scan, read, contextFor, audit) {
  return ctx.tools.register(knitDocsDefinition(scan, read, contextFor, audit))
}
