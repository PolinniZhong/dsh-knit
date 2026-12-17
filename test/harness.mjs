import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const CLIENT_PATH = fileURLToPath(new URL('../src/client/client.js', import.meta.url))

export function loadClientModule(options = {}) {
  const usePrimitives = options.primitives !== false
  const useHighlighter = usePrimitives && options.noHighlighter !== true

  let captured = null
  globalThis.window = {
    __ModuleLoader__: { load(registration) { captured = registration } },
    localStorage: {
      _v: new Map(),
      getItem(k) { return this._v.has(k) ? this._v.get(k) : null },
      setItem(k, v) { this._v.set(k, String(v)) },
    },
    addEventListener() {},
    removeEventListener() {},
    innerHeight: 800,
    innerWidth: 1024,
  }

  const markdownCalls = []
  const highlightCalls = []
  const highlightCodes = []
  const primitives = {
    MarkdownText: globalThis.__knitReact.memo(function MarkdownText(props) {
      markdownCalls.push(props)
      return { type: 'MarkdownText', props, children: [] }
    }),
  }
  if (useHighlighter) {
    primitives.useCodeHighlighter = function useCodeHighlighter(language) {
      highlightCalls.push(language)
      return (code) => {
        highlightCodes.push(String(code))
        return String(code).split('\n').map((line) => (
          line === ''
            ? []
            : line.split(/(\s+)/).filter((part) => part !== '').map((text, i) => ({
              text,
              style: { color: i % 2 === 0 ? 'var(--shiki-token-keyword)' : 'var(--shiki-token-plain)' },
            }))
        ))
      }
    }
  }

  const requireStub = (spec) => {
    if (spec === 'react') return globalThis.__knitReact
    if (spec === '@deepseek-ai/dsh-client-ui-primitives') {
      if (!usePrimitives) throw new Error('（测试）ui-primitives 不可用')
      return primitives
    }
    throw new Error(`unexpected require: ${spec}`)
  }

  const source = readFileSync(CLIENT_PATH, 'utf8')
    .replace(
      "module.exports.inject = ['slots', 'locale']",
      'module.exports.__test = { KnitBody, OfficialTabBody, BetterSidebarTabBody, '
        + 'sessionFileAddress, relTime, resolveRelative, pathImagesFor, clampRatio, splitRelPath, '
        + 'openKnitPanel, makeEntryButton, KnitGlyph, KnitTitle, KNIT_ICON_PATH, openLocalPath, '
        + 'requestPreview, fmtDuration, readKindPref, mediaUrl, isMedia, mediaLayoutFor, '
        + 'nextIndexFor, docOptionId, planRowMotion, mergeGhostRows, motionAllowed, settleEnterAnim, motionShift, '
        + 'rowLayoutPoint, applyRowFlips, '
        + 'fmtRange, firstMatchOf, anchorBandFor, '
        + 'docNeedleText, docAnchorNeedles, docPickOffset, scrollToDocAnchor, DocPane, '
        + 'findRanges, normalizedIndexMap, stepFindIndex, paintFindMarks, clearFindMarks, scrollMarkIntoView, PreviewPanel, '
        + 'parseFavorites, favoriteRelsFor, toggleFavoriteList, orderFavorites, MediaCard, FAV_KEY, '
        + 'hoverShotBox, HOVER_SHOT_MAX, HOVER_SHOT_GAP, HOVER_SHOT_MARGIN, HOVER_SHOT_DELAY_MS, '
        + 'lightboxRail, LIGHTBOX_RAIL, LIGHTBOX_RAIL_LEAD, '
        + 'contentRect, pctFromPoint, pointFromPct, normalizeComments, nextNumber, commentSummary, '
        + 'commentLines, anchorIdFor, shaOfDoc, commentsFor, withComments, '
        + 'contentViewportOf, commentPopoverBox, composerState, caretToEnd, changeStatusOfFile, changeDocsOf, KIND_CHANGES, '
        + 'commentClickPct, commentEditorTarget, deliverCommentText, buildPasteEvent, '
        + 'COMMENT_MAX_CHARS, COMMENT_MAX, COMMENT_SUMMARY_CHARS, COMMENT_POP_W, COMMENT_POP_H, '
        + 'mountLightbox, '

        + 'DOC_NEEDLE_CHARS, DOC_NEEDLE_MIN, DOC_NEEDLE_MAX, '
        + 'MOTION_ENTER_MS, MOTION_EXIT_MS, MOTION_STAGGER_MS, MOTION_STAGGER_MAX, MOTION_EASE, '
        + 'MOTION_MOVE_MS, MOTION_MOVE_EPS, '
        + 'MIN_RATIO, MAX_RATIO, MEDIA_TRACK_PX, '
        + 'MEDIA_BATCH, MEDIA_FIRST_MIN, MEDIA_FIRST_MAX, mediaFirstBatch, mediaNextCount, thumbEdgeFor, THUMB_CACHE_MAX, '
        + 'downloadNameOf, imageMimeOf, downloadUrlFor, extOf, shortRelOf, '
        + 'MEDIA_LABEL_MIN_PX, MEDIA_GAP_PX, '
        + 'LIFE_GLYPH, lifeStatusOf, coverageOf, groupOutsideDocs, groupDelta, '
        + 'COMPACT_PANEL_PX, MAX_OUTSIDE_SHOWN, MAX_DELTA_SHOWN, MAX_DELTA_GROUP, FLASH_MS, '
        + 'REL_MAX }\n'
        + "    module.exports.inject = ['slots', 'locale']",
    )

  new Function('window', source)(globalThis.window)
  if (!captured) throw new Error('客户端模块没有调用 __ModuleLoader__.load')

  return {
    factory: captured.factory,
    registration: captured,
    markdownCalls,
    highlightCalls,
    highlightCodes,
    exports: captured.factory(requireStub),
  }
}

export function createHarness() {
  let hookStates = []
  let hookIdx = 0
  let pendingEffects = []
  let stateWrites = 0

  const React = {
    createElement: (type, props, ...children) => {
      const flat = []
      const push = (c) => {
        if (Array.isArray(c)) { c.forEach(push); return }
        if (c === null || c === undefined || c === false) return
        flat.push(c)
      }
      children.forEach(push)
      return { type, props: props || {}, children: flat }
    },
    useState(init) {
      const i = hookIdx++
      if (!(i in hookStates)) hookStates[i] = typeof init === 'function' ? init() : init
      return [hookStates[i], (v) => {
        const next = typeof v === 'function' ? v(hookStates[i]) : v
        if (Object.is(next, hookStates[i])) return
        stateWrites += 1
        hookStates[i] = next
      }]
    },
    useCallback: (fn) => fn,
    useEffect: (fn) => { pendingEffects.push(fn) },
    useLayoutEffect: (fn) => { pendingEffects.push(fn) },
    useMemo: (fn) => fn(),
    useRef(init) {
      const i = hookIdx++
      if (!(i in hookStates)) hookStates[i] = { current: init === undefined ? null : init }
      return hookStates[i]
    },
    memo: (fn) => ({ $$typeof: Symbol.for('react.memo'), type: fn, compare: null }),
  }

  globalThis.__knitReact = React

  let timers = new Map()
  let timerSeq = 0
  globalThis.setTimeout = (fn) => { const id = ++timerSeq; timers.set(id, fn); return id }
  globalThis.clearTimeout = (id) => { timers.delete(id) }

  return {
    reset() {
      hookStates = []
      hookIdx = 0
      pendingEffects = []
      stateWrites = 0
      timers.clear()
    },
    stateWrites() { return stateWrites },
    seed(values) { hookStates = values.slice() },
    render(element) {
      hookIdx = 0
      pendingEffects = []
      const walk = (node, out = []) => {
        if (!node || typeof node !== 'object') return out
        if (Array.isArray(node)) { node.forEach((n) => walk(n, out)); return out }
        const type = node.type
        if (type && typeof type === 'object' && typeof type.type === 'function') {
          walk(type.type(node.props), out)
          return out
        }
        if (typeof type === 'function') { walk(type(node.props), out); return out }
        out.push(node)
        ;(node.children || []).forEach((c) => walk(c, out))
        return out
      }
      return walk(element)
    },
    tick() {
      const pending = [...timers.values()]
      timers.clear()
      pending.forEach((fn) => fn())
      return pending.length
    },
    pendingTimers() { return timers.size },
    async flush() {
      const fx = pendingEffects.slice()
      pendingEffects = []
      fx.forEach((f) => f())
      await new Promise((r) => setImmediate(r))
    },
  }
}

export function formatTemplate(template, params) {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (whole, key) => (
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : whole
  ))
}

export function makeLocale(options = {}) {
  const active = options.active || 'zh'
  const registered = {}

  const locale = {
    register(ns, dicts) {
      registered[ns] = dicts
      return () => {}
    },
    bind(ns) {
      return (key, params) => {
        const dict = registered[ns] && registered[ns][active]
        const template = dict && dict[key] !== undefined ? dict[key] : key
        return formatTemplate(template, params)
      }
    },
    getLocale() { return { active, locales: [], revision: 0 } },
    getSnapshot() { return { active, locales: [], revision: 0 } },
    subscribe() { return () => {} },
  }

  return { locale, registered, active }
}

export function byClass(nodes, className) {
  return nodes.filter((n) => String(n.props.className || '').includes(className))
}

export function byExactClass(nodes, className) {
  return nodes.filter((n) => String(n.props.className || '') === className)
}

export function textOf(node) {
  const acc = []
  const walk = (n) => {
    if (typeof n === 'string') { acc.push(n); return }
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) { n.forEach(walk); return }
    const type = n.type
    if (type && typeof type === 'object' && typeof type.type === 'function') {
      walk(type.type(n.props))
      return
    }
    if (typeof type === 'function') { walk(type(n.props)); return }
    ;(n.children || []).forEach(walk)
  }
  walk(node)
  return acc.join('')
}
