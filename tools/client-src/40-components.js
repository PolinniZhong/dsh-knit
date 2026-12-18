    function ensureStyle() {
      if (typeof document === 'undefined') return
      const existing = document.getElementById(STYLE_ID)
      if (existing) {
        if (existing.textContent !== CSS) existing.textContent = CSS
        return
      }
      const el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = CSS
      document.head.appendChild(el)
    }


    function readPref(key) {
      try {
        return window.localStorage.getItem(key)
      } catch {
        return null
      }
    }

    function writePref(key, value) {
      try { window.localStorage.setItem(key, value) } catch { /* 隐私模式忽略 */ }
    }

    /**
     * 读用户上次选的排序方式。
     * @returns {'relevance'|'time'} 排序方式
     */
    function readSortPref() {
      return readPref(SORT_KEY) === 'time' ? 'time' : 'relevance'
    }

    function readKindPref() {
      const v = readPref(KIND_KEY)
      return v === KIND_MEDIA || v === KIND_CODE || v === KIND_CHANGES || v === SCOPE_LOCAL ? v : KIND_DOC
    }

    function readUsagePref() {
      return readPref(USAGE_KEY) === '1'
    }

    function readRetrievalPref() {
      return readPref(RETRIEVAL_KEY) === 'hybrid' ? 'hybrid' : 'lexical'
    }

    function readChangesPref() {
      return readPref(CHANGES_KEY) === '1'
    }

    function changeReasonKey(reason) {
      if (reason === 'not-a-repo') return 'changes.reason.notARepo'
      if (reason === 'git-missing') return 'changes.reason.gitMissing'
      if (reason === 'timeout') return 'changes.reason.timeout'
      if (reason === 'output-too-large') return 'changes.reason.tooLarge'
      if (reason === 'failed-fatal') return 'changes.reason.failed'
      if (reason === 'request') return 'changes.reason.request'
      return 'changes.reason.unknown'
    }

    function isLoopbackBase(base) {
      const text = String(base || '').trim().toLowerCase()
      if (!text) return false
      const host = text.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split('/')[0].replace(/:\d+$/, '')
      return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
    }

    function focusFirst(selector) {
      try {
        if (typeof document === 'undefined' || !document || typeof document.querySelector !== 'function') return
        const node = document.querySelector(selector)
        if (node && typeof node.focus === 'function') node.focus()
      } catch (error) {
      }
    }

    function semanticReasonKey(reason) {
      if (reason === 'no-provider') return 'sem.reason.noProvider'
      if (reason === 'probe-failed') return 'sem.reason.probeFailed'
      if (reason === 'timeout') return 'sem.reason.timeout'
      if (reason === 'bad-response') return 'sem.reason.badResponse'
      if (reason === 'no-query') return 'sem.reason.noQuery'
      if (reason === 'not-applicable') return 'sem.reason.notApplicable'
      return 'sem.reason.unknown'
    }

    function clampRatio(value) {
      const n = Number(value)
      if (!Number.isFinite(n)) return DEFAULT_RATIO
      return Math.min(MAX_RATIO, Math.max(MIN_RATIO, n))
    }


    function readRatioPref() {
      const raw = readPref(RATIO_KEY)
      return raw === null ? DEFAULT_RATIO : clampRatio(Number(raw))
    }


    function encodeSegment(seg) {
      return encodeURIComponent(seg).replace(/%3A/gi, ':')
    }

    function sessionFileAddress(sessionId, relPath) {
      const norm = String(relPath || '')
        .replace(/\\/g, '/')
        .replace(/^(?:\.\/)+/, '')
      const tail = norm.split('/').filter(Boolean).map(encodeSegment).join('/')
      return `dsh-resource://file/session/${encodeSegment(sessionId)}/${tail}`
    }

    function resolveRelative(docRel, src) {
      const clean = String(src || '').trim()
      if (!clean) return ''
      if (/^[a-z][a-z0-9+.-]*:/i.test(clean)) return ''
      if (clean.startsWith('#') || clean.startsWith('//')) return ''

      const cut = clean.search(/[?#]/)
      const pathOnly = cut === -1 ? clean : clean.slice(0, cut)
      const dir = docRel.includes('/') ? docRel.slice(0, docRel.lastIndexOf('/')) : ''
      const segments = (dir ? `${dir}/${pathOnly}` : pathOnly).split('/')

      const out = []
      for (const seg of segments) {
        if (!seg || seg === '.') continue
        if (seg === '..') { out.pop(); continue }
        out.push(seg)
      }
      return out.join('/')
    }

    function splitRelPath(rel) {
      const path = String(rel == null ? '' : rel)
      const cut = path.lastIndexOf('/')
      if (cut < 0) return { dir: '', name: path }
      return { dir: path.slice(0, cut + 1), name: path.slice(cut + 1) }
    }

    function joinPath(root, rel) {
      const base = String(root == null ? '' : root).replace(/\/+$/, '')
      const tail = String(rel == null ? '' : rel).replace(/^\/+/, '')
      if (!base) return ''
      if (!tail) return base
      return `${base}/${tail}`
    }

    function pathImagesFor(sessionId, docRel) {
      return {
        resolve(src) {
          const rel = resolveRelative(docRel, src)
          if (!rel) return undefined
          return `${RAW_API}?sessionId=${encodeURIComponent(sessionId)}&rel=${encodeURIComponent(rel)}`
        },
      }
    }

    function relTime(ms, now) {
      const diff = Math.max(0, now - ms)
      const min = Math.floor(diff / 60000)
      if (min < 1) return t('time.justNow')
      if (min < 60) return t('time.minutesAgo', { n: min })
      const hour = Math.floor(min / 60)
      if (hour < 24) return t('time.hoursAgo', { n: hour })
      const day = Math.floor(hour / 24)
      if (day === 1) return t('time.yesterday')
      if (day < 30) return t('time.daysAgo', { n: day })
      const d = new Date(ms)
      return t('time.monthDay', { month: d.getMonth() + 1, day: d.getDate() })
    }

    function mediaUrl(sessionId, rel) {
      return `${RAW_API}?sessionId=${encodeURIComponent(sessionId)}&rel=${encodeURIComponent(rel)}`
    }

    function attachmentUrl(sessionId, id) {
      return `${ATTACH_RAW_API}?sessionId=${encodeURIComponent(sessionId)}&id=${encodeURIComponent(id)}`
    }

    function fmtDuration(seconds) {
      const total = Math.max(0, Math.round(Number(seconds) || 0))
      const h = Math.floor(total / 3600)
      const m = Math.floor((total % 3600) / 60)
      const s = total % 60
      const pad = (n) => String(n).padStart(2, '0')
      return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
    }

    function isMedia(doc) {
      return !!doc && (doc.kind === 'image' || doc.kind === 'video')
    }

    function changeStatusOf(data) {
      if (!data) return { read: false, reason: null, filesTotal: 0 }
      if (data.failed === true) return { read: false, reason: data.reason || 'request', filesTotal: 0 }
      const git = data.git || null
      if (!git || git.available !== true) {
        return { read: false, reason: (git && git.reason) || 'unknown', filesTotal: 0 }
      }
      return { read: true, reason: null, filesTotal: Number(git.filesTotal) || 0 }
    }

    function changeRowsOf(data) {
      const links = (data && Array.isArray(data.links)) ? data.links : []
      return links.map((link) => ({
        rel: link.target,
        title: link.title || link.target,
        summary: link.summary || '',
        mtimeMs: link.mtimeMs,
        kind: link.kind,
        source: link.source,
        provenance: 'change',
        relations: (Array.isArray(link.evidence) ? link.evidence : []).map((e) => ({
          type: e.type,
          dir: e.dir,
          other: e.origin,
          ...(Number.isInteger(e.line) ? { line: e.line } : {}),
        })),
        ...(Number.isInteger(link.evidenceTotal) && link.evidenceTotal > (Array.isArray(link.evidence) ? link.evidence.length : 0)
          ? { relationsTotal: link.evidenceTotal } : {}),
      }))
    }

    function changeStatusOfFile(kinds) {
      const list = Array.isArray(kinds) ? kinds : []
      if (list.includes('unmerged')) return 'unmerged'
      if (list.includes('untracked')) return 'untracked'
      if (list.includes('deleted')) return 'deleted'
      if (list.includes('renamed')) return 'renamed'
      if (list.includes('added')) return 'added'
      if (list.includes('copied')) return 'copied'
      return 'modified'
    }

    function changeDocsOf(data) {
      const files = data && data.git && Array.isArray(data.git.files) ? data.git.files : []
      const out = []
      for (const file of files) {
        if (!file || file.isDir === true) continue
        const kind = file.kind
        if (kind !== ARTIFACT_DOC && kind !== ARTIFACT_CODE) continue
        const rel = String(file.rel || '')
        if (!rel) continue
        const parts = rel.split('/')
        const name = parts[parts.length - 1]
        const dir = parts.slice(0, -1).join('/')
        out.push({
          rel,
          title: name,
          name,
          summary: dir ? `${dir}/` : '',
          kind,
          mtimeMs: Number.isFinite(file.mtimeMs) ? file.mtimeMs : 0,
          size: Number.isFinite(file.bytes) ? file.bytes : 0,
          change: {
            status: changeStatusOfFile(file.kinds),
            added: Number.isFinite(file.added) ? file.added : null,
            removed: Number.isFinite(file.removed) ? file.removed : null,
            binary: file.binary === true,
            untracked: file.untracked === true,
            deleted: file.deleted === true,
            ...(file.origRel ? { origRel: file.origRel } : {}),
          },
        })
      }
      return out
    }

    function docMatchesQuery(doc, q) {
      if (!q) return true
      return String(doc.title || '').toLowerCase().includes(q)
        || String(doc.summary || '').toLowerCase().includes(q)
        || String(doc.rel || '').toLowerCase().includes(q)
    }

    function fmtRange(match) {
      const a = match && Number.isFinite(match.startLine) ? Math.max(1, Math.floor(match.startLine)) : 0
      if (!a) return ''
      const b = match && Number.isFinite(match.endLine) ? Math.max(a, Math.floor(match.endLine)) : a
      return a === b ? String(a) : `${a}–${b}`
    }

    function firstMatchOf(doc) {
      const list = doc && Array.isArray(doc.matches) ? doc.matches : null
      if (!list || list.length === 0) return null
      return list[0] || null
    }


    function nextIndexFor(index, key, count, columns) {
      if (!(count > 0)) return -1
      const here = index < 0 ? 0 : Math.min(index, count - 1)
      const last = count - 1
      if (key === 'ArrowDown') return Math.min(last, here + 1)
      if (key === 'ArrowUp') return Math.max(0, here - 1)
      if (key === 'Home') return 0
      if (key === 'End') return last
      const rowWidth = columns > 1 ? columns : 0
      if (rowWidth > 0 && (key === 'ArrowLeft' || key === 'ArrowRight')) {
        const rowStart = Math.floor(here / rowWidth) * rowWidth
        const rowEnd = Math.min(last, rowStart + rowWidth - 1)
        const step = key === 'ArrowRight' ? 1 : -1
        return Math.min(rowEnd, Math.max(rowStart, here + step))
      }
      return -1
    }

    function whyText(reason) {
      if (!reason || typeof reason.code !== 'string') return ''
      const terms = Array.isArray(reason.terms) ? reason.terms.filter(Boolean) : []
      const shown = terms.slice(0, 2).join(' · ')
      const key = `why.${reason.code}`
      if (ZH[key] === undefined) return key
      if (!terms.length) {
        const plain = `${key}Plain`
        return ZH[plain] !== undefined ? t(plain) : t(key)
      }
      return t(key, { term: shown })
    }

    function provText(provenance) {
      if (typeof provenance !== 'string' || provenance.length === 0) return null
      const key = `prov.${provenance}`
      return ZH[key] !== undefined ? t(key) : null
    }

    function docOptionId(doc) {
      const rel = String(doc.rel || doc.path || '')
      const safe = rel.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48)
      let hash = 2166136261
      for (let i = 0; i < rel.length; i += 1) {
        hash ^= rel.charCodeAt(i)
        hash = Math.imul(hash, 16777619)
      }
      return `knit-opt-${safe}-${(hash >>> 0).toString(36)}`
    }


    const LIFE_GLYPH = {
      unread: '○',
      read: '●',
      updated_after_read: '△',
      reread_after_update: '↻',
    }

    function lifeStatusOf(lifecycle, rel) {
      const row = lifecycle && typeof lifecycle === 'object' ? lifecycle[rel] : null
      const status = row && typeof row.status === 'string' ? row.status : 'unread'
      return LIFE_GLYPH[status] ? status : 'unread'
    }

    function coverageOf(tierRels, lifecycle) {
      const out = {}
      for (const key of ['primary', 'supporting', 'related']) {
        const list = tierRels && Array.isArray(tierRels[key]) ? tierRels[key] : []
        const rels = []
        let read = 0
        for (const item of list) {
          const rel = typeof item === 'string' ? item : (item && item.rel)
          if (!rel) continue
          const isRead = lifeStatusOf(lifecycle, rel) !== 'unread'
          if (isRead) read += 1
          rels.push({ rel, read: isRead })
        }
        out[key] = { total: rels.length, read, rels }
      }
      return out
    }

    function groupOutsideDocs(outsideDocs) {
      const list = Array.isArray(outsideDocs) ? outsideDocs.slice() : []
      return list.sort((a, b) => {
        const ca = Number(a && a.count) || 0
        const cb = Number(b && b.count) || 0
        if (cb !== ca) return cb - ca
        const ta = Number(a && a.lastReadAt) || 0
        const tb = Number(b && b.lastReadAt) || 0
        if (tb !== ta) return tb - ta
        const sa = Number(a && a.seq) || 0
        const sb = Number(b && b.seq) || 0
        if (sb !== sa) return sb - sa
        return String((a && a.rel) || '').localeCompare(String((b && b.rel) || ''))
      })
    }

    function groupDelta(delta) {
      const out = { enter: [], leave: [], move: [] }
      if (!delta) return out
      const push = (target, item) => {
        const rel = typeof item === 'string' ? item : (item && item.rel)
        if (!rel) return
        target.push(typeof item === 'string' ? { rel } : item)
      }
      for (const item of Array.isArray(delta.appeared) ? delta.appeared : []) push(out.enter, item)
      for (const item of Array.isArray(delta.disappeared) ? delta.disappeared : []) push(out.leave, item)
      for (const item of Array.isArray(delta.moved) ? delta.moved : []) push(out.move, item)
      return out
    }

    const COMPACT_PANEL_PX = 420
    const MAX_OUTSIDE_SHOWN = 10
    const MAX_DELTA_SHOWN = 3
    const MAX_DELTA_GROUP = 5
    const FLASH_MS = 1200

    const MOTION_ENTER_MS = 320
    const MOTION_EXIT_MS = 260
    const MOTION_STAGGER_MS = 45
    const MOTION_STAGGER_MAX = 6
    const MOTION_EASE = 'cubic-bezier(.22,1,.36,1)'
    const MOTION_TIER_FLAT = 'flat'
    const MOTION_MOVE_MS = 340
    const MOTION_MOVE_EPS = 0.5

    function motionAllowed() {
      if (typeof document === 'undefined' || typeof document.createElement !== 'function') return false
      if (typeof Element !== 'function' || typeof Element.prototype.animate !== 'function') return false
      const view = typeof window === 'undefined' ? null : window
      if (view && typeof view.matchMedia === 'function') {
        try {
          if (view.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
        } catch (err) { /* matchMedia 抛错就当用户没提要求 */ }
      }
      return true
    }

    function settleEnterAnim(el, anim) {
      if (anim && typeof anim.cancel === 'function') {
        try {
          anim.cancel()
        } catch (err) { /* cancel 抛错也不能把收尾卡住 */ }
      }
      if (el && el.style) {
        el.style.height = ''
        el.style.overflow = ''
      }
    }

    function planRowMotion(prev, view, rows) {
      const next = (Array.isArray(rows) ? rows : []).filter((row) => row && row.rel)
      if (!prev || prev.view !== view) return { entered: [], left: [] }
      const before = new Map((prev.rows || []).map((row) => [row.rel, row]))
      const after = new Set(next.map((row) => row.rel))
      const entered = []
      let order = 0
      for (const row of next) {
        if (before.has(row.rel)) continue
        entered.push({ rel: row.rel, delay: Math.min(order, MOTION_STAGGER_MAX) * MOTION_STAGGER_MS })
        order += 1
      }
      return {
        entered,
        left: (prev.rows || []).filter((row) => row && row.rel && !after.has(row.rel)),
      }
    }

    function motionShift(prev, now, threshold = MOTION_MOVE_EPS) {
      if (!prev || !now) return null
      const dx = prev.left - now.left
      const dy = prev.top - now.top
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null
      return { dx, dy }
    }

    function rowLayoutPoint(host, el) {
      if (!el) return null
      if (Number.isFinite(el.offsetTop) && Number.isFinite(el.offsetLeft)) {
        return { left: el.offsetLeft, top: el.offsetTop }
      }
      if (typeof el.getBoundingClientRect !== 'function') return null
      const box = el.getBoundingClientRect()
      if (!box) return null
      const base = host && typeof host.getBoundingClientRect === 'function'
        ? host.getBoundingClientRect()
        : null
      if (!base) return { left: box.left, top: box.top }
      return {
        left: box.left - base.left + (Number.isFinite(host.scrollLeft) ? host.scrollLeft : 0),
        top: box.top - base.top + (Number.isFinite(host.scrollTop) ? host.scrollTop : 0),
      }
    }

    function applyRowFlips(host, before, skip) {
      const after = new Map()
      const was = before instanceof Map ? before : new Map()
      const nodes = host && typeof host.querySelectorAll === 'function'
        ? host.querySelectorAll('.knit-doc[data-knit-rel]') : []
      for (const el of nodes) {
        const rel = el && typeof el.getAttribute === 'function' ? el.getAttribute('data-knit-rel') : null
        if (!rel || (skip && skip.has(rel))) continue
        const point = rowLayoutPoint(host, el)
        if (!point) continue
        const shift = motionShift(was.get(rel), point)
        if (shift && typeof el.animate === 'function') {
          const anim = el.animate([
            { transform: `translate(${shift.dx}px, ${shift.dy}px)` },
            { transform: 'translate(0px, 0px)' },
          ], { duration: MOTION_MOVE_MS, easing: MOTION_EASE })
          if (anim && anim.finished && typeof anim.finished.catch === 'function') anim.finished.catch(() => {})
        }
        after.set(rel, { left: point.left, top: point.top })
      }
      return after
    }

    function mergeGhostRows(docs, ghosts, tierKey) {
      const mine = []
      for (const ghost of Array.isArray(ghosts) ? ghosts : []) {
        if (ghost && ghost.tierKey === tierKey) mine.push(ghost)
      }
      if (mine.length === 0) return docs
      mine.sort((a, b) => a.index - b.index)
      const out = docs.slice()
      for (const ghost of mine) {
        if (out.some((doc) => doc.rel === ghost.rel)) continue
        out.splice(Math.min(ghost.index, out.length), 0, { ...ghost.doc, knitLeaving: true })
      }
      return out
    }

    function DocRow({ doc, now, active, cursor, relevance, why, num, mark, primary, life,
      glyph, onGlyph, onSelect, onOpenTab, passage, onPassage, optionId, entering, leaving,
      prov, pinned, onAct, relations, relationsTotal, whyOpen, onWhyToggle, onOpenRelation,
      change }) {
      const fresh = now - doc.mtimeMs < NEW_WINDOW_MS
      const rowRef = React.useRef(null)
      const lang = doc.kind === ARTIFACT_CODE ? langBadge(doc.name || doc.rel) : ''

      React.useLayoutEffect(() => {
        if (!motionAllowed()) return
        if (!leaving && (entering === null || entering === undefined)) return
        const el = rowRef.current
        if (!el || typeof el.getBoundingClientRect !== 'function') return
        const box = el.getBoundingClientRect()
        const height = box && box.height > 0 ? box.height : 0
        if (height <= 0) return
        el.style.boxSizing = 'border-box'
        if (leaving) {
          el.style.overflow = 'hidden'
          const anim = el.animate([
            { height: `${height}px`, clipPath: 'inset(0% 0 0 0)', opacity: 1, filter: 'blur(0px)' },
            { height: `${height * 0.55}px`, clipPath: 'inset(45% 0 0 0)', opacity: 0.7, filter: 'blur(1px)', offset: 0.55 },
            { height: '0px', clipPath: 'inset(100% 0 0 0)', opacity: 0, filter: 'blur(2px)' },
          ], { duration: MOTION_EXIT_MS, easing: MOTION_EASE, fill: 'forwards' })
          if (anim && anim.finished && typeof anim.finished.catch === 'function') anim.finished.catch(() => {})
          return
        }
        el.style.overflow = 'hidden'
        const anim = el.animate([
          { height: '0px', transform: 'translateY(26px)', opacity: 0, filter: 'blur(3px)' },
          { height: `${height}px`, transform: 'translateY(0)', opacity: 1, filter: 'blur(0px)' },
        ], { duration: MOTION_ENTER_MS, delay: entering, easing: MOTION_EASE, fill: 'both' })
        const done = anim && anim.finished
        const settle = () => settleEnterAnim(el, anim)
        if (done && typeof done.then === 'function') done.then(settle).catch(settle)
        else settle()
      })

      return h('div', {
        className: `knit-doc${active ? ' active' : ''}${cursor ? ' cursor' : ''}${fresh ? ' fresh' : ''}${leaving ? ' leaving' : ''}`,
        ref: rowRef,
        role: 'option',
        id: optionId,
        'aria-selected': active ? 'true' : 'false',
        'aria-hidden': leaving ? 'true' : undefined,
        'data-knit-rel': doc.rel,
        title: t('row.tooltip', { path: doc.rel }),
        onClick: () => onSelect(doc),
        onDoubleClick: () => onOpenTab(doc),
      },
      num ? h('span', { className: 'knit-num' }, String(num).padStart(2, '0'))
        : (mark ? h('span', { className: 'knit-gapmark', 'aria-hidden': 'true' }, '·') : null),
      h('div', { className: 'knit-body' },
        h('div', { className: 'knit-row1' },
          primary && !glyph ? h('span', { className: 'knit-dot', 'aria-hidden': 'true' }) : null,
          glyph ? h('button', {
            className: 'knit-glyph',
            type: 'button',
            title: glyph.title,
            'aria-label': glyph.title,
            onClick: (event) => {
              if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
              onGlyph(doc)
            },
          },
          h('span', {
            className: 'knit-glyph-mark',
            'data-mark': glyph.status === 'read' ? 'read'
              : glyph.status === 'updated_after_read' ? 'updated'
                : glyph.status === 'reread_after_update' ? 'reread' : 'unread',
            'aria-hidden': 'true',
          }, glyph.status === 'reread_after_update' ? glyph.char : null)) : null,
          h('div', { className: 'knit-title' },
            fresh ? h('span', { className: 'knit-badge' }, '🆕') : null,
            doc.title || doc.name,
            lang ? h('span', { className: 'knit-lang' }, lang) : null),
          change
            ? h('span', { className: 'knit-change-badge' }, t(`changes.status.${change.status}`))
            : null,
          change && !change.binary && (Number.isFinite(change.added) || Number.isFinite(change.removed))
            ? h('span', { className: 'knit-change-count' },
                Number.isFinite(change.added) ? h('span', { className: 'knit-change-add' }, `+${change.added}`) : null,
                Number.isFinite(change.removed) ? h('span', { className: 'knit-change-del' }, `−${change.removed}`) : null)
            : (change && change.binary ? h('span', { className: 'knit-change-count knit-change-binary' }, t('changes.binary')) : null),
          life ? h('span', { className: 'knit-life' }, life) : null,
          h('div', { className: 'knit-time' }, relTime(doc.mtimeMs, now))),
        doc.summary
          ? h('div', { className: 'knit-sum' }, doc.summary)
          : (change ? null : h('div', { className: 'knit-sum empty' }, t('summary.empty'))),
        // ⚠️ **列表行里不再有路径**（2026-09-29 用户要求）：「文档列表中的文档路径，我觉得
        //    不需要出现了，因为点开查看文档详情的时候已经有了，所以这里是重复的，隐藏掉」。
        //    —— 这是**重复信息**，不是「多列砍字段」那种静默降级：预览头
        //    （`.knit-preview-path`：目录收敛成 `…/` + 文件名亮，还可点）已经能定位到是哪一篇，
        //    完整相对路径在它的悬停提示里。
        //    所以删掉的是 `.knit-meta` 这一个节点，**摘要仍然任何情况下都不许 display:none**。
        //    行的定位不走可见路径：`data-knit-rel` 仍在（键盘 / 预览映射靠它）。
        // v0.14：为什么这一篇在这个层里。只有 Context Pack 的条目才有 ——
        // 时间序 / 平铺列表里不渲染这一行（不编造理由）。
        // v0.20（2026-10-07 用户裁决）：**命中段在前、理由在后，同一条 metadata 行**，
        //    中间一条 1px 中性竖线。理由：两条说的都是「这一行为什么在这里」，
        //    分两行等于每行都变高；合一行列表就矮回来一格。
        // ⚠️ 这一行**仍然独占一行**，不并进标题行：标题右侧的省略号会把它截成
        //    「标题命中当前…」，恰好把要传达的东西吃掉（Design §11 字段顺序不变）。
        // ── 2026-10-08 用户规格（v0.21.x 布局改造）：这一行现在是**证据行 + 操作行** ──
        //    左边＝证据（命中段 ｜ 理由），右边＝三个文字动作（固定 → 排除 → 来源词）。
        //    为什么来源词也搬到这里：它和命中段、理由说的是**同一层证据**（这一条怎么进来的），
        //    而固定 / 排除是操作入口 —— 原来四样东西并排挤在标题行右端，是信息过载。
        //    ⚠️ 那一组默认**不显示**（`.knit-rowacts` 的 `visibility:hidden`），
        //    悬停到这一行 / 键盘光标在这一行 / 焦点进入这一行才出现。
        //    ⚠️ 没有命中段、也没有理由时这一行**仍然渲染**（左边就是空的，一个字的占位都不写）：
        //    否则那一条会连固定 / 排除的入口一起没有。为什么不留占位文字 —— 需求 §6.4
        //    「没有证据就不装成有证据的样子」，所以这里连一个「—」都不给。
        (passage || why || onAct || prov) ? h('div', { className: 'knit-subrow' },
          h('div', { className: 'knit-subrow-main' },
            passage ? h('button', {
              className: 'knit-hit',
              type: 'button',
              title: t('row.passages', { range: fmtRange(passage) }),
              onClick: (event) => {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                onPassage(doc, passage)
              },
            }, t('row.passages', { range: fmtRange(passage) })) : null,
            (passage && why) ? h('span', { className: 'knit-subrow-sep', 'aria-hidden': 'true' }) : null,
            why ? (onWhyToggle && relations
              ? h('button', {
                className: 'knit-why',
                type: 'button',
                title: t('rel.toggle'),
                'aria-expanded': whyOpen ? 'true' : 'false',
                onClick: (event) => {
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  onWhyToggle()
                },
              }, why)
              : h('div', { className: 'knit-why', title: `${t('context.why')}：${why}` }, why)) : null),
          (onAct || prov) ? h('div', { className: 'knit-rowacts' },
            onAct ? h('button', {
              className: 'knit-act',
              type: 'button',
              title: t(pinned ? 'control.unpin' : 'control.pin'),
              onClick: (event) => {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                onAct(pinned ? 'unpin' : 'pin', doc.rel)
              },
            }, t(pinned ? 'control.unpin' : 'control.pin')) : null,
            onAct ? h('button', {
              className: 'knit-act',
              type: 'button',
              title: t('control.exclude'),
              onClick: (event) => {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                onAct('exclude', doc.rel)
              },
            }, t('control.exclude')) : null,
            prov ? (onWhyToggle && relations
              ? h('button', {
                className: 'knit-prov',
                type: 'button',
                title: t('rel.toggle'),
                'aria-expanded': whyOpen ? 'true' : 'false',
                onClick: (event) => {
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  onWhyToggle()
                },
              }, prov)
              : h('span', { className: 'knit-prov', title: t('context.why') }, prov)) : null) : null) : null,
        whyOpen && relations ? h('div', { className: 'knit-rellist' },
          ...relations.slice(0, REL_MAX).map((rel, index) => {
            const owner = rel.dir === 'in' ? rel.other : doc.rel
            return h('div', { className: 'knit-relrow', key: `${rel.type}:${rel.dir}:${rel.other}:${index}` },
              h('span', { className: 'knit-reltag' }, t(`rel.${rel.type}`)),
              h('span', { className: 'knit-relwho' }, `${rel.dir === 'in' ? '←' : '→'} ${rel.other}`),
              Number.isInteger(rel.line) ? h('span', { className: 'knit-relline' }, t('rel.line', { line: rel.line })) : null,
              h('button', {
                className: 'knit-relopen',
                type: 'button',
                onClick: (event) => {
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  onOpenRelation(owner, rel.line)
                },
              }, t('rel.open')))
          }),
          relationsTotal > relations.length
            ? h('div', { className: 'knit-relmore' },
              t('rel.more', { n: relationsTotal, max: REL_MAX }))
            : null) : null))
    }

    const THUMB_CACHE = new Map()
    const THUMB_JOBS = []
    let THUMB_ACTIVE = 0

    function thumbCanDownscale() {
      return typeof createImageBitmap === 'function'
        && typeof document !== 'undefined' && typeof document.createElement === 'function'
    }

    function thumbCacheGet(src) {
      const hit = THUMB_CACHE.get(String(src || ''))
      return hit || ''
    }

    function thumbCachePut(src, url) {
      if (!url) return
      const key = String(src || '')
      const old = THUMB_CACHE.get(key)
      if (old && old !== url) { try { URL.revokeObjectURL(old) } catch { /* 无所谓 */ } }
      THUMB_CACHE.set(key, url)
      while (THUMB_CACHE.size > THUMB_CACHE_MAX) {
        const first = THUMB_CACHE.keys().next()
        if (first.done) break
        const stale = THUMB_CACHE.get(first.value)
        THUMB_CACHE.delete(first.value)
        if (stale) { try { URL.revokeObjectURL(stale) } catch { /* 无所谓 */ } }
      }
    }

    async function decodeThumb(src, edge) {
      try {
        const res = await fetch(src, { credentials: 'same-origin' })
        if (!res || res.ok === false) return ''
        const blob = await res.blob()
        if (!blob || !Number(blob.size)) return ''
        let bmp = null
        try {
          bmp = await createImageBitmap(blob, { resizeWidth: edge, resizeQuality: 'low' })
        } catch {
          bmp = await createImageBitmap(blob)
        }
        if (!bmp) return ''
        const w = Math.max(1, bmp.width)
        const h = Math.max(1, bmp.height)
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) { if (bmp.close) bmp.close(); return '' }
        ctx.drawImage(bmp, 0, 0, w, h)
        if (bmp.close) bmp.close()
        const out = await new Promise((resolve) => {
          try { canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.72) } catch { resolve(null) }
        })
        if (!out) return ''
        return URL.createObjectURL(out)
      } catch { return '' }
    }

    function pumpThumbs() {
      while (THUMB_ACTIVE < THUMB_CONCURRENCY && THUMB_JOBS.length > 0) {
        const job = THUMB_JOBS.shift()
        THUMB_ACTIVE += 1
        decodeThumb(job.src, job.edge)
          .then((url) => { if (url) thumbCachePut(job.src, url); job.done(url) })
          .catch(() => job.done(''))
          .finally(() => { THUMB_ACTIVE -= 1; pumpThumbs() })
      }
    }

    function requestThumb(src, edge, done) {
      const key = String(src || '')
      const cached = thumbCacheGet(key)
      if (cached) { done(cached); return () => {} }
      let alive = true
      THUMB_JOBS.push({ src: key, edge, done: (url) => { if (alive) done(url) } })
      pumpThumbs()
      return () => { alive = false }
    }

    function useThumb(src, edge) {
      const cached = thumbCacheGet(src)
      const [state, setState] = React.useState(() => ({ url: cached, settled: Boolean(cached) }))
      React.useEffect(() => {
        const hit = thumbCacheGet(src)
        setState({ url: hit, settled: Boolean(hit) })
        if (hit || !src || !thumbCanDownscale()) return undefined
        return requestThumb(src, edge, (next) => setState({ url: next || thumbCacheGet(src), settled: true }))
      }, [src, edge])
      return state
    }

    function useNearViewport(ref, enabled = true) {
      const [near, setNear] = React.useState(() => typeof IntersectionObserver !== 'function')
      React.useEffect(() => {
        if (!enabled) return undefined
        if (typeof IntersectionObserver !== 'function') { setNear(true); return undefined }
        const node = ref.current
        if (!node) { setNear(true); return undefined }
        const io = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (entry && entry.isIntersecting) { setNear(true); io.disconnect() }
          }
        }, { rootMargin: '240px' })
        io.observe(node)
        return () => { try { io.disconnect() } catch { /* 忽略 */ } }
      }, [enabled])
      return near
    }

    function VideoThumb({ src }) {
      const [duration, setDuration] = React.useState(null)
      const boxRef = React.useRef(null)
      const near = useNearViewport(boxRef, true)
      return h('div', { className: 'knit-thumb', ref: boxRef },
        near ? h('video', {
          preload: 'metadata',
          muted: true,
          playsInline: true,
          src: `${src}#t=0.5`,
          onLoadedMetadata(event) {
            const v = event && event.target
            if (v && Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration)
          },
        }) : null,
        h('span', { className: 'knit-thumb-play', 'aria-hidden': true },
          h('svg', { viewBox: '0 0 24 24', focusable: false },
            h('path', { d: 'M8 5v14l11-7z' }))),
        duration ? h('span', { className: 'knit-thumb-dur' }, fmtDuration(duration)) : null)
    }

    function MediaThumb({ doc, src, edge }) {
      if (doc.kind === 'video') return h(VideoThumb, { src })
      const thumb = useThumb(src, edge)
      const canScale = thumbCanDownscale()
      if (!thumb.url && canScale && !thumb.settled) {
        return h('div', { className: 'knit-thumb knit-thumb-pending', 'aria-hidden': 'true' })
      }
      return h('div', { className: 'knit-thumb' },
        h('img', { loading: 'lazy', decoding: 'async', src: thumb.url || src, alt: doc.name || '', draggable: false }))
    }

    function MediaCard({ doc, now, active, cursor, src, edge, onSelect, onOpenTab, onZoom, onPreview, optionId, favorite, conversation, onHoverStart, onHoverEnd, onCardMenu }) {
      const fresh = now - doc.mtimeMs < NEW_WINDOW_MS
      return h('div', {
        className: `knit-media-card${active ? ' active' : ''}${cursor ? ' cursor' : ''}${fresh ? ' fresh' : ''}`,
        role: 'option',
        id: optionId,
        'aria-selected': active ? 'true' : 'false',
        'data-knit-rel': doc.rel,
        title: conversation ? t('attach.title') : t('row.tooltip', { path: doc.rel }),
        onClick: () => onSelect(doc),
        onDoubleClick: () => (doc.kind === 'image'
          ? (onZoom && onZoom(doc))
          : (onPreview ? onPreview(doc) : onOpenTab(doc))),
        onMouseEnter: onHoverStart ? (event) => onHoverStart(doc, src, event) : undefined,
        onContextMenu: onCardMenu ? (event) => onCardMenu(doc, event) : undefined,
        onMouseLeave: onHoverEnd || undefined,
      },
      h('div', { className: 'knit-media-thumbbox' }, h(MediaThumb, { doc, src, edge })),
      h('div', { className: 'knit-media-meta' },
        h('div', { className: 'knit-media-name', title: doc.name },
          conversation ? h('span', { className: 'knit-conv' }, t('attach.badge')) : null,
          favorite ? h('span', { className: 'knit-fav', title: t('fav.mark'), 'aria-label': t('fav.mark') }, '★') : null,
          fresh ? h('span', { className: 'knit-badge' }, '🆕') : null,
          doc.name),
        h('div', { className: 'knit-media-time' }, relTime(doc.mtimeMs, now))))
    }

    function copyText(text) {
      const value = String(text == null ? '' : text)
      const legacy = () => {
        try {
          const area = document.createElement('textarea')
          area.value = value
          area.setAttribute('readonly', 'readonly')
          area.style.position = 'fixed'
          area.style.top = '-1000px'
          document.body.appendChild(area)
          area.select()
          const ok = document.execCommand('copy')
          document.body.removeChild(area)
          return ok
        } catch (error) {
          return false
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(value).then(() => true, legacy)
      }
      return Promise.resolve(legacy())
    }

    const LANG_BADGE = {
      js: 'JS', mjs: 'JS', cjs: 'JS', ts: 'TS', tsx: 'TSX', jsx: 'JSX', py: 'PY',
      json: 'JSON', html: 'HTML', htm: 'HTML', css: 'CSS', scss: 'SCSS',
      yaml: 'YAML', yml: 'YAML', sh: 'SH', bash: 'SH', zsh: 'SH',
      md: 'MD', map: 'MAP',
    }

    function langBadge(name) {
      const m = /\.([a-z0-9]+)$/i.exec(String(name || ''))
      return m ? (LANG_BADGE[m[1].toLowerCase()] || '') : ''
    }

    const CODE_LINES_MAX = 4000

    const CODE_HL_PAD = 60

    const CODE_HL_MAX_LINES = 800

    function anchorBandFor(anchor, layout) {
      const total = layout && Number.isFinite(layout.total) ? Math.floor(layout.total) : 0
      const lineHeight = layout && Number.isFinite(layout.lineHeight) ? layout.lineHeight : 0
      const offsetTop = layout && Number.isFinite(layout.offsetTop) ? layout.offsetTop : 0
      const startLine = anchor && Number.isFinite(anchor.startLine)
        ? Math.max(1, Math.floor(anchor.startLine)) : 0
      if (!startLine || total <= 0 || startLine > total || !(lineHeight > 0)) return null
      const endLine = anchor && Number.isFinite(anchor.endLine)
        ? Math.max(startLine, Math.floor(anchor.endLine)) : startLine
      const last = Math.min(endLine, total)
      const top = offsetTop + (startLine - 1) * lineHeight
      return {
        top,
        height: (last - startLine + 1) * lineHeight,
        scrollTop: Math.max(0, top - lineHeight * 2),
      }
    }


    const DOC_NEEDLE_CHARS = 40
    const DOC_NEEDLE_MIN = 12
    const DOC_NEEDLE_MAX = 4

    function docNeedleText(value) {
      return String(value == null ? '' : value)
        .replace(/^\s{0,3}(?:#{1,6}\s*|>\s?|(?:[-*+]|\d{1,3}[.)])\s+)/, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/(^|[\s(（])_([^_\n]+)_(?=[\s)）.,:;!?，。：；！？]|$)/g, '$1$2')
        .replace(/[*~`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    function docAnchorNeedles(text, anchor) {
      const out = []
      const body = typeof text === 'string' ? text : ''
      let raw = ''
      if (anchor && Number.isFinite(anchor.startOffset) && Number.isFinite(anchor.endOffset)
        && anchor.endOffset > anchor.startOffset && body) {
        const from = Math.max(0, Math.floor(anchor.startOffset))
        const to = Math.min(body.length, Math.floor(anchor.endOffset))
        if (to > from) raw = body.slice(from, to)
      }
      if (!raw && anchor && typeof anchor.snippet === 'string') raw = anchor.snippet
      if (!raw) return out
      for (const line of raw.split('\n')) {
        if (out.length >= DOC_NEEDLE_MAX) break
        const needle = docNeedleText(line).slice(0, DOC_NEEDLE_CHARS)
        if (needle.length < DOC_NEEDLE_MIN) continue
        if (out.indexOf(needle) < 0) out.push(needle)
      }
      return out
    }

    const DOC_INLINE_DISPLAY = {
      inline: 1, contents: 1, 'inline-block': 1, 'inline-flex': 1, 'inline-grid': 1, ruby: 1,
    }

    function docBlockElement(node, box) {
      let el = node && node.parentElement ? node.parentElement : null
      while (el && el !== box) {
        let display = ''
        try {
          const win = el.ownerDocument && el.ownerDocument.defaultView
          display = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(el).display : ''
        } catch (error) {
          display = ''
        }
        if (!display) return el
        if (!DOC_INLINE_DISPLAY[display]) return el
        el = el.parentElement
      }
      return null
    }

    function docPickOffset(needles, haystack, ratio) {
      if (!Array.isArray(needles) || !haystack) return -1
      let best = -1
      let bestScore = Infinity
      for (const needle of needles) {
        if (!needle) continue
        let at = haystack.indexOf(needle)
        let count = 0
        let localAt = -1
        let localCost = Infinity
        while (at >= 0) {
          count += 1
          const cost = ratio >= 0 && haystack.length
            ? Math.abs(at / haystack.length - ratio)
            : 0
          if (cost < localCost) { localCost = cost; localAt = at }
          at = haystack.indexOf(needle, at + 1)
        }
        if (localAt < 0) continue
        const score = (count === 1 ? 0 : 1) + localCost
        if (score < bestScore) { bestScore = score; best = localAt }
      }
      return best
    }

    function docAnchorHit(box, needles, ratio) {
      const spans = []
      let text = ''
      const walker = document.createTreeWalker(box, 4) // 4 = SHOW_TEXT
      let node = walker.nextNode()
      while (node) {
        const normalized = String(node.nodeValue || '').replace(/\s+/g, ' ')
        if (normalized) {
          spans.push({ node, start: text.length, end: text.length + normalized.length })
          text += normalized
        }
        node = walker.nextNode()
      }
      const at = docPickOffset(needles, text, Number.isFinite(ratio) ? ratio : -1)
      if (at < 0) return null
      const span = spans.find((s) => at >= s.start && at < s.end)
      if (!span) return null
      return docBlockElement(span.node, box)
    }

    function scrollToDocAnchor(box, needles, ratio) {
      if (!box || !Array.isArray(needles) || !needles.length) return false
      if (typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return false
      const hit = docAnchorHit(box, needles, ratio)
      if (!hit || typeof hit.getBoundingClientRect !== 'function') return false
      const scroller = typeof box.closest === 'function' ? box.closest('.knit-preview-body') : null
      const view = scroller || box
      if (view && Number.isFinite(view.scrollTop) && typeof view.getBoundingClientRect === 'function') {
        const delta = hit.getBoundingClientRect().top - view.getBoundingClientRect().top
        view.scrollTop = Math.max(0, Math.round(view.scrollTop + delta) - 8)
      }
      hit.classList.add('knit-doc-hit')
      setTimeout(() => { hit.classList.remove('knit-doc-hit') }, FLASH_MS)
      return true
    }


    function findRanges(haystack, query) {
      const text = typeof haystack === 'string' ? haystack : ''
      const needle = typeof query === 'string' ? query : ''
      if (!text || !needle) return []
      const foldedText = text.toLowerCase()
      const foldedNeedle = needle.toLowerCase()
      const foldable = foldedText.length === text.length && foldedNeedle.length === needle.length
      const hay = foldable ? foldedText : text
      const pin = foldable ? foldedNeedle : needle
      const out = []
      let from = 0
      for (;;) {
        const at = hay.indexOf(pin, from)
        if (at < 0) break
        out.push({ start: at, end: at + pin.length })
        from = at + pin.length
      }
      return out
    }

    function normalizedIndexMap(original) {
      const text = typeof original === 'string' ? original : ''
      const map = []
      let i = 0
      while (i < text.length) {
        map.push(i)
        const isSpace = /\s/.test(text[i])
        i += 1
        if (isSpace) while (i < text.length && /\s/.test(text[i])) i += 1
      }
      return map
    }

    function stepFindIndex(current, total, delta) {
      if (!(total > 0)) return 0
      const at = Number.isFinite(current) ? Math.min(Math.max(0, Math.round(current)), total - 1) : 0
      const next = (at + (delta < 0 ? -1 : 1)) % total
      return next < 0 ? next + total : next
    }

    function findSkippedNode(node) {
      let el = node && node.parentNode
      while (el && el.nodeType === 1) {
        if (String(el.className || '').indexOf('knit-preview-note') >= 0) return true
        el = el.parentNode
      }
      return false
    }

    function paintFindMarks(box, query) {
      if (!box || typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return []
      if (typeof document.createElement !== 'function' || !query) return []
      const walker = document.createTreeWalker(box, 4) // 4 = SHOW_TEXT
      const targets = []
      let node = walker.nextNode()
      while (node) {
        const value = String(node.nodeValue || '')
        if (value && !findSkippedNode(node)) {
          const flat = value.replace(/\s+/g, ' ')
          const ranges = findRanges(flat, query)
          if (ranges.length && node.parentNode) {
            targets.push({ node, value, ranges, map: normalizedIndexMap(value) })
          }
        }
        node = walker.nextNode()
      }
      const marks = []
      for (const target of targets) {
        const pieces = []
        let at = 0
        for (const range of target.ranges) {
          const from = target.map[range.start]
          const to = range.end < target.map.length ? target.map[range.end] : target.value.length
          if (!(from >= at) || !(to > from)) continue
          if (from > at) pieces.push(document.createTextNode(target.value.slice(at, from)))
          const mark = document.createElement('mark')
          mark.className = 'knit-find'
          mark.textContent = target.value.slice(from, to)
          pieces.push(mark)
          marks.push(mark)
          at = to
        }
        if (!pieces.length) continue
        if (at < target.value.length) pieces.push(document.createTextNode(target.value.slice(at)))
        const parent = target.node.parentNode
        for (const piece of pieces) parent.insertBefore(piece, target.node)
        parent.removeChild(target.node)
      }
      return marks
    }

    function clearFindMarks(box) {
      if (!box || typeof box.querySelectorAll !== 'function' || typeof document === 'undefined') return
      const marks = box.querySelectorAll('mark.knit-find')
      const parents = []
      for (let i = 0; i < marks.length; i += 1) {
        const mark = marks[i]
        const parent = mark.parentNode
        if (!parent) continue
        parent.replaceChild(document.createTextNode(String(mark.textContent || '')), mark)
        if (parents.indexOf(parent) < 0) parents.push(parent)
      }
      for (const parent of parents) if (typeof parent.normalize === 'function') parent.normalize()
    }

    function markFindCurrent(marks, index) {
      if (!Array.isArray(marks)) return
      for (let i = 0; i < marks.length; i += 1) {
        const el = marks[i]
        if (!el || !el.classList) continue
        if (i === index) el.classList.add('knit-find-current')
        else el.classList.remove('knit-find-current')
      }
    }

    function scrollMarkIntoView(mark) {
      if (!mark || typeof mark.getBoundingClientRect !== 'function') return false
      const box = typeof mark.closest === 'function' ? mark.closest('.knit-preview-body') : null
      if (!box || !Number.isFinite(box.scrollTop) || typeof box.getBoundingClientRect !== 'function') return false
      const rect = box.getBoundingClientRect()
      const delta = mark.getBoundingClientRect().top - rect.top
      const viewH = Number.isFinite(rect.height) ? rect.height : 0
      const target = box.scrollTop + delta - Math.max(0, viewH / 2 - 10)
      box.scrollTop = Math.max(0, Math.round(target))
      return true
    }

    function DocPane({ text, anchor, anchorSeq, body }) {
      const boxRef = React.useRef(null)
      const startOffset = anchor && Number.isFinite(anchor.startOffset) ? anchor.startOffset : -1
      const endOffset = anchor && Number.isFinite(anchor.endOffset) ? anchor.endOffset : -1
      React.useLayoutEffect(() => {
        const ratio = Number.isFinite(startOffset) && text
          ? Math.min(1, Math.max(0, startOffset / text.length))
          : -1
        scrollToDocAnchor(boxRef.current, docAnchorNeedles(text, anchor), ratio)
      }, [anchorSeq, startOffset, endOffset, text])
      return h('div', { className: 'knit-md-body', ref: boxRef }, body)
    }

    /**
     * 轻量代码预览：行号栏 + 代码正文。
     *
     * 刻意的取舍（需求 §8 §25 §26）：
     *  - **不做折叠、不做 minimap、不做 AST / symbol outline**，不引入 Monaco /
     *    CodeMirror。Knit 不是编辑器。
     *  - ⚠️ v0.19 原本连**语法高亮**也不做（正文单色）。v0.20 期间用户改主意了
     *    （2026-10-07：「对于一个阅读代码用户来说，可读性太低了」，并给了 DSH
     *    自己那份带行号的代码视图当参照），于是接上**官方高亮器** —— 颜色全部来自
     *    主题包的 `--shiki-*`，见上面 `useCodeSpans` 那段注释与 `Knit-决策记录.md`。
     *    高亮是**同步**算完再渲染的（`React.useMemo`，带按文件的缓存）；让帧方案实测更慢，
     *    已否决，理由见 `Knit-决策记录.md`。
     *  - 行号仍是**一个**文本节点（靠 `white-space: pre` 换行）；正文是逐 token 的
     *    片段，但**行与行之间只隔一个 '\n' 文本节点**、不新增逐行元素 —— 于是
     *    行高几何（`pre.scrollHeight / 行数`）、横向滚动、命中横带全部照旧。
     *  - 字体、配色全部走既有 `--knit-*` / `--dsw-alias-*` / `--shiki-*` 变量，
     *    随 light/dark 主题走。
     *
     * @param {{rel?: string, text: string, language?: string|null, anchor?: {startLine?:number, endLine?:number}|null,
     *   anchorSeq?:number}} props -
     *   `preview.text` 原文；`language` = **宿主分类层给的**语言标识（客户端不许自己看
     *   扩展名，见渲染点那条注释），原样喂给官方高亮器；`anchor`（v0.20）= 要点亮并
     *   滚动过去的行区间（`doc.matches[0]`）；`anchorSeq` 每次点片段 +1（重复点同一段
     *   也要再滚一次）
     * @returns {import('react').ReactElement} 元素
     */
    function CodePane({ rel, text, language, anchor, anchorSeq }) {
      const lines = String(text == null ? '' : text).split('\n')
      if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
      const clipped = lines.length > CODE_LINES_MAX
      const shown = clipped ? lines.slice(0, CODE_LINES_MAX) : lines
      const shownLines = shown.length
      const shownText = shown.join('\n')

      const anchorStart = anchor && Number.isFinite(anchor.startLine) ? anchor.startLine : 0
      const anchorEnd = anchor && Number.isFinite(anchor.endLine) ? anchor.endLine : 0

      const hlFrom = anchorEnd > 0 ? Math.max(0, anchorStart - 1 - CODE_HL_PAD) : 0
      const hlTo = anchorEnd > 0
        ? Math.min(shownLines, anchorEnd + CODE_HL_PAD, hlFrom + CODE_HL_MAX_LINES)
        : 0
      const hlLines = Math.max(0, hlTo - hlFrom)
      const hlText = hlLines > 0 ? shown.slice(hlFrom, hlTo).join('\n') : ''
      const highlighter = useCodeSpans(language)
      const spans = React.useMemo(() => {
        if (typeof highlighter !== 'function' || hlLines === 0) return null
        return cachedCodeSpans(`${rel || ''}#${hlFrom}-${hlTo}`, hlText, () => {
          try {
            const out = highlighter(hlText)
            return Array.isArray(out) && out.length === hlLines ? out : null
          } catch (error) { return null }
        })
      }, [rel, highlighter, hlText, hlLines])

      const body = React.useMemo(() => {
        if (!spans || hlLines === 0) return shownText
        const nodes = []
        if (hlFrom > 0) nodes.push(shown.slice(0, hlFrom).join('\n'), '\n')
        for (let i = 0; i < spans.length; i += 1) {
          if (i > 0) nodes.push('\n')
          const runs = spans[i] || []
          for (let j = 0; j < runs.length; j += 1) {
            const run = runs[j]
            if (!run || typeof run.text !== 'string' || run.text === '') continue
            nodes.push(h('span', { key: i + '-' + j, style: run.style || null }, run.text))
          }
        }
        if (hlTo < shownLines) nodes.push('\n', shown.slice(hlTo).join('\n'))
        return nodes
      }, [spans, shownText, shownLines, hlFrom, hlTo, hlLines])

      let gutter = ''
      for (let i = 1; i <= shown.length; i += 1) gutter += (i === 1 ? '' : '\n') + i
      const paneRef = React.useRef(null)
      const srcRef = React.useRef(null)
      const [band, setBand] = React.useState(null)
      React.useLayoutEffect(() => {
        const pre = srcRef.current
        if (!pre || typeof pre.getBoundingClientRect !== 'function') {
          setBand(null)
          return
        }
        const total = shown.length
        const lineHeight = total > 0 && typeof pre.scrollHeight === 'number' && pre.scrollHeight > 0
          ? pre.scrollHeight / total : 0
        const box = anchorBandFor(anchor, { total, lineHeight, offsetTop: Number(pre.offsetTop) || 0 })
        setBand(box ? { top: box.top, height: box.height } : null)
        if (!box) return
        const scroller = typeof pre.closest === 'function' ? pre.closest('.knit-preview-body') : null
        if (scroller && Number.isFinite(scroller.scrollTop)) scroller.scrollTop = box.scrollTop
      }, [anchorStart, anchorEnd, anchorSeq, text, shown.length])
      return h('div', { className: 'knit-codepane', ref: paneRef },
        band ? h('div', {
          className: 'knit-code-hit',
          'aria-hidden': 'true',
          style: { top: `${Math.round(band.top)}px`, height: `${Math.round(band.height)}px` },
        }) : null,
        h('div', { className: 'knit-code-gutter', 'aria-hidden': 'true' }, gutter),
        h('pre', { className: 'knit-code-src', ref: srcRef }, body),
        clipped
          ? h('div', { className: 'knit-preview-note' },
            t('preview.codeTruncated', { n: CODE_LINES_MAX }))
          : null)
    }

    function DiffPane({ diff }) {
      const lines = Array.isArray(diff.lines) ? diff.lines : []
      const rows = lines.map((line, i) => h('div', {
        key: `${i}-${line.type}`,
        className: `knit-diff-line ${line.type}`,
      },
        h('span', { className: 'knit-diff-old' }, line.oldNo == null ? '' : String(line.oldNo)),
        h('span', { className: 'knit-diff-new' }, line.newNo == null ? '' : String(line.newNo)),
        h('span', { className: 'knit-diff-sign' }, line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '),
        h('span', { className: 'knit-diff-text' }, line.text === '' ? ' ' : line.text)))
      const head = h('div', { className: 'knit-diff-sum' },
        h('span', { className: 'knit-diff-file' }, diff.rel || ''),
        h('span', { className: 'knit-diff-add' }, `+${Number(diff.added) || 0}`),
        h('span', { className: 'knit-diff-del' }, `−${Number(diff.removed) || 0}`),
        diff.binary ? h('span', { className: 'knit-diff-note' }, t('changes.binary')) : null,
        diff.truncated ? h('span', { className: 'knit-diff-note' }, t('diff.truncated')) : null)
      const body = diff.binary
        ? h('div', { className: 'knit-preview-note' }, t('diff.binary'))
        : h('div', { className: 'knit-diff-body' }, rows)
      return h('div', { className: 'knit-diff' }, head, body)
    }

    function PreviewPanel({ preview, pathImages, fullscreen, ratio, links, linksExpanded, onToggleLinks, onOpenLink, onClose, onOpenLocal, onReveal, onOpenMap, onOpenWeb, onToggleFullscreen, onResizeStart, find, bodyRef, favorite, onToggleFavorite }) {
      const isMedia = preview.kind === 'image' || preview.kind === 'video'
      const previewPath = splitRelPath(preview.rel)

      const isCodeView = preview.kind === ARTIFACT_CODE || preview.kind === KIND_GENERATED
      const isWebPage = isCodeView && (preview.language === 'html'
        || (!preview.language && langBadge(preview.title || preview.rel) === 'HTML'))
      const [copied, setCopied] = React.useState(false)
      const [copyFailed, setCopyFailed] = React.useState(false)
      React.useEffect(() => {
        if (!copied) return undefined
        const id = setTimeout(() => setCopied(false), 1600)
        return () => clearTimeout(id)
      }, [copied])
      React.useEffect(() => {
        if (!copyFailed) return undefined
        const id = setTimeout(() => setCopyFailed(false), 2400)
        return () => clearTimeout(id)
      }, [copyFailed])
      React.useEffect(() => {
        setCopied(false)
        setCopyFailed(false)
      }, [preview.rel])
      const onCopySource = React.useCallback(() => {
        copyText(preview.text).then((ok) => {
          if (ok) setCopied(true)
          else setCopyFailed(true)
        })
      }, [preview.text])

      const linkItems = (title, items, emptyText) => h('div', { className: 'knit-links-group' },
        h('div', { className: 'knit-links-label' }, title),
        items.length === 0
          ? h('div', { className: 'knit-links-empty' }, emptyText)
          : h('ul', { className: 'knit-links-list' },
            items.map((item) => h('li', { key: item.rel },
              h('button', {
                type: 'button',
                className: 'knit-link-row',
                title: item.rel,
                onClick: () => onOpenLink(item),
              },
              h('span', { className: 'knit-link-name' }, item.title),
              h('span', { className: 'knit-link-path' }, item.rel))))))

      const findBar = find && find.on && !isMedia
        ? h('div', { className: 'knit-findbar' },
            h('div', { className: 'knit-searchwrap' },
              h('input', {
                className: 'knit-filter knit-findinput',
                ref: find.inputRef,
                value: find.query,
                placeholder: t('find.placeholder'),
                'aria-label': t('find.aria'),
                onChange: (event) => find.onQuery(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    find.onStep(event.shiftKey ? -1 : 1)
                  } else if (event.key === 'Escape') {
                    event.stopPropagation()
                    find.onClose()
                  }
                },
              })),
            h('span', { className: 'knit-findcount', 'aria-live': 'polite' },
              !find.query
                ? ''
                : (find.count > 0
                    ? t('find.count', { current: Math.min(find.index, find.count - 1) + 1, total: find.count })
                    : t('find.none'))),
            h('button', {
              type: 'button', className: 'knit-findnav', title: t('find.prev'),
              disabled: find.count === 0, onClick: () => find.onStep(-1),
            }, '↑'),
            h('button', {
              type: 'button', className: 'knit-findnav', title: t('find.next'),
              disabled: find.count === 0, onClick: () => find.onStep(1),
            }, '↓'),
            h('button', {
              type: 'button', className: 'knit-preview-close', title: t('find.close'), onClick: find.onClose,
            }, '✕'))
        : null

      const linksBar = (() => {
        if (!links || !onToggleLinks) return null
        if (links.status === 'loading') {
          return h('div', { className: 'knit-links' },
            h('div', { className: 'knit-links-state' }, t('preview.loading')))
        }
        if (links.status !== 'ready') {
          return h('div', { className: 'knit-links' },
            h('div', { className: 'knit-links-state' }, t('links.failed')))
        }
        const incoming = links.incoming || []
        const outgoing = links.outgoing || []
        return h('div', { className: `knit-links${linksExpanded ? ' is-open' : ''}` },
          h('button', {
            type: 'button',
            className: 'knit-links-head',
            'aria-expanded': linksExpanded ? 'true' : 'false',
            onClick: onToggleLinks,
            title: links.rel,
          },
          h('span', { className: 'knit-links-arrow' }, linksExpanded ? '▾' : '▸'),
          h('span', { className: 'knit-links-summary' },
            t('links.summary', { in: links.incomingTotal || 0, out: links.outgoingTotal || 0 }))),
          links.limited
            ? h('div', { className: 'knit-links-note' }, t('links.incomplete'))
            : null,
          linksExpanded
            ? h('div', { className: 'knit-links-body' },
              linkItems(t('links.incoming'), incoming, t('links.noneIn')),
              linkItems(t('links.outgoing'), outgoing, t('links.noneOut')),
              (links.incomingTotal > incoming.length || links.outgoingTotal > outgoing.length)
                ? h('div', { className: 'knit-links-note' },
                  t('links.more', {
                    count: Math.max(
                      (links.incomingTotal || 0) - incoming.length,
                      (links.outgoingTotal || 0) - outgoing.length,
                    ),
                  }))
                : null)
            : null)
      })()

      const isCode = preview.kind === ARTIFACT_CODE || preview.kind === KIND_GENERATED
      const body = preview.diff
        ? (preview.diff.loading
            ? h('div', { className: 'knit-preview-note' }, t('diff.loading'))
            : preview.diff.error
              ? h('div', { className: 'knit-preview-note' }, t('diff.failed'))
              : h(DiffPane, { diff: preview.diff }))
        : preview.status === 'loading'
        ? h('div', { className: 'knit-preview-note' }, t('preview.loading'))
        : preview.status === 'error'
          ? h('div', { className: 'knit-preview-note' }, t('list.failed', { error: preview.error }))
          : preview.kind === 'image'
            ? h('img', { className: 'knit-preview-media', src: preview.src, alt: preview.title || preview.rel })
            : preview.kind === 'video'
              ? h('video', {
                  className: 'knit-preview-media',
                  src: preview.src,
                  controls: true,
                  autoPlay: true,
                  muted: true,
                  playsInline: true,
                  'aria-label': t('media.play'),
                })
              : isCode
                ? h(CodePane, {
                    rel: preview.rel,
                    text: preview.text,
                    language: preview.language,
                    anchor: preview.anchor,
                    anchorSeq: preview.anchorSeq,
                  })
                : MarkdownText
                ? h(DocPane, {
                    text: preview.text,
                    anchor: preview.anchor,
                    anchorSeq: preview.anchorSeq,
                    body: h(MarkdownText, {
                      text: preview.text,
                      labels: { code: { copyLabel: t('code.copy'), copiedLabel: t('code.copied') }, footnotes: '' },
                      pathImages: pathImages || undefined,
                    }),
                  })
                : h('div', null,
                    h('div', { className: 'knit-preview-note' },
                      t('preview.rawFallback')),
                    h('pre', { className: 'knit-raw' }, preview.text))

      return h('div', {
        className: 'knit-preview',
        style: fullscreen ? undefined : { height: `${Math.round(ratio * 100)}%` },
      },
        fullscreen ? null : h('div', { className: 'knit-resize', onPointerDown: onResizeStart, title: t('preview.resizeTitle') }),
        h('div', { className: 'knit-preview-head' },
          h('button', {
            type: 'button',
            className: 'knit-preview-path',
            title: onReveal ? t('preview.reveal', { path: preview.rel }) : preview.rel,
            disabled: !onReveal,
            onClick: () => { if (onReveal) onReveal() },
          },
          previewPath.dir
            ? h('span', { className: 'knit-preview-dir' }, '…/')
            : null,
          h('span', { className: 'knit-preview-name' }, previewPath.name)),
          isCodeView && !preview.diff
            ? h('button', {
                className: 'knit-btn',
                onClick: onCopySource,
                title: copyFailed ? t('preview.copyFailed') : t('code.copy'),
              }, copied ? t('code.copied') : t('code.copy'))
            : null,
          isCodeView && !preview.diff && preview.mapRel
            ? h('button', {
                className: 'knit-btn knit-btn-quiet',
                onClick: () => { if (onOpenMap) onOpenMap(preview.mapRel) },
                title: t('preview.sourceMapTitle'),
              }, t('preview.sourceMap'))
            : null,
          h('button', {
            className: 'knit-btn',
            onClick: onToggleFullscreen,
            title: fullscreen ? t('preview.exitFullscreenTitle') : t('preview.fullscreenTitle'),
          }, fullscreen ? t('preview.exitFullscreen') : t('preview.fullscreen')),
          isMedia && onToggleFavorite
            ? h('button', {
                className: 'knit-btn',
                onClick: () => onToggleFavorite(preview.rel),
                title: favorite ? t('fav.removeTitle') : t('fav.addTitle'),
              }, favorite ? t('fav.on') : t('fav.off'))
            : null,
          !isMedia
            ? h('button', {
                className: 'knit-btn',
                onClick: () => { if (find) find.onOpen() },
                title: t('find.openTitle'),
              }, t('find.openBtn'))
            : null,
          isWebPage
            ? h('button', {
                className: 'knit-btn',
                onClick: () => { if (onOpenWeb) onOpenWeb() },
                disabled: !onOpenWeb,
                title: onOpenWeb ? t('preview.openWebTitle', { path: preview.rel }) : preview.rel,
              }, t('preview.openWeb'))
            : null,
          h('button', {
            className: 'knit-btn',
            onClick: () => { if (onOpenLocal) onOpenLocal() },
            disabled: !onOpenLocal,
            title: onOpenLocal ? t('preview.openLocal', { path: preview.rel }) : preview.rel,
          }, t('preview.openLocalBtn')),
          h('button', { className: 'knit-preview-close', onClick: onClose, title: t('preview.close') }, '✕')),
        linksBar,
        findBar,
        h('div', {
          className: `knit-preview-body${isMedia ? ' is-media' : ''}`,
          ref: bodyRef,
        },
          !isMedia && preview.truncated ? h('div', { className: 'knit-preview-note' }, t('preview.truncated')) : null,
          body))
    }

