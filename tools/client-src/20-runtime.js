    let useCodeHighlighter = null
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
      const candidate = primitives && primitives.useCodeHighlighter
      if (typeof candidate === 'function') useCodeHighlighter = candidate
      else console.warn('[knit] ui-primitives does not export useCodeHighlighter — code preview falls back to plain text')
    } catch (error) {
      console.warn('[knit] could not load ui-primitives.useCodeHighlighter — code preview falls back to plain text', error)
    }

    const PLAIN_CODE_HIGHLIGHTER = () => undefined
    function usePlainCodeHighlighter() { return PLAIN_CODE_HIGHLIGHTER }
    const useCodeSpans = useCodeHighlighter || usePlainCodeHighlighter

    const CODE_HL_CACHE = new Map()
    function cachedCodeSpans(key, text, run) {
      const hit = CODE_HL_CACHE.get(key)
      if (hit && hit.text === text) { CODE_HL_CACHE.delete(key); CODE_HL_CACHE.set(key, hit); return hit.spans }
      const spans = run()
      CODE_HL_CACHE.set(key, { text, spans })
      while (CODE_HL_CACHE.size > 8) CODE_HL_CACHE.delete(CODE_HL_CACHE.keys().next().value)
      return spans
    }


    const TAB_ID = 'dsh-knit:recent'
    const KIND = 'knit'
    const BS_TAB_ID = 'knit:recent'

    const LIST_API = '/knit/api/recent'
    const LOCAL_API = '/knit/api/local'
    const CHANGES_API = '/knit/api/changes'
    const STATUS_API = '/knit/api/status'
    const DIFF_API = '/knit/api/diff'
    const ATTACH_LIST_API = '/knit/api/attachments'
    const ATTACH_RAW_API = '/knit/api/attachment'
    const DOC_API = '/knit/api/doc'
    const RAW_API = '/knit/api/raw'
    const LINKS_API = '/knit/api/links'
    const CONTROL_API = '/knit/api/control'
    const REL_MAX = 3

    const POLL_MS = 5000
    const NEW_WINDOW_MS = 2 * 60 * 1000

    const PEEK_SHOW_DELAY = 250
    const PEEK_HIDE_DELAY = 200
    const PEEK_LIMIT = 5

    const SORT_KEY = 'dsh-knit:sort'
    const SCOPE_KEY = 'dsh-knit:scope'
    const RATIO_KEY = 'dsh-knit:preview-ratio'
    const KIND_KEY = 'dsh-knit:kind'
    const USAGE_KEY = 'dsh-knit:usage'

    const RETRIEVAL_KEY = 'dsh-knit:retrieval'
    const CHANGES_KEY = 'dsh-knit:changes'
    const SEMANTIC_API = '/knit/api/semantic'

    const SCOPE_GLOBAL = 'global'
    const SCOPE_LOCAL = 'local'

    const KIND_DOC = 'doc'
    const KIND_CODE = 'code'
    const KIND_MEDIA = 'media'
    const KIND_CHANGES = 'changes'

    const KIND_GENERATED = 'generated'

    const ARTIFACT_DOC = 'md'
    const ARTIFACT_CODE = 'code'

    const MIN_RATIO = 0.2
    const MAX_RATIO = 0.8
    const DEFAULT_RATIO = 0.46


    const MEDIA_BATCH = 24
    const MEDIA_FIRST_MIN = 12
    const MEDIA_FIRST_MAX = 48
    const THUMB_CACHE_MAX = 240
    const THUMB_CONCURRENCY = 2
    const THUMB_SCALE = 2
    const THUMB_EDGE_MIN = 96
    const THUMB_EDGE_MAX = 320

    const IMAGE_MIME = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
      webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', bmp: 'image/bmp',
    }

    function shortRelOf(rel, levels = 2) {
      const parts = String(rel || '').split('/').filter(Boolean)
      if (parts.length === 0) return ''
      const keep = Math.max(1, Math.floor(Number(levels) || 0) + 1)
      return parts.slice(-keep).join('/')
    }

    function extOf(name) {
      const m = String(name || '').match(/\.([a-z0-9]{1,5})$/i)
      return m ? m[1].toLowerCase() : ''
    }

    function imageMimeOf(name) {
      return IMAGE_MIME[extOf(name)] || 'application/octet-stream'
    }

    function downloadNameOf(doc) {
      const raw = String((doc && (doc.name || doc.rel)) || '')
      const base = raw.split(/[\\/]/).pop() || ''
      const cleaned = base.replace(/[\\/:*?"<>|]+/g, '-').trim()
      if (!cleaned) return 'knit-image.png'
      return extOf(cleaned) ? cleaned : `${cleaned}.png`
    }

    function downloadUrlFor(src, name, origin) {
      const rel = String(src || '')
      const abs = /^https?:/i.test(rel) ? rel : `${origin || ''}${rel}`
      return `${imageMimeOf(name)}:${name}:${abs}`
    }

    function mediaFirstBatch(columns) {
      const cols = Math.max(1, Math.round(Number(columns) || 1))
      return Math.max(MEDIA_FIRST_MIN, Math.min(MEDIA_FIRST_MAX, cols * 3))
    }

    function mediaNextCount(current, total) {
      const have = Math.max(0, Math.round(Number(current) || 0))
      const all = Math.max(0, Math.round(Number(total) || 0))
      return Math.min(all, have + MEDIA_BATCH)
    }

    function thumbEdgeFor(cell) {
      const c = Number(cell)
      const base = Number.isFinite(c) && c > 0 ? c : MEDIA_TRACK_PX
      const raw = Math.max(THUMB_EDGE_MIN, Math.min(THUMB_EDGE_MAX, Math.round(base * THUMB_SCALE)))
      return Math.round(raw / 16) * 16
    }

    const MEDIA_TRACK_PX = 104
    /* ── 文档列表为什么是单列（历史，写给下一个人看）─────────────────
     * 这一段**不修饰任何声明**，只记结论与代价 —— 因为原来修饰的那个常量
     * （`DOC_GRID_MIN_COLS` 那一组）已经随多列一起删了。
     *
     * 文档列表**永远是单列**（2026-09-29 用户拍板，第四版也是最后一版）。
     *
     * 演进，每一版都是真机体验后被打回的：
     *  - 第一版「把完整卡直接压窄」→ 632px 面板 4 列时标题只剩 **9 个字**
     *    （真实标题中位数 18、最长 43）。**多列不等于可以砍数据**（第二版
     *    「多列只留标题 + 时间」也被否掉）。
     *  - 第三版保留全部字段、上限收到 2 列；用户原话：「大于三行体验上视觉跳动信息过载了」。
     *  - **第四版（当前）**：用户看到真机上的 2 列后拍板 ——「文档列表最多一个就行，
     *    现在一行两个有点太多了」。**上限改成 1 列，多列那套整体删除**
     *    （`docLayoutFor` / `DOC_TRACK_PX` / `DOC_SUMMARY_MIN_PX` / `.knit-multicol.cols-N`
     *    与 `.no-sum` 兜底全部不再存在）。
     *
     * 单列之后行内改成**元信息在上、标题独占一行**（用户同一条消息里给的方向：
     * 「时间跟那个置顶的序号可以一行」）—— 见 `DocRow` 的组装顺序与 `.knit-row1`。
     *
     * ⚠️ **不要加回多列**。真要提升宽面板的信息利用率，该做的是让**单列更舒展**，
     * 不是切栏 —— 这句从第三版起没变过。
     */
    const MEDIA_LABEL_MIN_PX = 96
    const MEDIA_GAP_PX = 10
    const MEDIA_GRID_PAD_X = 24
    const LIST_PAD_X = 16
    const MEDIA_FALLBACK_WIDTH = 632

    /**
     * 算媒体网格当前能排几列、单格实际多宽。
     *
     * 规则（2026-09-20 第三次修正后的口径）：
     *
     * 1. **格子基准固定 104px，与条目数无关** —— 面板拖宽是**多出一列**，不是把格子吹大。
     * 2. **列数连续增长** —— 宽约 120px 就多一列；不再像第一版那样卡在 5 列不动。
     * 3. **纵向有多少行就铺多少行** —— 网格**不再设 maxHeight**。
     *
     * ⚠️ **第 3 条是 2026-09-20 第三次修正**：前两版都把高度封在「两行」，
     * 让网格自己内部滚动。真机上第三行只能露出一点点，用户的原话是
     * 「本来有三行，结果第三行只显示了一点点，应该纵向也完整显示」——
     * 封顶高度是按「两行」算死的，跟面板实际有多高无关，必然截断。
     * 现在整块交给 `.knit-list` 的滚动，与 AIGC 资产中心的做法一致。
     *
     * ⚠️ **这里的列数算术必须与 CSS 的 `auto-fill` 逐字同源**：CSS 那行是
     * `repeat(auto-fill, minmax(104px, 1fr))`，所以列数是
     * `floor((可用宽 + gap) / (104 + gap))`，**不是** `floor(可用宽 / 104)`；
     * 少算 gap 会让 JS 与真机差一列（第一版实测踩过）。
     *
     * @param {number} width - 网格可用宽度（px，不含左右内边距）
     * @returns {{min:number, columns:number, cell:number, scaled:boolean}}
     *   格子基准宽（= CSS 的 minmax 下限）、当前宽度下能排几列、单格实际宽度、
     *   是否让卡片文字让位
     */

    const HOVER_SHOT_MAX = 420

    function mountLightbox(node, env = {}) {
      const dom = env.dom === undefined ? (typeof document === 'undefined' ? null : document) : env.dom
      const renderer = env.renderer === undefined ? ReactDOM : env.renderer
      try {
        if (node && dom && dom.body && renderer && typeof renderer.createPortal === 'function') {
          return renderer.createPortal(node, dom.body)
        }
      } catch { /* portal 失败就就地渲染，不许白屏 */ }
      return node
    }

    const LIGHTBOX_RAIL = 10
    const LIGHTBOX_RAIL_LEAD = 4

    function lightboxRail(docs, index, opts = {}) {
      const list = Array.isArray(docs) ? docs : []
      const size = Number.isFinite(opts.size) ? Math.max(1, Math.round(opts.size)) : LIGHTBOX_RAIL
      const lead = Number.isFinite(opts.lead) ? Math.max(0, Math.round(opts.lead)) : LIGHTBOX_RAIL_LEAD
      if (!list.length) return { start: 0, items: [] }
      const at = Number.isFinite(index) ? Math.min(Math.max(0, Math.round(index)), list.length - 1) : 0
      const start = Math.min(Math.max(0, at - lead), Math.max(0, list.length - size))
      return { start, items: list.slice(start, start + size) }
    }


    const COMMENT_MAX_CHARS = 200
    const COMMENT_MAX = 50
    const COMMENT_SUMMARY_CHARS = 28
    const COMMENT_POP_W = 280
    const COMMENT_POP_H = 172

    function contentRect(imgRect, natural, mode = 'contain') {
      if (!imgRect || !natural) return null
      const boxW = Number(imgRect.width)
      const boxH = Number(imgRect.height)
      const natW = Number(natural.width)
      const natH = Number(natural.height)
      if (!(boxW > 0) || !(boxH > 0) || !(natW > 0) || !(natH > 0)) return null
      const fit = mode === 'cover' ? 'cover' : mode === 'fill' ? 'fill' : 'contain'
      let width = boxW
      let height = boxH
      if (fit !== 'fill') {
        const scale = fit === 'cover'
          ? Math.max(boxW / natW, boxH / natH)
          : Math.min(boxW / natW, boxH / natH)
        width = natW * scale
        height = natH * scale
      }
      const left = Number.isFinite(Number(imgRect.left)) ? Number(imgRect.left) : 0
      const top = Number.isFinite(Number(imgRect.top)) ? Number(imgRect.top) : 0
      return { left: left + (boxW - width) / 2, top: top + (boxH - height) / 2, width, height }
    }

    function roundPct(value) {
      return Math.min(100, Math.max(0, Math.round(Number(value) * 1000) / 1000))
    }

    function pctFromPoint(point, rect) {
      if (!point || !rect) return null
      const x = Number(point.x)
      const y = Number(point.y)
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null
      if (!(rect.width > 0) || !(rect.height > 0)) return null
      return {
        xPct: roundPct(((x - rect.left) / rect.width) * 100),
        yPct: roundPct(((y - rect.top) / rect.height) * 100),
      }
    }

    function pointFromPct(pct, rect) {
      if (!pct || !rect) return null
      const xPct = Number(pct.xPct)
      const yPct = Number(pct.yPct)
      if (!Number.isFinite(xPct) || !Number.isFinite(yPct)) return null
      return {
        x: rect.left + (Math.min(100, Math.max(0, xPct)) / 100) * rect.width,
        y: rect.top + (Math.min(100, Math.max(0, yPct)) / 100) * rect.height,
      }
    }

    function normalizeComments(raw) {
      if (!Array.isArray(raw)) return []
      const out = []
      for (const item of raw) {
        if (out.length >= COMMENT_MAX) break
        if (!item || typeof item !== 'object') continue
        const text = typeof item.text === 'string' ? item.text : ''
        if (!text.trim()) continue
        const xPct = Number(item.xPct)
        const yPct = Number(item.yPct)
        if (!Number.isFinite(xPct) || !Number.isFinite(yPct)) continue
        out.push({ n: out.length + 1, xPct: roundPct(xPct), yPct: roundPct(yPct), text })
      }
      return out
    }

    function nextNumber(list) {
      const items = normalizeComments(list)
      if (items.length) return items[items.length - 1].n + 1
      const count = Array.isArray(list) ? list.filter((item) => item && typeof item === 'object').length : 0
      return count + 1
    }

    function commentSummary(text, max) {
      const raw = String(text === undefined || text === null ? '' : text)
      const limit = Number.isFinite(max) ? Math.max(1, Math.round(max)) : COMMENT_SUMMARY_CHARS
      return raw.length > limit ? `${raw.slice(0, limit)}…` : raw
    }

    function commentLines(list, image) {
      const lines = []
      const label = image && (image.rel || image.name)
      if (label) {
        const sha = image.sha ? String(image.sha).slice(0, 12) : ''
        const index = image && Number.isFinite(image.index) && image.index > 0 ? Math.round(image.index) : 1
        lines.push(`图像 ${index}：${label}${sha ? `（sha256 ${sha}）` : ''}`)
      }
      for (const item of normalizeComments(list)) {
        lines.push(`${item.n}.（x：${item.xPct.toFixed(1)}%，y：${item.yPct.toFixed(1)}%）${item.text}`)
      }
      return lines
    }

    function anchorIdFor(doc) {
      if (!doc) return ''
      if (doc.attachmentId) return String(doc.attachmentId)
      const rel = String(doc.rel || '')
      if (/^sha256:[0-9a-f]{64}$/i.test(rel)) return rel
      return rel || (doc.path ? String(doc.path) : '')
    }

    function shaOfDoc(doc) {
      if (!doc) return ''
      const direct = doc.sha256 || doc.sha
      if (typeof direct === 'string' && /^[0-9a-f]{64}$/i.test(direct)) return direct
      const id = String(doc.attachmentId || doc.rel || '')
      const match = /^sha256:([0-9a-f]{64})$/i.exec(id)
      return match ? match[1] : ''
    }

    function commentsFor(store, anchor) {
      if (!store || typeof store !== 'object' || !anchor) return []
      return normalizeComments(store[anchor])
    }

    function withComments(store, anchor, list) {
      const base = store && typeof store === 'object' ? store : {}
      const next = { ...base }
      if (!anchor) return next
      const clean = normalizeComments(list)
      if (clean.length) next[anchor] = clean
      else delete next[anchor]
      return next
    }

    function contentViewportOf(imgEl) {
      try {
        if (!imgEl || typeof imgEl.getBoundingClientRect !== 'function') return null
        const imgRect = imgEl.getBoundingClientRect()
        const natural = { width: imgEl.naturalWidth, height: imgEl.naturalHeight }
        return contentRect(imgRect, natural) || {
          left: imgRect.left, top: imgRect.top, width: imgRect.width, height: imgRect.height,
        }
      } catch { return null }
    }

    function commentPopoverBox(anchor, size, view, opts = {}) {
      const gap = Number.isFinite(opts.gap) ? opts.gap : 14
      const margin = Number.isFinite(opts.margin) ? opts.margin : 12
      const viewW = view && Number.isFinite(view.width) && view.width > 0 ? view.width : 1024
      const viewH = view && Number.isFinite(view.height) && view.height > 0 ? view.height : 768
      const width = Math.max(1, Math.min(size && Number.isFinite(size.width) ? size.width : COMMENT_POP_W, viewW - margin * 2))
      const height = Math.max(1, Math.min(size && Number.isFinite(size.height) ? size.height : COMMENT_POP_H, viewH - margin * 2))
      const ax = anchor && Number.isFinite(anchor.x) ? anchor.x : viewW / 2
      const ay = anchor && Number.isFinite(anchor.y) ? anchor.y : viewH / 2

      let placement = 'right'
      let left = ax + gap
      if (left + width > viewW - margin) { left = ax - width - gap; placement = 'left' }
      left = Math.min(Math.max(margin, left), Math.max(margin, viewW - width - margin))

      let side = 'below'
      let top = ay + gap
      if (top + height > viewH - margin) { top = ay - height - gap; side = 'above' }
      top = Math.min(Math.max(margin, top), Math.max(margin, viewH - height - margin))
      return { left, top, placement, side }
    }

    function commentClickPct(event, imgEl) {
      try {
        if (!event || !imgEl || typeof imgEl.getBoundingClientRect !== 'function') return null
        const imgRect = imgEl.getBoundingClientRect()
        const natural = { width: imgEl.naturalWidth, height: imgEl.naturalHeight }
        const rect = contentRect(imgRect, natural)
        if (!rect) return null
        return pctFromPoint({ x: event.clientX, y: event.clientY }, rect)
      } catch { return null }
    }

    /**
     * 键盘事件是不是发生在**评论输入框**里。
     *
     * 必须在「查看器根上的捕获阶段处理器」里先判它：Escape / 方向键在输入框里
     * 属于「取消编辑 / 移光标」，如果照旧交给查看器，会变成「关查看器 / 翻图」。
     *
     * @param {object} event - 键盘事件
     * @returns {boolean} 是否在评论输入框内
     */
    function commentEditorTarget(event) {
      const target = event && event.target
      if (!target) return false
      if (target.isContentEditable) return true
      try {
        if (typeof target.closest === 'function') return !!target.closest('[data-knit-comment-editor]')
      } catch { /* 老宿主 / 测试替身：当作不在输入框 */ }
      return false
    }

    async function imageFileFrom(src, name, env = {}) {
      try {
        const fetchFn = env.fetch || (typeof fetch === 'function' ? fetch : null)
        const FileCtor = env.File || (typeof File === 'function' ? File : null)
        if (!fetchFn || !FileCtor || !src) return null
        const response = await fetchFn(src, { credentials: 'same-origin' })
        if (!response || response.ok === false) return null
        const blob = await response.blob()
        if (!blob || !Number(blob.size)) return null
        const type = blob.type || 'image/png'
        const fallback = type.includes('jpeg') ? 'image.jpg' : type.includes('webp') ? 'image.webp' : 'image.png'
        return new FileCtor([blob], name || fallback, { type })
      } catch { return null }
    }

    function buildPasteEvent(text, win, file) {
      const payload = String(text)
      const DT = win && win.DataTransfer
      const CE = win && win.ClipboardEvent
      if (typeof DT === 'function' && typeof CE === 'function') {
        try {
          const transfer = new DT()
          transfer.setData('text/plain', payload)
          if (file && transfer.items && typeof transfer.items.add === 'function') transfer.items.add(file)
          return new CE('paste', { clipboardData: transfer, bubbles: true, cancelable: true })
        } catch { /* 落下去用普通对象 */ }
      }
      return {
        type: 'paste',
        clipboardData: {
          getData: (kind) => (kind === 'text/plain' || !kind ? payload : ''),
          files: file ? [file] : [],
          items: file ? [{ kind: 'file', type: file.type || '', getAsFile: () => file }] : [],
        },
        bubbles: true,
        cancelable: true,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true },
      }
    }

    function buildDropEvent(text, win) {
      const payload = String(text)
      const DT = win && win.DataTransfer
      const DE = win && win.DragEvent
      if (typeof DT === 'function' && typeof DE === 'function') {
        try {
          const transfer = new DT()
          transfer.setData('text/plain', payload)
          return new DE('drop', { dataTransfer: transfer, bubbles: true, cancelable: true })
        } catch { /* 落下去用普通对象 */ }
      }
      return {
        type: 'drop',
        dataTransfer: { getData: (kind) => (kind === 'text/plain' || !kind ? payload : '') },
        bubbles: true,
        cancelable: true,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true },
      }
    }

    function composerState(doc) {
      const empty = { count: 0, hasText: false }
      try {
        if (!doc || typeof doc.querySelector !== 'function') return empty
        const input = doc.querySelector('[data-composer-input]')
        if (!input) return empty
        const hasText = typeof input.textContent === 'string' && input.textContent.trim() !== ''
        let count = 0
        const card = typeof input.closest === 'function' ? input.closest('[data-composer-card]') : null
        if (card && typeof card.querySelectorAll === 'function') {
          count = [...card.querySelectorAll('img')].filter((img) => {
            const src = String((img && img.src) || '')
            if (src.startsWith('blob:')) return true
            const parent = img && img.parentElement
            return /thumbnail/i.test(String((parent && parent.className) || ''))
          }).length
        }
        return { count, hasText }
      } catch { return empty }
    }

    function caretToEnd(input, win, doc) {
      try {
        if (!input || !win || typeof win.getSelection !== 'function') return
        if (!doc || typeof doc.createRange !== 'function') return
        const selection = win.getSelection()
        if (!selection) return
        const range = doc.createRange()
        range.selectNodeContents(input)
        range.collapse(false)
        selection.removeAllRanges()
        selection.addRange(range)
      } catch { /* 拿不到 selection 就按默认光标位置投递 */ }
    }

    async function deliverCommentText(text, env = {}) {
      const payload = String(text === undefined || text === null ? '' : text)
      if (!payload) return { ok: false, via: 'none', image: false }
      const doc = env.document === undefined ? (typeof document === 'undefined' ? null : document) : env.document
      const win = env.window === undefined ? (typeof window === 'undefined' ? null : window) : env.window
      const file = env.attachment ? await imageFileFrom(env.attachment.src, env.attachment.name, env) : null
      const existing = (() => {
        try {
          const probe = doc && typeof doc.querySelector === 'function' ? doc.querySelector('[data-composer-input]') : null
          return probe && typeof probe.textContent === 'string' ? probe.textContent.trim() : ''
        } catch { return '' }
      })()
      const body = existing ? `\n\n${payload}` : payload

      const input = doc && typeof doc.querySelector === 'function' ? doc.querySelector('[data-composer-input]') : null
      if (input && typeof input.dispatchEvent === 'function') {
        try { if (typeof input.focus === 'function') input.focus() } catch { /* 拿不到焦点也继续 */ }
        try { caretToEnd(input, win, doc) } catch { /* 光标放不到末尾就按默认位置 */ }
        const before = typeof input.textContent === 'string' ? input.textContent : ''
        try {
          const event = buildPasteEvent(body, win, file)
          const notPrevented = input.dispatchEvent(event)
          const after = typeof input.textContent === 'string' ? input.textContent : ''
          if (notPrevented === false || (event && event.defaultPrevented) || after !== before) {
            return { ok: true, via: 'paste', image: !!file }
          }
        } catch { /* 换下一条通道 */ }
      }

      if (doc && typeof doc.dispatchEvent === 'function') {
        try {
          const event = buildDropEvent(body, win)
          if (doc.dispatchEvent(event) === false || (event && event.defaultPrevented)) return { ok: true, via: 'drop', image: false }
        } catch { /* 换下一条通道 */ }
      }

      try {
        const clipboard = win && win.navigator && win.navigator.clipboard
        if (clipboard && typeof clipboard.writeText === 'function') {
          await clipboard.writeText(body)
          return { ok: true, via: 'clipboard', image: false }
        }
      } catch { /* 换下一条通道 */ }

      try {
        const BlobCtor = win && win.Blob
        const UrlApi = win && win.URL
        if (BlobCtor && UrlApi && typeof UrlApi.createObjectURL === 'function' && doc && typeof doc.createElement === 'function') {
          const url = UrlApi.createObjectURL(new BlobCtor([body], { type: 'text/plain;charset=utf-8' }))
          const anchor = doc.createElement('a')
          anchor.href = url
          anchor.download = 'knit-comments.txt'
          if (typeof anchor.click === 'function') anchor.click()
          if (typeof UrlApi.revokeObjectURL === 'function') UrlApi.revokeObjectURL(url)
          return { ok: true, via: 'download', image: false }
        }
      } catch { /* 全部通道都不行 */ }

      return { ok: false, via: 'none', image: false }
    }

    const HOVER_SHOT_GAP = 12
    const HOVER_SHOT_MARGIN = 12
    const HOVER_SHOT_DELAY_MS = 350
    const HOVER_SHOT_HIDE_MS = 220

    function hoverShotBox(card, view, opts = {}) {
      const max = Number.isFinite(opts.max) ? opts.max : HOVER_SHOT_MAX
      const gap = Number.isFinite(opts.gap) ? opts.gap : HOVER_SHOT_GAP
      const margin = Number.isFinite(opts.margin) ? opts.margin : HOVER_SHOT_MARGIN
      const viewW = view && Number.isFinite(view.width) ? view.width : 1024
      const viewH = view && Number.isFinite(view.height) ? view.height : 768
      if (!card || !Number.isFinite(card.left) || !Number.isFinite(card.top)) {
        const size = Math.min(max, viewW - margin * 2, viewH - margin * 2)
        return {
          left: Math.max(margin, Math.round((viewW - size) / 2)),
          top: Math.max(margin, Math.round((viewH - size) / 2)),
          width: size,
          height: size,
          side: 'right',
        }
      }
      const roomLeft = card.left - gap - margin
      const roomRight = viewW - (card.left + card.width) - gap - margin
      const side = roomLeft >= roomRight ? 'left' : 'right'
      const room = Math.max(0, side === 'left' ? roomLeft : roomRight)
      const width = Math.max(1, Math.min(max, room, viewW - margin * 2))
      const height = Math.max(1, Math.min(max, viewH - margin * 2, width * 1.6))
      const rawLeft = side === 'left' ? card.left - gap - width : card.left + card.width + gap
      const left = Math.min(Math.max(margin, Math.round(rawLeft)), Math.max(margin, viewW - margin - width))
      const centerY = card.top + card.height / 2 - height / 2
      const top = Math.min(Math.max(margin, Math.round(centerY)), Math.max(margin, viewH - margin - height))
      return { left, top, width, height, side }
    }


    const FAV_KEY = 'dsh-knit:favorites'
    const FAV_MAX_ROOTS = 5
    const FAV_MAX_RELS = 200

    function parseFavorites(raw) {
      if (typeof raw !== 'string' || !raw) return {}
      let data = null
      try { data = JSON.parse(raw) } catch { return {} }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
      const out = {}
      for (const root of Object.keys(data)) {
        const list = data[root]
        if (!Array.isArray(list)) continue
        const rels = []
        for (const rel of list) {
          if (typeof rel === 'string' && rel && rels.indexOf(rel) < 0) rels.push(rel)
          if (rels.length >= FAV_MAX_RELS) break
        }
        if (rels.length) out[root] = rels
      }
      return out
    }

    function favoriteRelsFor(table, root) {
      const key = typeof root === 'string' ? root : ''
      if (!key || !table || !Array.isArray(table[key])) return []
      return table[key].slice()
    }

    function toggleFavoriteList(rels, rel) {
      const list = Array.isArray(rels) ? rels.slice() : []
      if (typeof rel !== 'string' || !rel) return list
      const at = list.indexOf(rel)
      if (at >= 0) { list.splice(at, 1); return list }
      list.unshift(rel)
      return list.slice(0, FAV_MAX_RELS)
    }

    function orderFavorites(docs, favorites) {
      const list = Array.isArray(docs) ? docs : []
      const has = (rel) => (favorites instanceof Set
        ? favorites.has(rel)
        : (Array.isArray(favorites) && favorites.indexOf(rel) >= 0))
      if (!list.length) return list
      const first = []
      const rest = []
      for (const doc of list) {
        if (doc && has(doc.rel)) first.push(doc)
        else rest.push(doc)
      }
      return first.length ? first.concat(rest) : list
    }

    function mediaLayoutFor(width) {
      const w = Number(width)
      const usable = Number.isFinite(w) && w > 0 ? w : MEDIA_FALLBACK_WIDTH
      const cellFor = (cols) => Math.floor((usable - (cols - 1) * MEDIA_GAP_PX) / cols)
      const columns = Math.max(1,
        Math.floor((usable + MEDIA_GAP_PX) / (MEDIA_TRACK_PX + MEDIA_GAP_PX)))
      const cell = cellFor(columns)
      return {
        min: MEDIA_TRACK_PX,
        columns,
        cell,
        scaled: cell < MEDIA_LABEL_MIN_PX,
      }
    }

