/**
 * Knit · **上下文装配**（v0.14）
 *
 * ## 这一层是干什么的
 *
 * Retrieval 回答「哪几篇跟这段对话最像」，本模块回答**另一个问题**：
 *
 * > 这个任务，项目里哪些东西**最值得先看**，哪些是证据与实现支撑，哪些只是相关资料。
 *
 * 它是一层**纯投影**：输入是 `rankByRelevance()` 已经算好的名次与命中词、
 * 以及 `links.js` 已经解出来的引用图，输出是三层 Context Pack。
 * **不重新扫工作区、不重新打分、不引入新的相似度。**
 *
 * ## 三条硬约束（都是产品决定，不是实现细节）
 *
 * 1. **零模型、零网络。** 分层全部由下面的确定性规则算出，每一层都能说出
 *    「它凭什么在这里」。不是 embedding，不是 LLM rerank，不是「AI 判断」。
 * 2. **不出新分数。** 对外只给名次与理由，不给 `contextScore = 87.6` ——
 *    相关度是相对量，名次本身就是答案（v0.5 起就守着的口径，见 AGENTS.md §6.6）。
 * 3. **确定性。** 相同输入必然产出逐字相同的顺序。所有并列都有显式兜底键。
 *
 * ## 三层各自的判据
 *
 * | 层 | 什么时候进 | 上限 |
 * |---|---|---|
 * | **Primary**（主要上下文） | 命中，**且**有「落脚点」（有个话题词命中标题或摘要），**且**相关度不是背景噪音（≥ 最高分的 30%） | 3 |
 * | **Supporting**（辅助上下文） | 对某个「焦点词」有**深入命中**（该词不止一篇在讲，而且这一篇是把它**讲得最多**的那一篇）；**或**与某个 Primary 有引用关系 | 5 |
 * | **Related**（相关上下文） | 其余有命中的条目，然后才是其余的引用邻居与零命中项 | 12 |
 *
 * 两个概念都是**可解释、无阈值**的，这是这一层能用一句话讲清的前提：
 *
 * - **落脚点**：作者把话题词写进了标题或摘要 —— 这是「这篇就是在讲这件事」的
 *   最直接的作者信号。只在正文里提到一次不算。
 * - **焦点词**：一个话题词在这批结果里**至少两篇**命中。只在一篇里出现的词
 *   要么是罕见词（那一篇就是答案），要么是噪音；只有「不止一篇在讲」的词
 *   才能把一个正文命中抬到 Supporting。用**结果集内部**的提及次数而不是语料频率，
 *   是因为前者与「这批结果正在讨论什么」严格同源，不用挑一个 df 比例。
 * - **深入命中（docHit）**：焦点词还不够，这一篇得是把它**讲得最多**的那一篇
 *   （正文字频等于全批最大，且至少 2 次）。这一条是实测补的，也是整个分层里
 *   最关键的一条 —— 它把「什么话题都提一句」的归档长文彻底挡住：
 *   长文里每个话题词各出现一次，而真正在讲这件事的文档最少也有两三次。
 *   没有它，长文会出现在**每一条**任务的 Supporting 里，把真正的支撑材料挤掉。
 *
 * ⚠️ 这套规则是**实测调出来的**，不是拍脑袋。三条真实教训：
 *   1. 只要求「命中 ≥2 个话题词」时，满篇话题词的 `CHANGELOG.md` 与
 *      「什么话题都提一句」的长归档会霸占 Primary（实测：任务 2/4/7 全红）。
 *      ⇒ Primary 必须有落脚点。
 *   2. 落脚点单独用也不够：摘要里正好出现话题词的文档也会被抬进 Primary
 *      （实测任务 3 / 9 / 10 全红）。⇒ 再加一条相对强度下限。
 *   4. 只看「有没有出现」还不够：每个话题词各提一句的归档长文会进每一条任务的
 *      Supporting。⇒ 焦点词还要在正文里出现 ≥2 次（`STRONG_BODY_TF`）。
 *   3. 强度下限**不能太高**：「取一半」会误杀同一话题下的第二篇
 *      （实测任务 5 的第二篇只有最高分的 27%）。取 30% 刚好分开两者。
 *
 * ## 引用关系只是上下文信号，不是「更相关」
 *
 * `links.js` 的文件头已经用实测写过：把引用图当排序信号**补不上**词面错配那个缺口
 * （目标文档 BM25 第 45 名 → 融合后最好第 8 名，从未进 top-5）。
 * 所以这里**不许**引用关系把一篇文档抬进 Primary —— 它只能把一篇文档
 * 放进 Supporting / Related。反过来，「被 Primary 引用」是个很强的**阅读顺序**信号：
 * 你读主文档时就会看到那条路径，它就是下一步该打开的东西。
 *
 * ## 已知边界（不要读成缺陷报告，是如实记录）
 *
 * - **不做符号级理解。** v0.19 起代码文件可以进语料，但进来的只是
 *   「文件名 + 路径 + 正文前 N 字符」这一层词面信息 —— **没有 AST、没有符号表、
 *   没有调用图**（那是后续 Deep Retrieval 的方向，不是 v0.19）。所以
 *   「Supporting = 实现文件」现在可以由**代码文件本身**承担，但它凭什么进这一层
 *   仍然是 BM25 的命中，不是「谁调用了谁」。
 * - **不做任务理解。** `task` 字段是**引用**，不是推断：它由调用方传入
 *   （`index.js` 取「最新一条有实质内容的用户消息」原文），本模块只负责透传，
 *   **永远不生成**任务描述 —— 那需要模型，违反约束 1。
 *   没有可引用的用户消息时它就是空串，界面与工具都照常工作。
 * - **媒体不参与分层。** 图片/视频的 haystack 只有文件名，命中即命中，
 *   但把它们排进「先看哪几篇」没有意义，所以不放进 Context Pack。
 * - **不判断「够不够」**。Primary 一篇都没有也要照常交付（三层全空就是全空）——
 *   硬凑一篇「看起来像主文档的」是编造。`MAX_PRIMARY = 1` 是上限，不是指标。
 */

import { KIND_CODE } from './classification.js'
import { MAX_RELATIONS_PER_ITEM, relationsOf } from './relations.js'


export const MAX_PRIMARY = 1

export const MAX_SUPPORTING = 3

export const MAX_RELATED = 5

const PRIMARY_MIN_SHARE = 0.3

const FOCUS_MIN_DOCS = 2

const STRONG_BODY_TF = 2

const FOCUS_WINDOW = 8


const SOURCE_RULES = [
  { type: 'test', re: /(^|[\/-])(test|tests|spec|specs|__tests__|eval|evals|fixtures?)([\/-]|$)|[.-](test|spec)\.|fixture/i },
  { type: 'config', re: /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|cordis\.patch\.yml|tsconfig|\.github)(\/|$|\.)|(^|\/)(config|settings|manifest)/i },
  { type: 'design', re: /(sdd|prd|rfc|adr|design|spec-|方案|设计|决策|复盘)/i },
  { type: 'impl', re: /(^|\/)(src|lib|host|client|impl|runtime)(\/|$)|(^|\/)(api|tool|links|relevance|context|index)[\w.-]*\.md$/i },
  { type: 'doc', re: /(^|\/)(docs?|guide|manual|readme|changelog|notes?)[\w.-]*\.md$|readme|changelog|\.md$/i },
]

export function sourceTypeOf(rel) {
  const value = String(rel || '')
  if (!value) return 'doc'
  for (const rule of SOURCE_RULES) {
    if (rule.re.test(value)) return rule.type
  }
  return 'doc'
}


function neighboursOf(graph, rel) {
  const out = new Set()
  if (!graph || !(graph.out instanceof Map) || !(graph.in instanceof Map)) return out
  for (const side of [graph.out.get(rel), graph.in.get(rel)]) {
    if (!(side instanceof Set)) continue
    for (const other of side) {
      if (other && other !== rel) out.add(other)
    }
  }
  return out
}


function fieldCount(fields) {
  if (!fields) return 0
  return (fields.title ? 1 : 0) + (fields.summary ? 1 : 0) + (fields.body ? 1 : 0)
}

/**
 * 给一篇文档算「它凭什么在这个包里」。
 *
 * 返回值是一个**结构化理由**：`{ code, terms, fields }`。
 * 文案不由宿主生成 —— 宿主只给码，界面语言由客户端词典负责（AGENTS.md §4.5）。
 *
 * 判定顺序是**固定的**，所以同一篇文档每次拿到同一个理由：
 *
 *   1. `direct`      —— 命中标题，且命中 ≥2 个话题词：作者把它写进标题、你还问了不止一个词
 *   2. `titleMatch`  —— 命中标题（**代码**文件名沿用同一条判据，码是 `filenameMatch`）
 *   3. `summaryMatch`—— 命中摘要（没有标题命中时；**代码**的「摘要」是所在目录，
 *                        码是 `pathMatch`）
 *   4. `bodyMatch`   —— 只在正文命中（`fields` 是**焦点词**的正文命中个数，能区分
 *                        「真的在讲」与「正文里蹭了一下」，且不暴露 BM25 分数）
 *   5. `linkTarget`  —— 被某个 Primary 引用
 *   6. `linkSource`  —— 引用了某个 Primary
 *   7. `related`     —— 兜底：名次靠后的命中项
 *   8. `semantic`    —— **v0.23**：语义候选补进来的（`raw === 0`、由 `doc.semantic` 标记）。
 *                       它**只可能**出现在「相关」层，而且**只追加在最后** —— 见下面 `semanticOnly`。
 *
 * v0.19 给代码换的只是**两个码的名字**，不是两套判据 —— 命中位置完全一样
 * （文件名占的是 `title` 槽、目录占的是 `summary` 槽，见 `index.js` 的 `readCode()`）。
 * 换名字是为了让界面能说人话：对 `context-manager.ts` 说「标题命中」是错的，
 * 它的「标题」就是文件名。**判据没有分叉，只有称谓分叉。**
 *
 * @param {object} doc - 记录（`{rel, kind, matchedTerms}`；`matchedTerms[].fields` 是字段位图）
 * @param {{linkTarget?:boolean, linkSource?:boolean, semantic?:boolean}} [links] - 与 Primary 的关系；
 *   `semantic` = v0.23 的「这条是语义候选补进来的」（只有在词法 / 关系证据都没有时才认它）
 * @returns {{code:string, terms:string[], fields:number, term:string}} 理由
 */
export function explainContext(doc, links = {}) {
  const terms = Array.isArray(doc && doc.matchedTerms) ? doc.matchedTerms : []
  const isCode = Boolean(doc && doc.kind === KIND_CODE)
  const names = terms.map((t) => t.term)
  const merged = { title: false, summary: false, body: false }
  let titleTerm = ''
  let bodyTerm = ''
  let bodyHits = 0
  for (const entry of terms) {
    const fields = entry.fields || {}
    if (fields.title) {
      merged.title = true
      if (!titleTerm) titleTerm = entry.term
    }
    if (fields.summary) merged.summary = true
    if (fields.body) {
      merged.body = true
      bodyHits += 1
      if (!bodyTerm) bodyTerm = entry.term
    }
  }
  const total = fieldCount(merged)

  if (merged.title) {
    return {
      code: merged.title && names.length >= 2
        ? 'direct'
        : (isCode ? 'filenameMatch' : 'titleMatch'),
      terms: names,
      fields: total,
      term: titleTerm || names[0] || '',
    }
  }
  if (merged.summary) {
    return { code: isCode ? 'pathMatch' : 'summaryMatch', terms: names, fields: total, term: names[0] || '' }
  }
  if (names.length > 0) {
    return { code: 'bodyMatch', terms: names, fields: bodyHits, term: bodyTerm || names[0] }
  }
  if (links.linkTarget) return { code: 'linkTarget', terms: [], fields: 0, term: '' }
  if (links.linkSource) return { code: 'linkSource', terms: [], fields: 0, term: '' }
  if (links.semantic === true) return { code: 'semantic', terms: [], fields: 0, term: '' }
  return { code: 'related', terms: [], fields: 0, term: '' }
}

const REASON_ORDER = {
  direct: 0,
  titleMatch: 1,
  filenameMatch: 1,
  summaryMatch: 2,
  pathMatch: 2,
  bodyMatch: 3,
  linkTarget: 4,
  linkSource: 5,
  related: 6,
  semantic: 7,
}

const RELATION_REASON = new Set(['linkTarget', 'linkSource', 'related'])


/**
 * 从一次检索结果装配出 Context Pack。
 *
 * **纯函数**：不读盘、不看时钟、不发请求。`ranked` 必须是
 * `rankByRelevance()` 的文档数组（已按相关度降序，且带 `matchedTerms`）。
 *
 * @param {object} input - 装配输入
 * @param {Array<object>} input.ranked - 相关度降序的文档（`rankByRelevance().docs`）
 * @param {string} [input.topic] - 当前话题标签（`topicLabel()` 的产物）
 * @param {object} [input.graph] - `buildLinkGraph()` 的产物；不给就退化成「只看命中」
 * @param {Map<string, Array<object>>} [input.relations] - v0.21：`buildRelationFacts()`
 *   的 `incident`（谁提到谁）。**只用来给已经进包的条目补一段可核验的关系**，
 *   不参与任何分层判断；不给就是「这个包不投影关系」。
 * @param {number} [input.maxPrimary] - 覆盖 Primary 上限（默认 `MAX_PRIMARY` = 1）
 * @param {number} [input.maxSupporting] - 覆盖 Supporting 上限（默认 `MAX_SUPPORTING` = 3）
 * @param {number} [input.maxRelated] - 覆盖 Related 上限（默认 `MAX_RELATED` = 5）
 * @param {number} [input.total] - 整个工作区一共有多少篇（只进 `totals.total`）
 * @param {string} [input.task] - 当前任务的**原文引用**（最新一条有实质内容的用户消息）。
 *   本模块不生成它、也不改写它；不给就是空串。
 * @returns {object} Context Pack（见文件头；`items` 里只有 `rel/title/summary/mtimeMs/kind/source/reason`）
 */
export function buildContext(input = {}) {
  const ranked = Array.isArray(input.ranked) ? input.ranked.filter(Boolean) : []
  const graph = input.graph
  const incident = input.relations instanceof Map ? input.relations : null
  const topic = typeof input.topic === 'string' ? input.topic : ''
  const task = typeof input.task === 'string' ? input.task : ''
  const capPrimary = Number.isInteger(input.maxPrimary) && input.maxPrimary > 0
    ? input.maxPrimary : MAX_PRIMARY
  const capSupporting = Number.isInteger(input.maxSupporting) && input.maxSupporting > 0
    ? input.maxSupporting : MAX_SUPPORTING
  const capRelated = Number.isInteger(input.maxRelated) && input.maxRelated > 0
    ? input.maxRelated : MAX_RELATED

  const topRaw = ranked.reduce((max, doc) => Math.max(max, Number(doc.raw) || 0), 0)

  const records = ranked.map((doc, index) => {
    const terms = Array.isArray(doc.matchedTerms) ? doc.matchedTerms : []
    const fields = { title: false, summary: false, body: false }
    for (const entry of terms) {
      const f = entry.fields || {}
      if (f.title) fields.title = true
      if (f.summary) fields.summary = true
      if (f.body) fields.body = true
    }
    const raw = Number(doc.raw) || 0
    return {
      rel: String(doc.rel || ''),
      title: String(doc.title || doc.name || doc.rel || ''),
      summary: doc.summary == null ? '' : String(doc.summary),
      mtimeMs: Number.isFinite(doc.mtimeMs) ? doc.mtimeMs : 0,
      kind: doc.kind || 'md',
      source: sourceTypeOf(doc.rel),
      terms: terms.map((t) => t.term),
      termFields: terms.map((t) => ({ term: t.term, fields: t.fields || {} })),
      passageTf: doc.passageTf && typeof doc.passageTf === 'object' ? doc.passageTf : null,
      fields,
      raw,
      strength: topRaw > 0 ? raw / topRaw : 0,
      rank: index,
      semantic: doc.semantic === true,
    }
  })

  const hit = records.filter((r) => r.raw > 0)

  const semanticOnly = records.filter((r) => r.raw === 0 && r.semantic === true)

  const mentionCount = new Map()
  for (const record of records.slice(0, FOCUS_WINDOW)) {
    for (const term of record.terms) mentionCount.set(term, (mentionCount.get(term) || 0) + 1)
  }
  const isFocusTerm = (term) => (mentionCount.get(term) || 0) >= FOCUS_MIN_DOCS

  const grounded = (record) => record.fields.title || record.fields.summary

  const passageTfIn = (record, term) => {
    const tf = record.passageTf
    if (!tf || typeof tf !== 'object') return null
    const v = tf[term]
    return Number.isFinite(v) ? v : null
  }

  const maxBodyTf = new Map()
  const maxPassageTf = new Map()
  for (const record of records) {
    for (const entry of record.termFields) {
      const f = entry.fields || {}
      if (!f.body) continue
      const tf = f.bodyTf || 0
      const best = maxBodyTf.get(entry.term) || 0
      if (tf > best) maxBodyTf.set(entry.term, tf)
      const pt = passageTfIn(record, entry.term)
      if (pt != null) {
        const bestPt = maxPassageTf.get(entry.term) || 0
        if (pt > bestPt) maxPassageTf.set(entry.term, pt)
      }
    }
  }
  const isDocHit = (record) => record.termFields.some((entry) => {
    const f = entry.fields || {}
    if (!f.body) return false
    const pt = passageTfIn(record, entry.term)
    if (pt != null) return pt >= STRONG_BODY_TF && pt >= (maxPassageTf.get(entry.term) || 0)
    const tf = f.bodyTf || 0
    return tf >= STRONG_BODY_TF && tf >= (maxBodyTf.get(entry.term) || 0)
  })

  const primary = []
  const bodyOnly = []
  for (const record of hit) {
    const qualifies = grounded(record) && record.strength >= PRIMARY_MIN_SHARE
    if (qualifies && primary.length < capPrimary) primary.push(record)
    else bodyOnly.push(record)
  }

  primary.sort((a, b) => a.rank - b.rank)

  const primaryRels = new Set(primary.map((r) => r.rel))

  const supporting = []
  const seenSupporting = new Set(primaryRels)
  for (const record of bodyOnly) {
    if (supporting.length >= capSupporting) break
    if (!isDocHit(record)) continue
    if (seenSupporting.has(record.rel)) continue
    seenSupporting.add(record.rel)
    supporting.push({ record, linkTarget: false, linkSource: false })
  }

  const byRel = new Map(records.map((r) => [r.rel, r]))
  const linkedToPrimary = []
  if (graph instanceof Object && supporting.length < capSupporting) {
    const seenLink = new Set()
    for (const anchor of primary) {
      for (const other of neighboursOf(graph, anchor.rel)) {
        if (seenLink.has(other) || primaryRels.has(other)) continue
        seenLink.add(other)
        const record = byRel.get(other)
        if (!record) continue
        linkedToPrimary.push({
          record,
          linkTarget: (graph.out.get(anchor.rel) || new Set()).has(other),
          linkSource: (graph.in.get(anchor.rel) || new Set()).has(other),
        })
      }
    }
  }
  for (const entry of linkedToPrimary) {
    if (supporting.length >= capSupporting) break
    if (seenSupporting.has(entry.record.rel)) continue
    seenSupporting.add(entry.record.rel)
    supporting.push(entry)
  }

  const related = []
  const seenRelated = new Set([...seenSupporting])
  for (const record of hit) {
    if (related.length >= capRelated) break
    if (seenRelated.has(record.rel)) continue
    seenRelated.add(record.rel)
    related.push({ record, linkTarget: false, linkSource: false })
  }
  if (graph instanceof Object && related.length < capRelated) {
    for (const anchor of primary) {
      for (const other of neighboursOf(graph, anchor.rel)) {
        if (related.length >= capRelated) break
        if (seenRelated.has(other)) continue
        const record = byRel.get(other)
        if (!record) continue
        seenRelated.add(other)
        related.push({
          record,
          linkTarget: (graph.out.get(anchor.rel) || new Set()).has(other),
          linkSource: (graph.in.get(anchor.rel) || new Set()).has(other),
        })
      }
    }
  }
  for (const record of semanticOnly) {
    if (related.length >= capRelated) break
    if (seenRelated.has(record.rel)) continue
    seenRelated.add(record.rel)
    related.push({ record, linkTarget: false, linkSource: false, semantic: true })
  }

  const project = (entry) => {
    const record = entry.record
    const reason = explainContext(
      { rel: record.rel, kind: record.kind, matchedTerms: record.termFields },
      entry,
    )
    const item = {
      rel: record.rel,
      title: record.title,
      summary: record.summary,
      mtimeMs: record.mtimeMs,
      kind: record.kind,
      source: record.source,
      reason,
      provenance: reason.code === 'semantic'
        ? 'semantic'
        : (RELATION_REASON.has(reason.code) ? 'relation' : 'retrieval'),
    }
    if (incident) {
      const found = relationsOf(incident, record.rel, MAX_RELATIONS_PER_ITEM)
      if (found.relations.length > 0) {
        item.relations = found.relations
        if (found.total > found.relations.length) item.relationsTotal = found.total
      }
    }
    return item
  }

  const orderTier = (entries) => entries
    .map((entry) => ({ entry, item: project(entry) }))
    .sort((a, b) => {
      if (a.entry.record.rank !== b.entry.record.rank) return a.entry.record.rank - b.entry.record.rank
      const ra = REASON_ORDER[a.item.reason.code] ?? 99
      const rb = REASON_ORDER[b.item.reason.code] ?? 99
      if (ra !== rb) return ra - rb
      return a.item.rel < b.item.rel ? -1 : a.item.rel > b.item.rel ? 1 : 0
    })
    .map((wrapped) => wrapped.item)

  const primaryItems = orderTier(primary.map((r) => ({ record: r, linkTarget: false, linkSource: false })))
  const supportingItems = orderTier(supporting)
  const relatedItems = orderTier(related)

  return {
    mode: 'relevance',
    topic,
    task,
    primary: primaryItems,
    supporting: supportingItems,
    related: relatedItems,
    totals: {
      primary: primaryItems.length,
      supporting: supportingItems.length,
      related: relatedItems.length,
      matched: hit.length,
      total: Number.isInteger(input.total) && input.total >= 0 ? input.total : records.length,
    },
  }
}

