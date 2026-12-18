    function KnitBody({ sessionId, openInTab, visible }) {
      ensureStyle()

      const [notice, setNotice] = React.useState('')
      const [sort, setSort] = React.useState(readSortPref)
      const [kind, setKind] = React.useState(readKindPref)
      const [state, setState] = React.useState({
        status: 'loading', docs: [], root: '', total: 0, error: '', mode: 'time',
        context: null,
        usage: null,
        sig: '',
        control: null,
        semantic: null,
      })
      const [preview, setPreview] = React.useState(null)
      const [, bumpTick] = React.useState(0)
      const [cursor, setCursor] = React.useState('')
      const [query, setQuery] = React.useState('')
      const [ratio, setRatio] = React.useState(readRatioPref)
      const [fullscreen, setFullscreen] = React.useState(false)

      const listRef = React.useRef(null)
      const rootRef = React.useRef(null)

      const [listWidth, setListWidth] = React.useState(0)

      const [links, setLinks] = React.useState(null)
      const [linksExpandedTick, setLinksExpandedTick] = React.useState(0)

      const [usageOn, setUsageOn] = React.useState(readUsagePref)
      const [changesOn, setChangesOn] = React.useState(readChangesPref)
      const [changesData, setChangesData] = React.useState(null)

      const [gapOpen, setGapOpen] = React.useState(false)
      const [deltaOpen, setDeltaOpen] = React.useState(false)
      const [whyOpen, setWhyOpen] = React.useState('')

      const [retrieval, setRetrieval] = React.useState(readRetrievalPref)
      const [semForm, setSemForm] = React.useState(null)
      const [semBusy, setSemBusy] = React.useState(false)
      const [semNotice, setSemNotice] = React.useState('')

      const [attachments, setAttachments] = React.useState([])
      const attachmentDocs = React.useMemo(() => (Array.isArray(attachments) ? attachments : [])
        .slice()
        .sort((a, b) => (Number.isFinite(b.at) ? b.at : 0) - (Number.isFinite(a.at) ? a.at : 0))
        .map((item) => ({
          rel: item.id,
          name: item.name,
          title: item.name,
          path: '',
          kind: item.kind === 'video' ? 'video' : 'image',
          mtimeMs: Number.isFinite(item.at) ? item.at : Date.now(),
          size: Number.isFinite(item.bytes) ? item.bytes : 0,
          summary: '',
          score: null,
          attachmentId: item.id,
          conversation: true,
        })), [attachments])

      const [favorites, setFavorites] = React.useState([])
      React.useEffect(() => {
        setFavorites(favoriteRelsFor(parseFavorites(readPref(FAV_KEY)), state.root))
      }, [state.root])
      const favoriteSet = React.useMemo(() => new Set(favorites), [favorites])
      const toggleFavorite = React.useCallback((rel) => {
        const next = toggleFavoriteList(favorites, rel)
        setFavorites(next)
        const key = state.root || ''
        if (!key) return                     // 工作区未知 ⇒ 只活到这次会话结束，不写脏数据
        const table = parseFavorites(readPref(FAV_KEY))
        if (next.length) table[key] = next
        else delete table[key]
        const roots = Object.keys(table)
        while (roots.length > FAV_MAX_ROOTS) {
          const drop = roots.find((r) => r !== key)
          if (!drop) break
          delete table[drop]
          roots.splice(roots.indexOf(drop), 1)
        }
        writePref(FAV_KEY, JSON.stringify(table))
      }, [favorites, state.root])



      React.useEffect(() => {
        const host = listRef.current
        if (!host || typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver((entries) => {
          const width = entries && entries[0] && entries[0].contentRect
            ? entries[0].contentRect.width
            : 0
          if (width) setListWidth((prev) => (Math.abs(width - prev) < 1 ? prev : width))
        })
        observer.observe(host)
        return () => observer.disconnect()
      }, [])

      // Local is a separate browsing scope stored alongside the preferred Global kind.
      // Keeping it in the existing kind state preserves the component's hook order.
      const localMode = kind === SCOPE_LOCAL
      const effectiveSort = localMode ? 'time' : (kind === KIND_MEDIA || kind === KIND_CHANGES ? 'time' : sort)

      const load = React.useCallback(async (alive) => {
        const live = () => typeof alive !== 'function' || alive()
        if (!live()) return
        if (!sessionId) {
          setState({ status: 'error', docs: [], root: '', total: 0, error: t('error.noSession'), mode: 'time', context: null })
          return
        }
        try {
          if (localMode) {
            const res = await fetch(`${LOCAL_API}?sessionId=${encodeURIComponent(sessionId)}&limit=200`, { headers: { accept: 'application/json' }, cache: 'no-store' })
            const data = await res.json()
            if (!live()) return
            if (data && data.ok) {
              const docs = (Array.isArray(data.docs) ? data.docs : []).map((doc) => {
                const rel = String(doc.rel || '')
                const parent = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
                return {
                  ...doc,
                  title: doc.title || doc.name || rel,
                  name: doc.name || rel,
                  summary: doc.description || (parent ? `${parent}/` : './'),
                  score: null,
                }
              })
              const sig = JSON.stringify(data)
              setState((prev) => (prev.status === 'ready' && prev.sig === sig ? prev : {
                status: 'ready', docs, root: data.root || '', hostRoot: data.hostRoot || data.root || '',
                total: Number.isFinite(data.total) ? data.total : docs.length, error: '', mode: 'time',
                context: null, usage: null, control: null, semantic: null, sig,
              }))
            } else {
              setState({ status: 'error', docs: [], root: '', total: 0, error: hostMessage(data), mode: 'time', context: null, usage: null })
            }
            return
          }
          const url = `${LIST_API}?sessionId=${encodeURIComponent(sessionId)}&limit=40&sort=${effectiveSort}&kind=${kind}&retrieval=${effectiveSort === 'relevance' && retrieval === 'hybrid' ? 'hybrid' : 'lexical'}${usageOn ? '&usage=1' : ''}`
          const res = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
          const data = await res.json()
          if (!live()) return
          if (data && data.ok) {
            const sig = JSON.stringify(data)
            setState((prev) => (prev.status === 'ready' && prev.sig === sig ? prev : {
              status: 'ready',
              changesStatus: prev.changesStatus || null,
              docs: data.docs || [],
              root: data.root || '',
              hostRoot: data.hostRoot || data.root || '',
              total: data.total || 0,
              error: '',
              mode: data.mode || 'time',
              context: data.context || null,
              usage: data.usage || null,
              control: data.control || null,
              semantic: data.semantic || null,
              sig,
            }))
          } else {
            setState({ status: 'error', docs: [], root: '', total: 0, error: hostMessage(data), mode: 'time', context: null, usage: null })
          }
        } catch (error) {
          if (!live()) return
          setState({ status: 'error', docs: [], root: '', total: 0, error: String((error && error.message) || error), mode: 'time', context: null, usage: null })
        }
          if (kind === KIND_MEDIA) {
            try {
              const ares = await fetch(`${ATTACH_LIST_API}?sessionId=${encodeURIComponent(sessionId)}`, {
                headers: { accept: 'application/json' }, cache: 'no-store',
              })
              const adata = await ares.json()
              if (!live()) return
              if (adata && adata.ok && Array.isArray(adata.items)) {
                const items = adata.items
                setAttachments((prev) => (prev.length === items.length
                  && items.every((item, i) => item && prev[i] && item.id === prev[i].id) ? prev : items))
              }
            } catch { /* 安静：这一档少几张图，不影响文件列表 */ }
          }

        const wantChanges = effectiveSort === 'relevance' && changesOn
        if (!wantChanges) {
          setChangesData((prev) => (prev === null ? prev : null))
          return
        }
        try {
          const res = await fetch(`${CHANGES_API}?sessionId=${encodeURIComponent(sessionId)}&limit=40&sort=relevance`, {
            headers: { accept: 'application/json' }, cache: 'no-store',
          })
          const data = await res.json()
          if (!live()) return
          setChangesData((prev) => {
            if (!data || !data.ok) return { failed: true, reason: 'request' }
            const sig = JSON.stringify(data)
            return (prev && prev.sig === sig) ? prev : { ...data, sig }
          })
        } catch {
          if (!live()) return
          setChangesData({ failed: true, reason: 'request' })
        }
        const now = Date.now()
        bumpTick((prev) => (Math.floor(now / 60000) === Math.floor(prev / 60000) ? prev : now))
      }, [sessionId, sort, kind, usageOn, retrieval, changesOn, localMode])

      React.useEffect(() => {
        if (visible === false) return undefined
        let alive = true
        let timer = null
        const isAlive = () => alive
        const run = async () => {
          await load(isAlive)
          if (alive) timer = setTimeout(run, POLL_MS)
        }
        run()
        return () => { alive = false; if (timer) clearTimeout(timer) }
      }, [load, visible])

      const act = React.useCallback(async (action, rel) => {
        if (!sessionId || !rel) return
        try {
          const res = await fetch(`${CONTROL_API}?sessionId=${encodeURIComponent(sessionId)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({ action, rel }),
          })
          const data = await res.json()
          if (data && data.ok && data.control) {
            setNotice('')
            setWhyOpen('')
            setState((prev) => ({ ...prev, control: data.control, sig: '' }))
            await load(true)
          } else {
            setNotice(t('control.failed', { error: hostMessage(data) }))
          }
        } catch (error) {
          setNotice(t('control.failed', { error: String((error && error.message) || error) }))
        }
      }, [sessionId, load])

      const changesStatus = state.changesStatus || null
      const changeView = changeStatusOf(changesStatus)
      const changeDocsAll = changeDocsOf(changesStatus)
      const changeText = query.trim().toLowerCase()
      const changeDocs = changeText
        ? changeDocsAll.filter((doc) => docMatchesQuery(doc, changeText))
        : changeDocsAll
      const visibleDocs = React.useMemo(() => {
        if (kind === KIND_CHANGES) return changeDocs
        const all = Array.isArray(state.docs) ? state.docs : []
        const q = query.trim().toLowerCase()
        if (!q) return all
        return all.filter((doc) => docMatchesQuery(doc, q))
      }, [kind, changeDocs, state.docs, query])

      const mediaLayout = mediaLayoutFor(Math.max(0, listWidth - LIST_PAD_X - MEDIA_GRID_PAD_X))

      const mediaEdge = thumbEdgeFor(mediaLayout.cell)

      const mediaGrid = (docs) => h('div', {
        className: 'knit-media-grid',
        role: 'group',
        style: {
          '--knit-media-cell': `${mediaLayout.cell}px`,
          ...(mediaLayout.scaled ? { '--knit-media-label': 'none' } : {}),
        },
      }, docs.map(renderEntry),
      mediaVisibleDocs().length < mediaDocs.length
        ? h('div', { key: 'knit-media-more', className: 'knit-media-more', 'data-knit-media-more': '1', ref: mediaSentinelRef },
            h('span', { className: 'knit-media-more-text' }, t('media.loadingMore')))
        : null)

      const docsGrid = (docs, numbers, primary, withLife) => {
        const mark = Boolean(numbers && numbers.size > 0)
        return docs.map((doc) =>
          renderEntry(doc, numbers ? numbers.get(doc.rel) || 0 : 0, Boolean(primary), mark, withLife))
      }

      const relevance = !localMode && state.mode === 'relevance' && kind !== KIND_CHANGES
      const filtering = query.trim().length > 0

      const contextBody = (view) => view.sections.map((section) => h('div', {
        className: `knit-tier${flashTier === section.key ? ' flash' : ''}`,
        key: section.key,
        'data-knit-tier': section.key,
        role: 'presentation',
      },
      h('div', { className: 'knit-tierline', role: 'presentation' },
        h('span', { className: 'knit-tiername' }, t(section.titleKey)),
        section.hintKey
          ? h('span', { className: 'knit-tierhint' }, t(section.hintKey, section.hintParams))
          : null),
      docsGrid(withGhosts(section.key, section.docs), view.numbers, section.key === 'primary', true)))



      const contextView = React.useMemo(() => {
        const pack = state.context
        if (!relevance || (kind !== KIND_DOC && kind !== KIND_CODE) || !pack) return null
        const tiers = [
          ['primary', 'context.primary', 'context.primaryHint'],
          ['supporting', 'context.supporting', 'context.supportingHint'],
          ['related', 'context.related', 'context.relatedHint'],
        ]
        const visible = new Set(visibleDocs.filter((doc) => !isMedia(doc)).map((doc) => doc.rel))
        const hitByRel = new Map()
        for (const doc of visibleDocs) {
          if (Array.isArray(doc.matches) && doc.matches.length > 0) hitByRel.set(doc.rel, doc.matches)
        }
        const withHits = (item) => (item.matches ? item
          : (hitByRel.has(item.rel) ? { ...item, matches: hitByRel.get(item.rel) } : item))
        const sections = []
        const pinned = Array.isArray(pack.pinned) ? pack.pinned.filter((item) => visible.has(item.rel)).map(withHits) : []
        if (pinned.length > 0) {
          sections.push({ key: 'pinned', titleKey: 'context.pinned', hintKey: 'context.pinnedHint', docs: pinned })
        }
        const changeRows = changeRowsOf(changesData)
        const changeState = changeStatusOf(changesData)
        const q = query.trim().toLowerCase()
        const changeDocs = changeRows.filter((item) => !isMedia(item) && docMatchesQuery(item, q)).map(withHits)
        if (changeDocs.length > 0) {
          sections.push({ key: 'changes', titleKey: 'context.changes', hintKey: 'context.changesHint', docs: changeDocs })
        } else if (changesOn && changesData !== null && !changeState.read) {
          sections.push({
            key: 'changes', titleKey: 'context.changes', hintKey: 'context.changesUnreadable',
            hintParams: { reason: t(changeReasonKey(changeState.reason)) },
            docs: [],
          })
        } else if (changesOn && changeState.read && changeState.filesTotal > 0) {
          sections.push({
            key: 'changes', titleKey: 'context.changes',
            hintKey: 'context.changesEmpty', hintParams: { files: changeState.filesTotal },
            docs: [],
          })
        }
        for (const [tierKey, titleKey, hintKey] of tiers) {
          const items = Array.isArray(pack[tierKey]) ? pack[tierKey] : []
          const docs = items.filter((item) => visible.has(item.rel)).map(withHits)
          if (docs.length > 0) sections.push({ key: tierKey, titleKey, hintKey, docs })
        }
        const placed = new Set()
        for (const tierKey of ['primary', 'supporting', 'related']) {
          for (const item of (Array.isArray(pack[tierKey]) ? pack[tierKey] : [])) placed.add(item.rel)
        }
        for (const item of (Array.isArray(pack.pinned) ? pack.pinned : [])) placed.add(item.rel)
        for (const item of changeRows) placed.add(item.rel)
        const rest = visibleDocs.filter((doc) => !isMedia(doc) && !placed.has(doc.rel))
        if (rest.length > 0) {
          sections.push({ key: 'other', titleKey: 'context.other', hintKey: '', docs: rest })
        }
        if (sections.length === 0) return null
        const numbers = new Map()
        for (const section of sections) {
          if (section.key === 'other' || section.key === 'pinned' || section.key === 'changes') continue
          for (const doc of section.docs) numbers.set(doc.rel, numbers.size + 1)
        }
        const flat = []
        for (const section of sections) for (const doc of section.docs) flat.push(doc)
        return { sections, flat, numbers }
      }, [relevance, kind, state.context, changesData, visibleDocs, query])

      const mediaDocs = React.useMemo(() => {
        const byTimeDesc = (a, b) => (Number.isFinite(b.mtimeMs) ? b.mtimeMs : 0) - (Number.isFinite(a.mtimeMs) ? a.mtimeMs : 0)
        const merged = (Array.isArray(visibleDocs) ? visibleDocs : []).concat(attachmentDocs)
        return orderFavorites(merged.slice().sort(byTimeDesc), favoriteSet)
      }, [visibleDocs, favoriteSet, attachmentDocs])
      const navDocsOf = () => {
        if (kind === KIND_CHANGES) return visibleDocs
        if (kind === KIND_MEDIA && !contextView) return mediaVisibleDocs()
        return contextView ? contextView.flat : visibleDocs
      }

      React.useEffect(() => {
        const list = navDocsOf()
        if (list.length === 0) {
          if (cursor !== '') setCursor('')
          return
        }
        if (!list.some((doc) => doc.rel === cursor)) setCursor(list[0].rel)
      }, [kind, query, cursor, state.docs, mediaDocs, visibleDocs, contextView])

      React.useEffect(() => {
        setMediaShown((prev) => (prev === 0 ? prev : 0))
      }, [kind, query])

      React.useEffect(() => {
        if (mediaDocs.length <= mediaFirstBatch(mediaLayout.columns)) return undefined
        if (typeof IntersectionObserver !== 'function') return undefined
        const node = mediaSentinelRef.current
        const root = listRef.current
        if (!node) return undefined
        const io = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (!entry || !entry.isIntersecting) continue
            setMediaShown((prev) => {
              const all = mediaDocs.length
              const base = prev > 0 ? prev : mediaFirstBatch(mediaLayout.columns)
              return mediaNextCount(Math.min(base, all), all)
            })
          }
        }, { root: root || null, rootMargin: '320px' })
        io.observe(node)
        return () => { try { io.disconnect() } catch { /* 忽略 */ } }
      }, [mediaDocs.length, mediaLayout.columns])

      /* 键盘焦点跟手滚进视口（测试环境没有 DOM，静默跳过）。
         ⚠️ 2026-10-04（交互审的那个 bug）：这里曾经把 `state.docs` 也放进依赖里，而那是**每 5 秒
         轮询一次的新数组** —— 于是「刷新到了新数据」被当成了「用户按了方向键」。光标默认落在第一行，
         用户往下滚过之后那一行必然不在视口里 ⇒ 列表每 5 秒被拽回第一行一次，用户的原话是
         「我没有输入任何的对话……文档列表就开始跳动」。滚动**只在光标真的换了**（或搜索词变了）时发生，
         而且只在列表拿着键盘焦点时发生 —— 这条服务的是键盘导航；鼠标点过 / 悬停过的行本来就在视口里，
         而「数据刷新」一次都不该动列表。 */
      React.useEffect(() => {
        if (!cursor || typeof document === 'undefined') return
        const host = listRef.current
        if (!host || typeof host.querySelector !== 'function') return
        const active = document.activeElement
        if (active !== host && !(active && host.contains && host.contains(active))) return
        const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(cursor) : cursor
        const el = host.querySelector(`[data-knit-rel="${escaped}"]`)
        if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' })
      }, [cursor, query])

      // 预览高度：拖完就记住
      React.useEffect(() => { writePref(RATIO_KEY, String(ratio)) }, [ratio])

      React.useEffect(() => { writePref(USAGE_KEY, usageOn ? '1' : '0') }, [usageOn])

      const previewFor = React.useCallback((doc, anchor) => {
        const base = {
          rel: doc.rel, title: doc.title || doc.name, path: doc.path || '', text: '', truncated: false,
          anchor: anchor || null, anchorSeq: 0,
        }
        if (isMedia(doc)) {
          const src = doc.attachmentId ? attachmentUrl(sessionId, doc.attachmentId) : mediaUrl(sessionId, doc.rel)
          return { ...base, kind: doc.kind, src, status: 'ready' }
        }
        return { ...base, kind: doc.kind || ARTIFACT_DOC, status: 'loading' }
      }, [sessionId])

      const openPreview = React.useCallback((doc) => {
        setNotice('')
        setPreview(previewFor(doc, firstMatchOf(doc)))
      }, [previewFor])

      const togglePreview = React.useCallback((doc) => {
        setNotice('')
        setCursor(doc.rel)
        setPreview((current) => {
          if (current && current.rel === doc.rel && current.status !== 'error') return null
          return previewFor(doc, firstMatchOf(doc))
        })
      }, [previewFor])

      const openDiff = async (doc) => {
        if (!doc) return
        setNotice('')
        setCursor(doc.rel)
        setPreview({
          rel: doc.rel, title: doc.title || doc.name, path: '', text: '', status: 'ready',
          kind: doc.kind || ARTIFACT_CODE, diff: { loading: true },
          added: doc.change ? doc.change.added : null, removed: doc.change ? doc.change.removed : null,
        })
        try {
          const res = await fetch(`${DIFF_API}?sessionId=${encodeURIComponent(sessionId)}&rel=${encodeURIComponent(doc.rel)}`, {
            headers: { accept: 'application/json' }, cache: 'no-store',
          })
          const data = await res.json()
          setPreview((prev) => (prev && prev.rel === doc.rel
            ? { ...prev, diff: data && data.ok ? data : { error: true } }
            : prev))
        } catch {
          setPreview((prev) => (prev && prev.rel === doc.rel ? { ...prev, diff: { error: true } } : prev))
        }
      }

      const closePreview = React.useCallback(() => {
        setPreview(null)
        setFullscreen(false)
      }, [])

      const openPassage = React.useCallback((doc, match) => {
        setNotice('')
        setCursor(doc.rel)
        setPreview((current) => {
          if (current && current.rel === doc.rel && current.status === 'ready') {
            return { ...current, anchor: match || null, anchorSeq: (Number(current.anchorSeq) || 0) + 1 }
          }
          return previewFor(doc, match)
        })
      }, [previewFor])

      const [lightboxRel, setLightboxRel] = React.useState('')
      const [lightboxDock, setLightboxDock] = React.useState(false)
      const lightboxRef = React.useRef(null)
      const lightboxIndex = React.useMemo(
        () => (lightboxRel ? mediaDocs.findIndex((doc) => doc.rel === lightboxRel) : -1),
        [mediaDocs, lightboxRel],
      )
      const lightboxDoc = lightboxIndex >= 0 ? mediaDocs[lightboxIndex] : null
      const lightboxRailView = React.useMemo(
        () => lightboxRail(mediaDocs, lightboxIndex),
        [mediaDocs, lightboxIndex],
      )
      React.useEffect(() => {
        if (lightboxRel && lightboxIndex < 0) setLightboxRel('')
      }, [lightboxRel, lightboxIndex])
      const lightboxOpen = React.useCallback((doc, opts = {}) => {
        if (!doc || doc.kind !== 'image') return
        setLightboxRel(doc.rel)
        setLightboxDock(opts.dock === true)
        setCommentOn(opts.comment === true)
        setNotice('')
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
        hoverTimerRef.current = 0
        if (hoverHideRef.current) clearTimeout(hoverHideRef.current)
        hoverHideRef.current = 0
        setHoverShot(null)
      }, [])
      const lightboxClose = React.useCallback(() => setLightboxRel(''), [])
      const lightboxRailRef = React.useRef(null)
      React.useEffect(() => {
        if (!lightboxRel) return
        const rail = lightboxRailRef.current
        if (!rail || typeof rail.querySelector !== 'function') return
        const active = rail.querySelector('.knit-lightbox-thumb.active')
        if (active && typeof active.scrollIntoView === 'function') {
          try { active.scrollIntoView({ block: 'nearest' }) } catch { /* 老浏览器：算了，不影响换图 */ }
        }
      }, [lightboxRel])
      const lightboxAbs = lightboxDoc
        ? (lightboxDoc.path || joinPath(state.hostRoot || state.root, lightboxDoc.rel))
        : ''
      const lightboxOpenLocal = React.useCallback(async () => {
        setNotice((await openLocalPath(lightboxAbs)) || '')
      }, [lightboxAbs])
      React.useLayoutEffect(() => {
        if (!lightboxRel) return
        const node = lightboxRef.current
        if (node && typeof node.focus === 'function') node.focus()
      }, [lightboxRel])
      const lightboxStep = React.useCallback((delta) => {
        if (!mediaDocs.length) return
        setLightboxRel((current) => {
          const at = mediaDocs.findIndex((doc) => doc.rel === current)
          const from = at >= 0 ? at : 0
          const next = (from + (delta < 0 ? -1 : 1) + mediaDocs.length) % mediaDocs.length
          const doc = mediaDocs[next]
          return doc ? doc.rel : current
        })
      }, [mediaDocs])

      const onListKeyDown = React.useCallback((event) => {
        const navDocs = navDocsOf()
        if (navDocs.length === 0) return
        const index = navDocs.findIndex((doc) => doc.rel === cursor)
        const last = navDocs.length - 1

        const navColumns = !localMode && kind === KIND_MEDIA ? mediaLayout.columns : 1
        const target = nextIndexFor(index, event.key, navDocs.length, navColumns)
        if (target >= 0) {
          event.preventDefault()
          const doc = navDocs[target]
          if (doc) {
            setCursor(doc.rel)
            if (!localMode && kind !== KIND_MEDIA) openPreview(doc)
          }
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          const doc = navDocs.find((d) => d.rel === cursor) || navDocs[0]
          if (doc) {
            if (localMode) {
              if (typeof openInTab === 'function') setNotice(openInTab(doc) || '')
              else setNotice(t('error.noHostTab'))
            } else if (kind === KIND_MEDIA && doc.kind === 'image') lightboxOpen(doc)
            else togglePreview(doc)
          }
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          if (fullscreen) setFullscreen(false)
          else closePreview()
        }
      }, [cursor, fullscreen, kind, query, state.docs, mediaDocs, visibleDocs, contextView, mediaLayout.columns, openPreview, togglePreview, closePreview, lightboxOpen, localMode, openInTab])

      const onResizeStart = React.useCallback((event) => {
        if (typeof window === 'undefined' || !event || typeof event.preventDefault !== 'function') return
        event.preventDefault()
        const host = rootRef.current
        const total = host && typeof host.getBoundingClientRect === 'function'
          ? host.getBoundingClientRect().height
          : (typeof window.innerHeight === 'number' ? window.innerHeight : 600)
        const span = total > 0 ? total : 600
        const startY = event.clientY
        const startRatio = ratio

        const onMove = (moveEvent) => setRatio(clampRatio(startRatio + (startY - moveEvent.clientY) / span))
        const onUp = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }, [ratio])



      React.useEffect(() => {
        const apply = (target) => {
          setNotice('')
          setPreview({
            rel: target.rel,
            title: target.title,
            path: target.path || '',
            kind: target.kind || ARTIFACT_DOC,
            status: 'loading',
            text: '',
            truncated: false,
          })
        }
        if (pendingPreview) {
          const queued = pendingPreview
          pendingPreview = null
          apply(queued)
        }
        return subscribePreview(apply)
      }, [])

      const previewRel = preview && preview.rel
      const previewStatus = preview && preview.status
      const previewIsDoc = !preview || preview.kind === ARTIFACT_DOC

      const previewAbsPath = preview
        ? (preview.path || joinPath(state.hostRoot || state.root, preview.rel))
        : ''

      const openPreviewReveal = React.useCallback(async () => {
        setNotice((await openLocalPath(previewAbsPath, { reveal: true })) || '')
      }, [previewAbsPath])

      const openPreviewLocal = React.useCallback(async () => {
        setNotice((await openLocalPath(previewAbsPath)) || '')
      }, [previewAbsPath])

      React.useEffect(() => {
        if (!previewRel || previewStatus !== 'loading') return undefined
        let alive = true
        const run = async () => {
          try {
            const url = `${DOC_API}?sessionId=${encodeURIComponent(sessionId)}&rel=${encodeURIComponent(previewRel)}`
            const res = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
            const data = await res.json()
            if (!alive) return
            setPreview((cur) => {
              if (!cur || cur.rel !== previewRel) return cur
              if (!data || !data.ok) return { ...cur, status: 'error', error: hostMessage(data) }
              return {
                ...cur,
                status: 'ready',
                text: data.text || '',
                truncated: Boolean(data.truncated),
                kind: data.kind || cur.kind,
                language: data.language || cur.language,
                mapRel: data.mapRel || '',
                path: data.path || cur.path,
              }
            })
          } catch (error) {
            if (!alive) return
            setPreview((cur) => (cur && cur.rel === previewRel
              ? { ...cur, status: 'error', error: String((error && error.message) || error) }
              : cur))
          }
        }
        run()
        return () => { alive = false }
      }, [previewRel, previewStatus, sessionId])

      React.useEffect(() => {
        if (!previewRel || !previewIsDoc) {
          setLinks(null)
          return undefined
        }
        let alive = true
        setLinks({ status: 'loading' })
        const run = async () => {
          try {
            const url = `${LINKS_API}?sessionId=${encodeURIComponent(sessionId)}&rel=${encodeURIComponent(previewRel)}`
            const res = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
            const data = await res.json()
            if (!alive) return
            setLinks(data && data.ok
              ? { status: 'ready', ...data }
              : { status: 'error', error: hostMessage(data) })
          } catch (error) {
            if (!alive) return
            setLinks({ status: 'error', error: String((error && error.message) || error) })
          }
        }
        run()
        return () => { alive = false }
      }, [previewRel, previewIsDoc, sessionId])

      const toggleLinks = React.useCallback(() => {
        if (!previewRel) return
        const key = previewKey(sessionId, previewRel)
        if (expandedLinks.has(key)) expandedLinks.delete(key)
        else expandedLinks.add(key)
        setLinksExpandedTick((n) => n + 1)
      }, [previewRel, sessionId])
      const linksExpanded = Boolean(previewRel)
        && expandedLinks.has(previewKey(sessionId, previewRel))
      void linksExpandedTick

      const pathImages = React.useMemo(
        () => (previewRel ? pathImagesFor(sessionId, previewRel) : null),
        [sessionId, previewRel],
      )

      const onOpenTab = React.useCallback((doc) => {
        const target = doc && doc.rel ? doc : preview
        if (!target) return
        if (typeof openInTab !== 'function') {
          setNotice(t('error.noHostTab'))
          return
        }
        setNotice(openInTab(target) || '')
      }, [openInTab, preview])

      const pickSort = React.useCallback((value) => {
        writePref(SORT_KEY, value)
        setSort(value)
      }, [])

      const pickScope = React.useCallback((value) => {
        const next = value === SCOPE_LOCAL ? SCOPE_LOCAL : KIND_DOC
        if (next === kind) return
        writePref(KIND_KEY, next)
        writePref(SCOPE_KEY, value === SCOPE_LOCAL ? SCOPE_LOCAL : SCOPE_GLOBAL)
        setKind(next)
        setNotice('')
        setPreview(null)
        setFullscreen(false)
      }, [kind])

      const srcFor = React.useCallback(
        (doc) => (doc.attachmentId ? attachmentUrl(sessionId, doc.attachmentId) : mediaUrl(sessionId, doc.rel)),
        [sessionId],
      )

      const pickRetrieval = React.useCallback((value) => {
        writePref(RETRIEVAL_KEY, value)
        setRetrieval(value)
        setSemNotice('')
      }, [])

      const pickChanges = React.useCallback((value) => {
        writePref(CHANGES_KEY, value ? '1' : '0')
        setChangesOn(value)
      }, [])

      const pickKind = React.useCallback((value) => {
        writePref(KIND_KEY, value)
        setKind(value)
        setPreview(null)
        setFullscreen(false)
      }, [])



      /**
       * v0.17：这一篇当前的**事实状态**，文案已按语言算好（没有证据时是 null）。
       *
       * ⚠️ 只有「使用情况」开着、并且宿主真的回传了 `usage` 时才有文案 —— 关掉时
       *    一个状态节点都不渲染，DOM 与 v0.16 逐字一致。
       * ⚠️ `lifecycle` 里没有这篇 = 本会话没有一次成功 read ⇒ 未读。这是事实陈述，
       *    不是「你漏了它」的提醒，更不许写成「Agent 忽略了它」（PRD §8）。
       * ⚠️ 状态值本身是英文（数据层只有一个口径），中文只存在于词典（§15.4 / §24）。
       *
      /**
       * v0.17 → v0.18：生命周期现在是**一枚 glyph + 一段极短的文字**。
       * `○ 未读` / `● 已读 ×n` / `△ 读后已更新` / `↻ 修改后已重新读取`。
       *
       * ⚠️ tooltip 与 `aria-label` 挂在 **glyph** 上：`.knit-life` 只许有一个 `className`
       *    prop（client.test.mjs 有守卫盯着）—— 状态是文字，不是可交互控件。
       * ⚠️ 没有记录就是「未读」：这是**事实**，不是猜测。
       *
       * @param {string} rel - 相对路径
       * @returns {{status:string,char:string,text:string,title:string}|null}
       */
      const lifeInfo = (rel) => {
        if (!usageOn) return null
        const usageNow = state.usage
        if (!usageNow || !usageNow.stats) return null
        const row = usageNow.lifecycle && usageNow.lifecycle[rel]
        const status = row && row.status ? row.status : 'unread'
        const char = LIFE_GLYPH[status] || LIFE_GLYPH.unread
        const count = row && Number.isFinite(row.count) ? row.count : 0
        if (status === 'updated_after_read') {
          return { status, char, text: t('lifecycle.updatedAfterRead'),
            title: t('lifecycle.updatedAfterRead') }
        }
        if (status === 'reread_after_update') {
          return { status, char, text: t('lifecycle.rereadAfterUpdate'),
            title: t('lifecycle.rereadAfterUpdate') }
        }
        if (status === 'read') {
          return { status, char, text: t('lifecycle.readCountShort', { n: count }),
            title: t('lifecycle.readCount', { n: count }) }
        }
        return { status: 'unread', char: LIFE_GLYPH.unread,
          text: t('lifecycle.unread'), title: t('lifecycle.unread') }
      }

      const lifecycleLabel = (rel) => {
        const info = lifeInfo(rel)
        return info ? info.text : null
      }

      const lifeWord = (rel) => {
        const info = lifeInfo(rel)
        if (!info) return null
        return info.status === 'read' ? t('lifecycle.read') : info.text
      }

      const motionRef = React.useRef({
        committed: null,
        ghosts: new Map(),
        timers: new Map(),
        positions: new Map(),
        view: '',
        sig: '',
        tweenUntil: 0,
      })
      const [, setMotionSeq] = React.useState(0)


      const [lensOpen, setLensOpen] = React.useState(true)
      const [flashTier, setFlashTier] = React.useState('')
      const [panelH, setPanelH] = React.useState(0)

      const [retMenuOpen, setRetMenuOpen] = React.useState(false)
      const [semCfgOpen, setSemCfgOpen] = React.useState(false)

      React.useEffect(() => {
        if (semCfgOpen) focusFirst('.knit-semcfg-input')
      }, [semCfgOpen])

      React.useEffect(() => {
        if (!retMenuOpen) return undefined
        const onPointerDown = (event) => {
          const node = event && event.target
          if (node && typeof node.closest === 'function' && node.closest('.knit-pipe-method-wrap')) return
          setRetMenuOpen(false)
        }
        window.addEventListener('pointerdown', onPointerDown)
        return () => window.removeEventListener('pointerdown', onPointerDown)
      }, [retMenuOpen])

      const locateTier = (key) => {
        setFlashTier(key)
        const host = listRef.current
        if (host && typeof host.querySelector === 'function') {
          const el = host.querySelector(`[data-knit-tier="${key}"]`)
          if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: motionAllowed() ? 'smooth' : 'auto', block: 'center' })
          }
        }
      }

      const openDocByRel = (rel) => {
        if (!rel) return
        if (preview && preview.rel === rel) return
        requestPreview({ rel, title: rel })
      }

      React.useEffect(() => {
        if (!flashTier) return undefined
        const timer = setTimeout(() => setFlashTier(''), FLASH_MS)
        return () => clearTimeout(timer)
      }, [flashTier])

      React.useEffect(() => {
        if (typeof ResizeObserver !== 'function' || !rootRef.current) return undefined
        const observer = new ResizeObserver((entries) => {
          const box = entries && entries[0] && entries[0].contentRect
          const height = box ? box.height : 0
          if (height) setPanelH((current) => (Math.abs(current - height) < 1 ? current : height))
        })
        observer.observe(rootRef.current)
        return () => observer.disconnect()
      }, [])
      const motionOn = motionAllowed()
      const motionView = `${localMode ? 'local' : 'global'}|${localMode ? 'local' : kind}|${state.mode}|${query.trim()}`
      const motionRows = (() => {
        if (state.status === 'error' || state.docs.length === 0 || visibleDocs.length === 0) return []
        if (localMode) return visibleDocs.map((doc, index) => ({ rel: doc.rel, tierKey: MOTION_TIER_FLAT, index, doc }))
        if (kind === KIND_MEDIA) return []   // 媒体格子不参与：网格里收起高度没有意义
        if (kind === KIND_CHANGES) return []  // 变更档：列表每次刷新可能整批换，别让整屏飞
        if (contextView) {
          const rows = []
          for (const section of contextView.sections) {
            section.docs.forEach((doc, index) => rows.push(
              { rel: doc.rel, tierKey: section.key, index, doc }))
          }
          return rows
        }
        return visibleDocs.map((doc, index) => (
          { rel: doc.rel, tierKey: MOTION_TIER_FLAT, index, doc }))
      })()
      const motion = (() => {
        const live = new Set(motionRows.map((row) => row.rel))
        const plan = motionOn
          ? planRowMotion(motionRef.current.committed, motionView, motionRows)
          : { entered: [], left: [] }
        const ghosts = new Map()
        if (motionOn) {
          for (const [rel, ghost] of motionRef.current.ghosts) if (!live.has(rel)) ghosts.set(rel, ghost)
          for (const row of plan.left) {
            if (ghosts.has(row.rel)) continue
            ghosts.set(row.rel, { rel: row.rel, doc: row.doc, tierKey: row.tierKey, index: row.index })
          }
        }
        return { entered: new Map(plan.entered.map((row) => [row.rel, row.delay])), ghosts, live }
      })()
      React.useLayoutEffect(() => {
        const store = motionRef.current
        store.committed = motionOn && motionRows.length > 0 ? { view: motionView, rows: motionRows } : null
        store.ghosts = motion.ghosts
        for (const [rel, timer] of store.timers) {
          if (motion.ghosts.has(rel)) continue
          clearTimeout(timer)
          store.timers.delete(rel)
        }
        for (const rel of motion.ghosts.keys()) {
          if (store.timers.has(rel)) continue
          const timer = setTimeout(() => {
            store.timers.delete(rel)
            if (!store.ghosts.has(rel)) return
            const next = new Map(store.ghosts)
            next.delete(rel)
            store.ghosts = next
            setMotionSeq((n) => n + 1)
          }, MOTION_EXIT_MS + MOTION_STAGGER_MS)
          store.timers.set(rel, timer)
        }
        /* ── 活下来的行换了位置：FLIP（算法在模块级 `applyRowFlips`）────
           正在进 / 出的行不参与：它们有自己的补间（幽灵行连数据都没有，别去量）。

           ⚠️ 另外两种时候**一个都不量**（2026-10-04 交互审那两个 bug 的正主）：
           ① **换屏**（视图签名变了）：那是「整屏换了一批内容」，不是「列表里有人挪了位置」。
              `planRowMotion` 对换屏就是不播，FLIP 却会照两张布局的差把每一行都补一遍 ——
              换排序 / 第一次拿到数据 / 搜索词一变，整屏一起飞。
           ② **进 / 出补间还在飞**：那几百毫秒里行高在 0 与自然高之间，量到的全是中间态。
              拿中间态当基准，等补间落地后下一帧就把这段位移当成「有人挪了位置」再补一遍 ——
              一屏就这么飘起来（而且会一直飘：每次进 / 出都留下一个错基准）。
           两种时候都把位置表**清空**（不是照记）：清空等于「没有上一帧可比」，下一帧只会安静
           落位、不补间；等落地后再量一帧，基准就又是干净的了。 */
        const tweening = store.tweenUntil > Date.now()
        if (motion.entered.size > 0 || motion.ghosts.size > 0) {
          store.tweenUntil = Date.now() + MOTION_ENTER_MS + MOTION_STAGGER_MS
        }
        const skip = new Set([...motion.entered.keys(), ...motion.ghosts.keys()])
        const settled = motionOn
          && motionRows.length > 0
          && !tweening
          && motion.entered.size === 0
          && motion.ghosts.size === 0
          && store.view === motionView
        const rowSig = settled
          ? `${typeof window === 'undefined' ? '' : `${window.innerWidth}x${window.innerHeight}`}|${
            motionRows.map((row) => `${row.rel}\u0000${row.tierKey}\u0000${
              (row.doc && row.doc.matches && row.doc.matches.length) || 0}\u0000${
              (row.doc && (row.doc.mtimeMs || row.doc.mtime || row.doc.size)) || ''}`).join('\u0001')}`
          : ''
        store.positions = settled && rowSig !== store.sig
          ? applyRowFlips(listRef.current, store.positions, skip)
          : (settled ? store.positions : new Map())
        store.sig = rowSig
        store.view = motionView
      })
      React.useEffect(() => () => {
        for (const timer of motionRef.current.timers.values()) clearTimeout(timer)
        motionRef.current.timers.clear()
      }, [])
      const withGhosts = (tierKey, docs) =>
        mergeGhostRows(docs, [...motion.ghosts.values()], tierKey)

      const renderEntry = (doc, num, primary, mark, withLife) => {
        const common = {
          key: doc.path || doc.rel,
          doc,
          now: Date.now(),
          active: Boolean(preview && preview.rel === doc.rel),
          cursor: doc.rel === cursor,
          optionId: docOptionId(doc),
          onSelect: localMode
            ? () => { setCursor(doc.rel); onOpenTab(doc) }
            : (doc.change ? () => openDiff(doc) : togglePreview),
          onOpenTab: localMode ? onOpenTab : (doc.change ? () => openDiff(doc) : onOpenTab),
          passage: firstMatchOf(doc),
          onPassage: openPassage,
        }
        if (isMedia(doc) && !localMode) {
          return h(MediaCard, {
            ...common,
            onSelect: () => setCursor(doc.rel),
            onPreview: togglePreview,
            src: srcFor(doc),
            edge: mediaEdge,
            favorite: favoriteSet.has(doc.rel),
            conversation: Boolean(doc.conversation),
            onHoverStart: hoverStart,
            onHoverEnd: hoverEnd,
            onCardMenu: openCtxMenu,
            onZoom: lightboxOpen,
          })
        }
        const info = withLife ? lifeInfo(doc.rel) : null
        const controllable = Boolean(contextView && !isMedia(doc))
        return h(DocRow, { ...common, relevance, why: whyText(doc.reason), num, mark, primary,
          change: doc.change || null,
          prov: provText(doc.provenance),
          pinned: doc.provenance === 'manual',
          onAct: controllable ? act : null,
          whyOpen: Boolean(whyOpen) && whyOpen === doc.rel,
          relations: Array.isArray(doc.relations) && doc.relations.length > 0 ? doc.relations : null,
          relationsTotal: Number.isInteger(doc.relationsTotal) ? doc.relationsTotal : 0,
          onWhyToggle: controllable ? () => setWhyOpen((prev) => (prev === doc.rel ? '' : doc.rel)) : null,
          onOpenRelation: (rel, line) => {
            const target = visibleDocs.find((item) => item.rel === rel) || { rel }
            openPassage(target, Number.isInteger(line) ? { startLine: line, endLine: line } : null)
          },
          life: info ? info.text : null,
          glyph: info,
          onGlyph: (target) => {
            if (preview && preview.rel === target.rel) return
            openPreview(target)
          },
          entering: motion.entered.has(doc.rel) ? motion.entered.get(doc.rel) : null,
          leaving: Boolean(doc.knitLeaving) })
      }

      const emptyText = localMode
        ? t('list.emptyLocal')
        : kind === KIND_CHANGES
        ? t('list.emptyChanges')
        : kind === KIND_MEDIA
          ? t('list.emptyMedia')
          : kind === KIND_CODE
            ? t('list.emptyCode')
            : t('list.empty')
      const changesListBody = () => {
        if (changesStatus === null) return h('div', { className: 'knit-msg' }, t('list.changesLoading'))
        if (!changeView.read) {
          return h('div', { className: 'knit-msg' },
            t('changes.unavailable', { reason: t(changeReasonKey(changeView.reason)) }))
        }
        if (changeView.filesTotal === 0) return h('div', { className: 'knit-msg' }, t('list.emptyChanges'))
        if (changeDocsAll.length === 0) {
          return h('div', { className: 'knit-msg' }, t('list.changeOnlyOther', { n: changeView.filesTotal }))
        }
        if (changeDocs.length === 0) {
          return h('div', { className: 'knit-msg' }, t('list.noMatch', { query: query.trim() }))
        }
        return docsGrid(changeDocs)
      }
      const listBody = () => {
        if (localMode) {
          if (state.status === 'loading' && state.docs.length === 0) {
            return h('div', { className: 'knit-msg' }, t('list.loadingLocal'))
          }
          if (state.status === 'error') {
            return h('div', { className: 'knit-msg' }, t('list.failed', { error: state.error }), h('br'), t('list.failedHint'))
          }
          if (state.docs.length === 0) {
            return h('div', { className: 'knit-msg' }, t('list.emptyLocal'), h('br'), t('list.emptyLocalHint'))
          }
          if (visibleDocs.length === 0) return h('div', { className: 'knit-msg' }, t('list.noMatch', { query: query.trim() }))
          return docsGrid(withGhosts(MOTION_TIER_FLAT, visibleDocs))
        }
        return (kind === KIND_CHANGES
          ? changesListBody()
          : state.status === 'loading' && state.docs.length === 0
          ? h('div', { className: 'knit-msg' }, t('list.scanning'))
          : state.status === 'error'
            ? h('div', { className: 'knit-msg' }, t('list.failed', { error: state.error }), h('br'), t('list.failedHint'))
            : state.docs.length === 0
              ? h('div', { className: 'knit-msg' }, emptyText)
              : visibleDocs.length === 0
                ? h('div', { className: 'knit-msg' }, t('list.noMatch', { query: query.trim() }))
                : kind === KIND_MEDIA
                  ? mediaGrid(mediaVisibleDocs())
                  : contextView
                    ? contextBody(contextView)
                    : docsGrid(withGhosts(MOTION_TIER_FLAT, visibleDocs)))
      }



      const usageNow = usageOn && state.usage && state.usage.stats ? state.usage : null
      const epochText = usageNow && Number.isInteger(usageNow.epochId)
        ? t('lens.epoch', { n: usageNow.epochId })
        : ''
      const lensSummary = (() => {
        if (!usageNow) return t('usage.none')
        const s = usageNow.stats
        const parts = [t('lens.reads', { n: s.reads || 0 })]
        if (s.outside) parts.push(t('lens.outside', { n: s.outside }))
        const changes = s.churn && s.churn.snapshots ? s.churn.snapshots : 0
        if (changes) parts.push(t('lens.changes', { n: changes }))
        return parts.join(' · ')
      })()


      const coverage = coverageOf({
        primary: (state.context && state.context.primary) || [],
        supporting: (state.context && state.context.supporting) || [],
        related: (state.context && state.context.related) || [],
      }, usageNow ? usageNow.lifecycle : null)
      const coverageNode = contextView ? h('div', { className: 'knit-lens-sec', key: 'cov' },
        h('div', { className: 'knit-lens-cap' }, t('lens.currentContext')),
        h('div', { className: 'knit-cov' },
          ['primary', 'supporting', 'related']
            .filter((key) => !(key === 'primary' && coverage.primary.total === 0))
            .map((key) => h('button', {
              className: 'knit-cov-col',
              key,
              type: 'button',
              title: t('lens.locate', { tier: t(`tierName.${key}`) }),
              'aria-label': t('lens.coverageAria', {
                tier: t(`tierName.${key}`),
                read: coverage[key].read,
                total: coverage[key].total,
              }),
              onClick: () => locateTier(key),
            },
            h('span', { className: 'knit-cov-name' }, t(`tierName.${key}`)),
            h('span', { className: 'knit-cov-num' },
              `${coverage[key].read} / ${coverage[key].total}`),
            h('span', { className: 'knit-cov-dots' },
              coverage[key].rels.map((item) => h('span', {
                className: `knit-cov-dot${item.read ? ' on' : ''}`,
                key: item.rel,
                'aria-hidden': 'true',
              }))))))) : null

      const recent = usageNow && usageNow.recentRead ? usageNow.recentRead : null
      const recentNode = h('div', { className: 'knit-lens-sec', key: 'recent' },
        h('div', { className: 'knit-lens-name' }, t('lens.recentRead')),
        recent && recent.rel
          ? h('button', {
            className: 'knit-read-row',
            type: 'button',
            title: t('lens.openDoc', { rel: recent.rel }),
            'aria-label': t('lens.openDoc', { rel: recent.rel }),
            onClick: () => openDocByRel(recent.rel),
          },
          h('span', { className: 'knit-read-rel' }, recent.rel),
          h('span', { className: 'knit-read-time' }, relTime(recent.at, Date.now())),
          h('span', { className: 'knit-read-go', 'aria-hidden': 'true' }, '›'))
          : h('div', { className: 'knit-lens-empty' }, t('lens.recentNone')))

      const outsideList = usageNow && Array.isArray(usageNow.outsideDocs) ? usageNow.outsideDocs : []
      const outsideSorted = groupOutsideDocs(outsideList)
      const outsideNode = outsideSorted.length > 0
        ? h('div', { className: 'knit-usage-more', key: 'gap' },
          h('button', {
            className: 'knit-more-btn',
            type: 'button',
            'aria-expanded': gapOpen ? 'true' : 'false',
            onClick: () => setGapOpen((value) => !value),
          },
          h('span', { className: 'knit-more-label' }, t('lens.outsideDocs')),
          h('span', { className: 'knit-more-meta' }, String(outsideSorted.length)),
          h('span', { className: 'knit-read-go', 'aria-hidden': 'true' }, gapOpen ? '⌃' : '›')),
          gapOpen ? h('div', { className: 'knit-gap-list' },
            outsideSorted.slice(0, MAX_OUTSIDE_SHOWN).map((row, i) => h('button', {
              className: 'knit-out-row',
              key: row.rel,
              type: 'button',
              title: t('lens.openDoc', { rel: row.rel }),
              onClick: () => openDocByRel(row.rel),
            },
            h('span', { className: 'knit-out-num' }, String(i + 1).padStart(2, '0')),
            h('span', { className: 'knit-out-rel' }, row.rel),
            h('span', { className: 'knit-out-count' }, `×${row.count}`),
            h('span', { className: 'knit-life' }, lifeWord(row.rel)))),
            outsideSorted.length > MAX_OUTSIDE_SHOWN
              ? h('div', { className: 'knit-gap-row' },
                h('span', { className: 'knit-gap-rel' },
                  t('lens.more', { n: outsideSorted.length - MAX_OUTSIDE_SHOWN })))
              : null) : null)
        : null

      const tierShort = (key) => {
        if (key === 'primary') return t('tierName.primary')
        if (key === 'supporting') return t('tierName.supporting')
        if (key === 'related') return t('tierName.related')
        return ''
      }
      const delta = usageNow && usageNow.latestDelta ? usageNow.latestDelta : null
      const deltaLine = (text, key) => h('div', { className: 'knit-delta-row', key },
        h('span', { className: 'knit-delta-rel' }, text))
      const tierOf = (value) => (value && typeof value === 'object' ? value.tier : value)
      const deltaText = (kind, item) => {
        if (kind === 'enter') return `+ ${item.rel}`
        if (kind === 'leave') return `- ${item.rel}`
        return `↔ ${item.rel} · ${tierShort(tierOf(item.from))} → ${tierShort(tierOf(item.to))}`
      }
      const grouped = groupDelta(delta)
      const deltaDigest = []
      for (const item of grouped.enter) {
        deltaDigest.push({ key: `plus-${item.rel}`, text: deltaText('enter', item) })
      }
      for (const item of grouped.leave) {
        deltaDigest.push({ key: `minus-${item.rel}`, text: deltaText('leave', item) })
      }
      for (const item of grouped.move) {
        deltaDigest.push({ key: `move-${item.rel}`, text: deltaText('move', item) })
      }
      if (delta && delta.taskChanged) deltaDigest.push({ key: 'task', text: t('usage.deltaTask') })
      const deltaGroups = [
        { key: 'enter', label: t('usage.deltaEnter'),
          rows: grouped.enter.map((item) => ({ key: `plus-${item.rel}`, text: deltaText('enter', item) })) },
        { key: 'leave', label: t('usage.deltaLeave'),
          rows: grouped.leave.map((item) => ({ key: `minus-${item.rel}`, text: deltaText('leave', item) })) },
        { key: 'move', label: t('usage.deltaMove'),
          rows: grouped.move.map((item) => ({ key: `move-${item.rel}`, text: deltaText('move', item) })) },
      ].filter((group) => group.rows.length > 0)
      const compact = panelH > 0 && panelH < COMPACT_PANEL_PX
      const previewLines = compact ? [] : deltaDigest.slice(0, MAX_DELTA_SHOWN)
      const deltaNode = delta
        ? h('div', { className: 'knit-usage-more', key: 'delta' },
          h('button', {
            className: 'knit-more-btn',
            type: 'button',
            'aria-expanded': deltaOpen ? 'true' : 'false',
            onClick: () => setDeltaOpen((value) => !value),
          },
          h('span', { className: 'knit-more-label' }, t('lens.delta')),
          h('span', { className: 'knit-more-meta' }, t('lens.deltaLatest')),
          h('span', { className: 'knit-read-go', 'aria-hidden': 'true' }, deltaOpen ? '⌃' : '›')),
          deltaOpen ? null : previewLines.map((line) => deltaLine(line.text, line.key)),
          !deltaOpen && !compact && deltaDigest.length > MAX_DELTA_SHOWN
            ? deltaLine(t('usage.deltaMore', { n: deltaDigest.length - MAX_DELTA_SHOWN }), 'more')
            : null,
          deltaOpen ? deltaGroups
            .map((group) => [
              h('div', { className: 'knit-delta-head', key: `${group.key}-head` }, group.label),
              ...group.rows.slice(0, MAX_DELTA_GROUP)
                .map((line) => deltaLine(line.text, `${group.key}-${line.key}`)),
              group.rows.length > MAX_DELTA_GROUP
                ? deltaLine(t('usage.deltaMore', { n: group.rows.length - MAX_DELTA_GROUP }),
                  `${group.key}-more`)
                : null,
            ]) : null,
          deltaOpen && delta && delta.taskChanged
            ? deltaLine(t('usage.deltaTask'), 'task')
            : null)
        : null

      const lensNode = h('div', { className: 'knit-usage', title: t('usage.note') },
        h('button', {
          className: 'knit-lens-head',
          type: 'button',
          'aria-expanded': lensOpen ? 'true' : 'false',
          title: lensOpen ? t('lens.collapse') : t('lens.expand'),
          onClick: () => setLensOpen((value) => !value),
        },
        h('span', { className: 'knit-lens-title' }, t('lens.title')),
        epochText ? h('span', { className: 'knit-lens-epoch' }, epochText) : null,
        h('span', { className: 'knit-read-go', 'aria-hidden': 'true' }, lensOpen ? ' ˄' : ' ˅')),
        h('div', { className: 'knit-lens-sum' }, lensSummary),
        lensOpen ? h('div', { className: 'knit-lens-body' },
          coverageNode, recentNode, outsideNode, deltaNode) : null)

      const countKey = localMode
        ? 'count.local'
        : kind === KIND_CHANGES
        ? (filtering ? 'count.changes.filtered' : 'count.changes')
        : kind === KIND_MEDIA
          ? (filtering ? 'count.media.filtered' : 'count.media')
          : kind === KIND_CODE
            ? (filtering ? 'count.code.filtered' : 'count.code')
            : (filtering ? 'count.filtered' : 'count')
      const countTotal = localMode ? state.total : (kind === KIND_CHANGES ? changeView.filesTotal : state.total)
      const countVisible = localMode ? visibleDocs.length : (kind === KIND_CHANGES ? changeDocs.length : visibleDocs.length)
      const countText = filtering
        ? `${countVisible} / ${countTotal}`
        : String(countTotal ?? 0)
      const countTitle = filtering
        ? t(countKey, { hit: countVisible, total: countTotal })
        : t(countKey, { n: countTotal })

      const pack = state.context || null
      const packCount = pack
        ? ['primary', 'supporting', 'related'].reduce((sum, key) => sum + (Array.isArray(pack[key]) ? pack[key].length : 0), 0)
        : 0
      const relCount = pack
        ? ['primary', 'supporting', 'related'].reduce((sum, key) => sum + (Array.isArray(pack[key])
          ? pack[key].reduce((n, item) => n + (Array.isArray(item.relations) ? item.relations.length : 0), 0) : 0), 0)
        : 0
      const skipped = Number(state.control && state.control.skipped) || 0
      const collected = state.total + skipped
      const pipeCell = (text, strong) => h('span', { className: `knit-pipecell${strong ? ' strong' : ''}` }, text)
      const pipeDot = () => h('span', { className: 'knit-pipedot', 'aria-hidden': 'true' }, '·')
      const pipeSep = () => h('span', { className: 'knit-pipesep', 'aria-hidden': 'true' }, '|')
      const pinnedCount = pack && Array.isArray(pack.pinned) ? pack.pinned.length : 0

      const semInfo = state.semantic || null
      const semOn = retrieval === 'hybrid'
      const semLive = !!(semInfo && semInfo.mode === 'hybrid')
      const semCandidateCount = semInfo ? Math.max(0, Number(semInfo.candidates) || 0) : 0
      const semProvider = semInfo && semInfo.provider ? semInfo.provider : null
      const semForm0 = semForm || (semProvider
        ? { kind: semProvider.kind, base: semProvider.base, model: semProvider.model }
        : { kind: 'ollama', base: '', model: '' })
      const semReasonText = semInfo
        ? t(semanticReasonKey(semInfo.reason))
        : t('sem.unsupported')

      const showRetrieval = !localMode && sort === 'relevance' && kind !== KIND_CHANGES
      const semReason = semInfo && typeof semInfo.reason === 'string' ? semInfo.reason : null
      const semStateText = !semOn
        ? t('sem.state.lexical')
        : (semLive
          ? t('sem.state.hybridLive')
          : (semReason && semReason !== 'no-provider'
            ? t(semanticReasonKey(semReason))
            : t('sem.state.noProvider')))
      const semCanConfigure = semOn && !semLive
      const closeRetMenuOnEscape = (event) => {
        if (!event || event.key !== 'Escape') return
        event.stopPropagation()
        setRetMenuOpen(false)
        focusFirst('.knit-retmode-btn')
      }

      const saveSemantic = async () => {
        if (semBusy) return
        setSemBusy(true)
        setSemNotice('')
        try {
          const res = await fetch(SEMANTIC_API, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ kind: semForm0.kind, base: semForm0.base, model: semForm0.model }),
          })
          const data = await res.json().catch(() => null)
          if (data && data.ok) {
            setSemForm(null)
            setSemNotice(data.available ? t('sem.savedOk') : t('sem.savedFail'))
            await load()
          } else {
            setSemNotice(data ? hostMessage(data) : t('sem.savedFail'))
          }
        } catch (error) {
          setSemNotice(String((error && error.message) || error))
        } finally {
          setSemBusy(false)
        }
      }

      const semcfgNode = h('div', { className: 'knit-semcfg' },
        h('div', { className: 'knit-retseg', role: 'group', 'aria-label': t('sem.kindAria') },
          [['ollama', 'sem.kind.ollama'], ['openai-compatible', 'sem.kind.openai']].map(([value, labelKey]) =>
            h('button', {
              type: 'button',
              key: value,
              className: `knit-retseg-btn${semForm0.kind === value ? ' active' : ''}`,
              'aria-pressed': semForm0.kind === value,
              onClick: () => setSemForm({ ...semForm0, kind: value }),
            }, t(labelKey)))),
        h('input', {
          className: 'knit-semcfg-input',
          value: semForm0.base,
          placeholder: t('sem.basePlaceholder'),
          'aria-label': t('sem.baseAria'),
          onChange: (event) => setSemForm({ ...semForm0, base: event.target.value }),
        }),
        h('input', {
          className: 'knit-semcfg-input',
          value: semForm0.model,
          placeholder: t('sem.modelPlaceholder'),
          'aria-label': t('sem.modelAria'),
          onChange: (event) => setSemForm({ ...semForm0, model: event.target.value }),
        }),
        h('button', {
          type: 'button',
          className: 'knit-btn',
          disabled: semBusy,
          title: t('sem.saveTitle'),
          onClick: saveSemantic,
        }, semBusy ? t('sem.saving') : t('sem.save')),
        h('span', { className: 'knit-semcfg-note' },
          !semForm0.base
            ? t('sem.disclose.empty')
            : (isLoopbackBase(semForm0.base)
              ? t('sem.disclose.local')
              : t('sem.disclose.remote', { base: semForm0.base }))))
      const pipeMethodNode = h('div', { className: 'knit-pipe-method-wrap' },
        h('button', {
          type: 'button',
          className: 'knit-pipe-method',
          'aria-haspopup': 'true',
          'aria-expanded': retMenuOpen,
          title: t(retrieval === 'hybrid' ? 'sem.mode.hybridTitle' : 'sem.mode.lexicalTitle'),
          onClick: () => setRetMenuOpen((value) => !value),
          onKeyDown: closeRetMenuOnEscape,
        },
        h('span', { className: 'knit-pipe-method-label' }, t(semLive ? 'pipe.rankHybrid' : 'pipe.rank')),
        h('span', { className: 'knit-pipe-method-go', 'aria-hidden': 'true' }, '›')),
        retMenuOpen ? h('div', {
          className: 'knit-retmenu',
          role: 'menu',
          'aria-label': t('sem.mode.aria'),
          onKeyDown: closeRetMenuOnEscape,
        },
        [['lexical', 'sem.mode.lexicalOption', 'sem.mode.lexicalDesc'],
          ['hybrid', 'sem.mode.hybridOption', 'sem.mode.hybridDesc']].map(([value, labelKey, descKey]) =>
          h('button', {
            type: 'button',
            key: value,
            role: 'menuitemradio',
            'aria-checked': retrieval === value,
            className: `knit-retmenu-item${retrieval === value ? ' active' : ''}`,
            onClick: () => { pickRetrieval(value); setRetMenuOpen(false) },
          },
          h('strong', null, t(labelKey)),
          h('span', null, t(descKey)))),
        h('div', { className: 'knit-retmenu-note' }, semStateText),
        semCanConfigure ? h('button', {
          type: 'button',
          className: 'knit-retmenu-cfg',
          onClick: () => { setRetMenuOpen(false); setSemCfgOpen((value) => !value) },
        }, t(semCfgOpen ? 'sem.cfg.hide' : 'sem.cfg.show')) : null) : null)
      const changeStatus = changeStatusOf(changesData)
      const changeInfo = changeStatus.read ? { ...changeStatus, relatedTotal: Number(changesData.linksTotal) || 0 } : null
      const changeFiles = changeInfo && Number.isFinite(changeInfo.filesTotal) ? changeInfo.filesTotal : 0
      const changesLabel = !changesOn
        ? t('pipe.changesOff')
        : (!changeStatus.read
          ? t('pipe.changesUnavailable')
          : t('pipe.changesOn', { n: changeFiles }))
      const changesTitle = !changesOn
        ? t('changes.titleOff')
        : (!changeStatus.read
          ? t('changes.titleUnavailable', { reason: t(changeReasonKey(changeStatus.reason)) })
          : t('changes.titleOn', {
            files: changeFiles,
            related: changeInfo ? (Number(changeInfo.relatedTotal) || 0) : 0,
          }))
      const changesNode = h('button', {
        type: 'button',
        className: 'knit-pipe-changes',
        'aria-pressed': changesOn ? 'true' : 'false',
        title: changesTitle,
        onClick: (event) => {
          if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
          pickChanges(!changesOn)
        },
      }, h('span', { className: 'knit-pipe-changes-label' }, changesLabel))
      const pipeNode = h('div', { className: 'knit-pipe' },
        pipeCell(t('pipe.collect', { n: collected })),
        pipeDot(),
        pipeCell(t('pipe.exclude', { n: skipped })),
        pipeDot(),
        pipeCell(t('pipe.candidates', { n: state.total })),
        pipeSep(),
        pipeMethodNode,
        ...(semLive ? [pipeDot(), pipeCell(t('pipe.semantic', { n: semCandidateCount }))] : []),
        pipeDot(),
        pipeCell(t('pipe.relations', { n: relCount })),
        pipeDot(),
        pipeCell(t('pipe.pin', { n: pinnedCount })),
        pipeDot(),
        changesNode,
        pipeSep(),
        pipeCell(t('pipe.pack', { n: packCount }), true))
      const excludedList = (state.control && Array.isArray(state.control.excluded))
        ? state.control.excluded.filter((item) => item.exists)
        : []

      const [findOn, setFindOn] = React.useState(false)
      const [findQuery, setFindQuery] = React.useState('')
      const [findIndex, setFindIndex] = React.useState(0)
      const [findSeq, setFindSeq] = React.useState(0)
      const [findCount, setFindCount] = React.useState(0)
      const findMarksRef = React.useRef([])
      const findInputRef = React.useRef(null)
      const previewBodyRef = React.useRef(null)

      React.useEffect(() => {
        if (preview) return
        setFindOn(false)
        setFindQuery('')
      }, [preview])

      React.useLayoutEffect(() => {
        const box = previewBodyRef.current
        clearFindMarks(box)
        findMarksRef.current = []
        if (!box || !findOn || !findQuery) {
          setFindCount(0)
          return
        }
        const marks = paintFindMarks(box, findQuery)
        findMarksRef.current = marks
        setFindCount(marks.length)
      }, [findOn, findQuery, preview && preview.rel, preview && preview.text])

      React.useLayoutEffect(() => {
        const marks = findMarksRef.current
        if (!findOn || !marks.length) return
        const index = Math.min(Math.max(0, findIndex), marks.length - 1)
        markFindCurrent(marks, index)
        scrollMarkIntoView(marks[index])
      }, [findSeq])

      React.useLayoutEffect(() => {
        if (!findOn) return
        const input = findInputRef.current
        if (input && typeof input.focus === 'function') input.focus()
      }, [findOn])

      const openFind = React.useCallback(() => {
        setFindOn(true)
        const input = findInputRef.current
        if (input && typeof input.focus === 'function') input.focus()
      }, [])

      const closeFind = React.useCallback(() => {
        setFindOn(false)
        setFindQuery('')
      }, [])

      const findStep = React.useCallback((delta) => {
        const total = findMarksRef.current.length
        if (!total) return
        setFindIndex((current) => stepFindIndex(current, total, delta))
        setFindSeq((n) => n + 1)
      }, [])

      const onFindQuery = React.useCallback((value) => {
        setFindQuery(value)
        setFindIndex(0)
        setFindSeq((n) => n + 1)
      }, [])

      const onRootKeyDownCapture = React.useCallback((event) => {
        if (!event) return
        if (lightboxRel) {
          if (commentEditorTarget(event)) return
          if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation()
            setCtxMenu(null)
            lightboxClose(); return
          }
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft'
            || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault(); event.stopPropagation()
            const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
            lightboxStep(back ? -1 : 1)
            return
          }
        }
        const mod = !!(event.metaKey || event.ctrlKey)
        if (mod && !event.altKey && String(event.key || '').toLowerCase() === 'f') {
          if (!preview || preview.kind === 'image' || preview.kind === 'video') return
          event.preventDefault()
          event.stopPropagation()
          openFind()
          return
        }
        if (event.key === 'Escape' && findOn) {
          event.preventDefault()
          event.stopPropagation()
          setFindOn(false)
          setFindQuery('')
        }
      }, [preview, findOn, openFind, lightboxRel, lightboxClose, lightboxStep])

      const [hoverShot, setHoverShot] = React.useState(null)
      const hoverTimerRef = React.useRef(0)
      const hoverHideRef = React.useRef(0)
      const hoverStart = React.useCallback((doc, src, event) => {
        if (!doc || doc.kind !== 'image' || !src) return
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
        let rect = null
        try {
          const el = event && event.currentTarget
          if (el && typeof el.getBoundingClientRect === 'function') rect = el.getBoundingClientRect()
        } catch { rect = null }
        const view = {
          width: typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024,
          height: typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 768,
        }
        const box = hoverShotBox(rect, view)
        hoverTimerRef.current = setTimeout(() => {
          hoverTimerRef.current = 0
          setHoverShot({ rel: doc.rel, src, box, doc })
        }, HOVER_SHOT_DELAY_MS)
      }, [])
      const hoverEnd = React.useCallback(() => {
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
        hoverTimerRef.current = 0
        if (hoverHideRef.current) clearTimeout(hoverHideRef.current)
        hoverHideRef.current = setTimeout(() => {
          hoverHideRef.current = 0
          setHoverShot((prev) => (prev ? null : prev))
        }, HOVER_SHOT_HIDE_MS)
      }, [])
      const hoverKeep = React.useCallback(() => {
        if (hoverHideRef.current) clearTimeout(hoverHideRef.current)
        hoverHideRef.current = 0
      }, [])
      const hoverClose = React.useCallback(() => {
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
        if (hoverHideRef.current) clearTimeout(hoverHideRef.current)
        hoverTimerRef.current = 0
        hoverHideRef.current = 0
        setHoverShot((prev) => (prev ? null : prev))
      }, [])
      React.useEffect(() => () => {
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
        if (hoverHideRef.current) clearTimeout(hoverHideRef.current)
      }, [])

      const [commentOn, setCommentOn] = React.useState(false)
      const [commentsByAnchor, setCommentsByAnchor] = React.useState({})
      const [commentDraft, setCommentDraft] = React.useState(null)
      const [commentBox, setCommentBox] = React.useState(null)
      const [commentSurface, setCommentSurface] = React.useState(null)
      const [commentStatus, setCommentStatus] = React.useState('')
      const commentStageRef = React.useRef(null)
      const commentImgRef = React.useRef(null)

      const [mediaShown, setMediaShown] = React.useState(0)
      const mediaSentinelRef = React.useRef(null)

      const mediaVisibleDocs = () => {
        const all = mediaDocs
        const first = mediaFirstBatch(mediaLayout.columns)
        const cap = mediaShown > 0 ? Math.min(all.length, mediaShown) : Math.min(all.length, first)
        return cap >= all.length ? all : all.slice(0, cap)
      }

      const [ctxMenu, setCtxMenu] = React.useState(null)
      const closeCtxMenu = React.useCallback(() => setCtxMenu(null), [])

      const openCtxMenu = React.useCallback((doc, event, where = 'card') => {
        if (!doc || !event) return
        if (event.preventDefault) event.preventDefault()
        if (event.stopPropagation) event.stopPropagation()
        setCtxMenu({ x: Number(event.clientX) || 0, y: Number(event.clientY) || 0, doc, where })
      }, [])

      React.useEffect(() => {
        if (!lightboxRel) setCtxMenu(null)
      }, [lightboxRel])

      const saveCtxDoc = React.useCallback(async () => {
        const doc = ctxMenu && ctxMenu.doc
        setCtxMenu(null)
        if (!doc) return
        const name = downloadNameOf(doc)
        try {
          const res = await fetch(srcFor(doc), { credentials: 'same-origin' })
          if (!res || res.ok === false) throw new Error('fetch')
          const blob = await res.blob()
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = name
          document.body.appendChild(a)
          a.click()
          a.remove()
          setTimeout(() => { try { URL.revokeObjectURL(url) } catch { /* 忽略 */ } }, 10000)
        } catch {
          setNotice(t('lightbox.saveFailed'))
        }
      }, [ctxMenu, srcFor, setNotice, t])

      const copyCtxPath = React.useCallback(async () => {
        const doc = ctxMenu && ctxMenu.doc
        setCtxMenu(null)
        if (!doc) return
        const text = shortRelOf(doc.rel, 2) || downloadNameOf(doc)
        const ok = await copyText(text)
        setNotice(ok ? t('media.pathCopied', { path: text }) : t('media.copyFailed'))
      }, [ctxMenu, setNotice, t])

      const onLightboxDragStart = React.useCallback((event) => {
        if (!lightboxDoc || !event) return
        const dt = event.dataTransfer
        if (!dt) return
        const name = downloadNameOf(lightboxDoc)
        const src = srcFor(lightboxDoc)
        try {
          dt.effectAllowed = 'copy'
          dt.setData('DownloadURL', downloadUrlFor(src, name, typeof window !== 'undefined' ? window.location && window.location.origin : ''))
          const abs = /^https?:/i.test(src) ? src : `${(typeof window !== 'undefined' && window.location && window.location.origin) || ''}${src}`
          dt.setData('text/uri-list', abs)
        } catch { /* 某些宿主禁止写自定义类型：不影响右键保存 */ }
      }, [lightboxDoc, srcFor])
      const commentAnchor = lightboxDoc ? anchorIdFor(lightboxDoc) : ''
      const commentList = commentsFor(commentsByAnchor, commentAnchor)

      const measureCommentBox = React.useCallback(() => {
        const img = commentImgRef.current
        const surface = lightboxRef.current
        if (!img || !surface || typeof surface.getBoundingClientRect !== 'function') return
        const rect = contentViewportOf(img)
        if (!rect) return
        const srect = surface.getBoundingClientRect()
        setCommentBox({
          left: rect.left - srect.left,
          top: rect.top - srect.top,
          width: rect.width,
          height: rect.height,
        })
        setCommentSurface({ width: srect.width, height: srect.height })
      }, [])

      React.useEffect(() => {
        setCommentDraft(null)
        setCommentStatus('')
        if (!lightboxRel) {
          setCommentOn(false)
          setLightboxDock(false)
          setCommentBox(null)
          setCommentSurface(null)
        }
      }, [lightboxRel])

      React.useEffect(() => {
        if (!lightboxRel) return undefined
        measureCommentBox()
        let observer = null
        try {
          if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(measureCommentBox)
            if (lightboxRef.current) observer.observe(lightboxRef.current)
            if (commentImgRef.current) observer.observe(commentImgRef.current)
          }
        } catch { observer = null }
        const win = typeof window === 'undefined' ? null : window
        if (win && typeof win.addEventListener === 'function') {
          win.addEventListener('resize', measureCommentBox)
          win.addEventListener('scroll', measureCommentBox, true)
        }
        return () => {
          if (observer && typeof observer.disconnect === 'function') observer.disconnect()
          if (win && typeof win.removeEventListener === 'function') {
            win.removeEventListener('resize', measureCommentBox)
            win.removeEventListener('scroll', measureCommentBox, true)
          }
        }
      }, [lightboxRel, lightboxDock, measureCommentBox])

      const toggleCommentMode = React.useCallback((event) => {
        if (event && event.stopPropagation) event.stopPropagation()
        setCommentDraft(null)
        setCommentStatus('')
        setCommentOn((current) => !current)
      }, [])

      const onCommentStageClick = React.useCallback((event) => {
        if (!commentOn || !lightboxDoc) return
        if (event && event.stopPropagation) event.stopPropagation()
        if (commentList.length >= COMMENT_MAX) {
          setCommentStatus('lightbox.comment.full')
          return
        }
        const stage = commentStageRef.current || (event && event.currentTarget)
        const img = commentImgRef.current
          || (stage && typeof stage.querySelector === 'function' ? stage.querySelector('.knit-lightbox-img') : null)
        const pct = commentClickPct(event, img)
        if (!pct) return
        setCommentStatus('')
        setCommentDraft({
          anchor: commentAnchor,
          n: nextNumber(commentList),
          xPct: pct.xPct,
          yPct: pct.yPct,
          text: '',
          isNew: true,
        })
      }, [commentOn, lightboxDoc, commentAnchor, commentList])

      const openCommentEditor = React.useCallback((event, comment) => {
        if (event && event.stopPropagation) event.stopPropagation()
        if (!comment) return
        setCommentStatus('')
        setCommentDraft({
          anchor: commentAnchor,
          n: comment.n,
          xPct: comment.xPct,
          yPct: comment.yPct,
          text: comment.text,
          isNew: false,
        })
      }, [commentAnchor])

      const saveComment = React.useCallback(() => {
        const draft = commentDraft
        if (!draft) return
        const text = String(draft.text || '')
        if (!text.trim()) { setCommentDraft(null); setCommentStatus(''); return }
        if (text.length > COMMENT_MAX_CHARS) { setCommentStatus('lightbox.comment.tooLong'); return }
        const current = commentsFor(commentsByAnchor, draft.anchor)
        const next = draft.isNew
          ? normalizeComments(current.concat([{ n: draft.n, xPct: draft.xPct, yPct: draft.yPct, text }]))
          : normalizeComments(current.map((item) => (item.n === draft.n ? { ...item, text } : item)))
        setCommentsByAnchor(withComments(commentsByAnchor, draft.anchor, next))
        setCommentDraft(null)
        setCommentStatus('')
      }, [commentDraft, commentsByAnchor])

      const deleteComment = React.useCallback((n) => {
        const anchor = commentDraft ? commentDraft.anchor : commentAnchor
        const current = commentsFor(commentsByAnchor, anchor)
        setCommentsByAnchor(withComments(commentsByAnchor, anchor, current.filter((item) => item.n !== n)))
        setCommentDraft((draft) => (draft && draft.n === n ? null : draft))
      }, [commentDraft, commentAnchor, commentsByAnchor])

      const sendComments = React.useCallback(async () => {
        if (!lightboxDoc) return
        const list = commentsFor(commentsByAnchor, anchorIdFor(lightboxDoc))
        if (!list.length) return
        const label = lightboxDoc.conversation
          ? (lightboxDoc.name || 'image')
          : lightboxDoc.rel
        const composer = composerState(typeof document === 'undefined' ? null : document)
        const text = commentLines(list, {
          rel: label,
          sha: shaOfDoc(lightboxDoc),
          index: composer.count + 1,
        }).join('\n')
        const result = await deliverCommentText(text, {
          attachment: {
            src: srcFor(lightboxDoc),
            name: lightboxDoc.name || String(lightboxDoc.rel).split('/').pop() || 'knit-image.png',
          },
        })
        setCommentStatus(!result.ok
          ? 'lightbox.comment.sendFailed'
          : result.via === 'clipboard'
            ? 'lightbox.comment.copied'
            : result.via === 'download'
              ? 'lightbox.comment.downloaded'
              : result.image
                ? 'lightbox.comment.sent'
                : 'lightbox.comment.sentNoImage')
      }, [lightboxDoc, commentsByAnchor])

      const cancelCommentDraft = React.useCallback(() => {
        setCommentDraft(null)
        setCommentStatus('')
      }, [])

      const commentStatusText = commentStatus
        ? t(commentStatus, { max: commentStatus === 'lightbox.comment.full' ? COMMENT_MAX : COMMENT_MAX_CHARS })
        : ''

      const commentView = {
        width: commentSurface && Number.isFinite(commentSurface.width) ? commentSurface.width : (
          typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024),
        height: commentSurface && Number.isFinite(commentSurface.height) ? commentSurface.height : (
          typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 768),
      }
      const commentAnchorPoint = commentDraft && commentBox
        ? {
            x: commentBox.left + (commentBox.width * commentDraft.xPct) / 100,
            y: commentBox.top + (commentBox.height * commentDraft.yPct) / 100,
          }
        : null
      const commentEditorBox = commentDraft
        ? commentPopoverBox(commentAnchorPoint, { width: COMMENT_POP_W, height: COMMENT_POP_H }, commentView)
        : null

      React.useEffect(() => {
        if (visible === false || localMode || kind !== KIND_CHANGES) return undefined
        let alive = true
        let timer = null
        const run = async () => {
          if (!sessionId) return
          try {
            const res = await fetch(`${STATUS_API}?sessionId=${encodeURIComponent(sessionId)}`, {
              headers: { accept: 'application/json' }, cache: 'no-store',
            })
            const data = await res.json()
            if (!alive) return
            const next = data && data.ok ? data : { failed: true, reason: 'request' }
            const sig = JSON.stringify(next)
            setState((prev) => {
              if (prev.changesStatus && prev.changesStatus.sig === sig) return prev
              return { ...prev, changesStatus: { ...next, sig } }
            })
          } catch {
            if (!alive) return
            const next = { failed: true, reason: 'request' }
            const sig = JSON.stringify(next)
            setState((prev) => (prev.changesStatus && prev.changesStatus.sig === sig
              ? prev : { ...prev, changesStatus: { ...next, sig } }))
          }
        }
        const loop = async () => { await run(); if (alive) timer = setTimeout(loop, POLL_MS) }
        loop()
        return () => { alive = false; if (timer) clearTimeout(timer) }
      }, [visible, kind, sessionId, localMode])

      const lightboxContent = lightboxDoc
        ? h('div', {
            className: `knit-lightbox${lightboxDock ? ' docked' : ''}`,
            role: 'dialog',
            'aria-modal': lightboxDock ? 'false' : 'true',
            'aria-label': t('lightbox.aria', { name: lightboxDoc.name || lightboxDoc.rel }),
            tabIndex: 0,
            ref: lightboxRef,
            onClick: () => { if (ctxMenu) { setCtxMenu(null); return } lightboxClose() },
          },
            lightboxDock
              ? h('div', { className: 'knit-lightbox-dockhead' },
                  h('span', { className: 'knit-lightbox-dockname', title: lightboxDoc.rel },
                    lightboxDoc.name || lightboxDoc.rel),
                  h('span', { className: 'knit-lightbox-dockctx', title: lightboxDoc.rel },
                    lightboxDoc.conversation
                      ? t('attach.title')
                      : (String(lightboxDoc.rel).includes('/')
                        ? String(lightboxDoc.rel).slice(0, String(lightboxDoc.rel).lastIndexOf('/') + 1)
                        : '')),
                  mediaDocs.length > 1
                    ? h('span', { className: 'knit-lightbox-dockcount' }, `${lightboxIndex + 1}/${mediaDocs.length}`)
                    : null)
              : h('div', {
              className: 'knit-lightbox-rail',
              ref: lightboxRailRef,
              onClick: (event) => { if (event && event.stopPropagation) event.stopPropagation() },
            }, lightboxRailView.items.map((doc, i) => h('button', {
              key: doc.rel,
              type: 'button',
              className: `knit-lightbox-thumb${doc.rel === lightboxDoc.rel ? ' active' : ''}`,
              title: doc.name || doc.rel,
              'data-thumb-index': lightboxRailView.start + i,
              onClick: () => setLightboxRel(doc.rel),
            }, h('img', { src: srcFor(doc), alt: '', draggable: false })))),
            h('div', { className: 'knit-lightbox-tools' },
              lightboxDock || lightboxDoc.conversation
                ? null
                : h('button', {
                    className: 'knit-btn',
                    type: 'button',
                    onClick: () => toggleFavorite(lightboxDoc.rel),
                    title: favoriteSet.has(lightboxDoc.rel) ? t('fav.removeTitle') : t('fav.addTitle'),
                  }, favoriteSet.has(lightboxDoc.rel) ? t('fav.on') : t('fav.off')),
              lightboxDock || lightboxDoc.conversation
                ? null
                : h('button', {
                    className: 'knit-btn',
                    type: 'button',
                    onClick: lightboxOpenLocal,
                    title: t('preview.openLocal', { path: lightboxDoc.rel }),
                  }, t('preview.openLocalBtn')),
              h('button', {
                className: `knit-btn${commentOn ? ' active' : ''}`,
                type: 'button',
                title: t('lightbox.comment.title'),
                'aria-pressed': commentOn ? 'true' : 'false',
                'data-knit-comment-toggle': '1',
                onClick: toggleCommentMode,
              }, commentOn ? t('lightbox.comment.exit') : t('lightbox.comment.enter')),
              lightboxDock
                ? h('button', {
                    className: 'knit-btn knit-lightbox-nav',
                    type: 'button',
                    title: t('lightbox.canvas.prev'),
                    'aria-label': t('lightbox.canvas.prev'),
                    'data-knit-canvas-prev': '1',
                    onClick: (event) => {
                      if (event && event.stopPropagation) event.stopPropagation()
                      lightboxStep(-1)
                    },
                  }, '‹')
                : null,
              lightboxDock
                ? h('button', {
                    className: 'knit-btn knit-lightbox-nav',
                    type: 'button',
                    title: t('lightbox.canvas.next'),
                    'aria-label': t('lightbox.canvas.next'),
                    'data-knit-canvas-next': '1',
                    onClick: (event) => {
                      if (event && event.stopPropagation) event.stopPropagation()
                      lightboxStep(1)
                    },
                  }, '›')
                : null,
              lightboxDock
                ? h('button', {
                    className: 'knit-btn',
                    type: 'button',
                    title: t('lightbox.canvas.fullscreenTitle'),
                    'data-knit-canvas-fullscreen': '1',
                    onClick: (event) => {
                      if (event && event.stopPropagation) event.stopPropagation()
                      setLightboxDock(false)
                    },
                  }, t('lightbox.canvas.fullscreen'))
                : h('button', {
                    className: 'knit-btn',
                    type: 'button',
                    title: t('lightbox.canvas.dockTitle'),
                    'data-knit-canvas-dock': '1',
                    onClick: (event) => {
                      if (event && event.stopPropagation) event.stopPropagation()
                      setLightboxDock(true)
                    },
                  }, t('lightbox.canvas.dock')),
              lightboxDock
                ? h('button', {
                    className: 'knit-btn',
                    type: 'button',
                    title: t('lightbox.canvas.backTitle'),
                    'data-knit-canvas-back': '1',
                    onClick: (event) => {
                      if (event && event.stopPropagation) event.stopPropagation()
                      lightboxClose()
                    },
                  }, t('lightbox.canvas.back'))
                : null),
            lightboxDock
              ? null
              : h('button', {
                  className: 'knit-lightbox-nav prev',
                  type: 'button',
                  title: t('lightbox.canvas.prev'),
                  'aria-label': t('lightbox.canvas.prev'),
                  'data-knit-lightbox-prev': '1',
                  onClick: (event) => {
                    if (event && event.stopPropagation) event.stopPropagation()
                    lightboxStep(-1)
                  },
                }, '‹'),
            lightboxDock
              ? null
              : h('button', {
                  className: 'knit-lightbox-nav next',
                  type: 'button',
                  title: t('lightbox.canvas.next'),
                  'aria-label': t('lightbox.canvas.next'),
                  'data-knit-lightbox-next': '1',
                  onClick: (event) => {
                    if (event && event.stopPropagation) event.stopPropagation()
                    lightboxStep(1)
                  },
                }, '›'),
            lightboxDock
              ? null
              : h('button', {
                  className: 'knit-lightbox-close',
                  type: 'button',
                  title: t('lightbox.close'),
                  'aria-label': t('lightbox.close'),
                  onClick: () => lightboxClose(),
                }, '✕'),
            notice && !lightboxDock
              ? h('div', { className: 'knit-lightbox-notice', role: 'status' }, notice)
              : null,
            h('div', {
              className: 'knit-lightbox-stage',
              ref: commentStageRef,
              onClick: commentOn ? onCommentStageClick : undefined,
              style: commentOn ? { cursor: 'crosshair' } : undefined,
              onContextMenu: (event) => openCtxMenu(lightboxDoc, event, 'lightbox'),
            },
              h('img', {
                className: 'knit-lightbox-img',
                ref: commentImgRef,
                src: srcFor(lightboxDoc),
                alt: lightboxDoc.name || '',
                draggable: true,
                onDragStart: onLightboxDragStart,
                style: commentOn ? { cursor: 'crosshair' } : undefined,
                onLoad: measureCommentBox,
                onClick: (event) => {
                  if (!commentOn && event && event.stopPropagation) event.stopPropagation()
                },
              }),
              commentOn
                ? h('div', {
                    className: 'knit-lightbox-pins',
                    onClick: (event) => { if (event && event.stopPropagation) event.stopPropagation() },
                  },
                    commentList.map((item) => h('button', {
                      key: item.n,
                      type: 'button',
                      className: 'knit-lightbox-pin',
                      style: commentBox
                        ? {
                            left: `${commentBox.left + (commentBox.width * item.xPct) / 100}px`,
                            top: `${commentBox.top + (commentBox.height * item.yPct) / 100}px`,
                          }
                        : null,
                      title: item.text,
                      'aria-label': t('lightbox.comment.pinAria', { n: item.n }),
                      'data-knit-comment-pin': String(item.n),
                      onClick: (event) => openCommentEditor(event, item),
                    }, String(item.n))),
                    commentDraft && commentDraft.isNew
                      ? h('span', {
                          className: 'knit-lightbox-pin draft',
                          style: commentBox
                            ? {
                                left: `${commentBox.left + (commentBox.width * commentDraft.xPct) / 100}px`,
                                top: `${commentBox.top + (commentBox.height * commentDraft.yPct) / 100}px`,
                              }
                            : { left: `${commentDraft.xPct}%`, top: `${commentDraft.yPct}%` },
                          'aria-hidden': 'true',
                        }, String(commentDraft.n))
                      : null,
                    commentDraft
                      ? h('div', {
                          className: 'knit-lightbox-editor',
                          'data-knit-comment-editor': '',
                          style: { left: `${commentEditorBox.left}px`, top: `${commentEditorBox.top}px` },
                          'data-placement': commentEditorBox.placement,
                          onClick: (event) => { if (event && event.stopPropagation) event.stopPropagation() },
                        },
                          h('div', { className: 'knit-lightbox-editor-head' },
                            h('span', { className: 'knit-lightbox-editor-title' }, commentDraft.isNew
                              ? t('lightbox.comment.new')
                              : t('lightbox.comment.edit', { n: commentDraft.n })),
                            h('span', { className: 'knit-lightbox-editor-pos' },
                              `x ${commentDraft.xPct.toFixed(1)}% · y ${commentDraft.yPct.toFixed(1)}%`),
                          ),
                          h('input', {
                            className: 'knit-lightbox-editor-input',
                            type: 'text',
                            value: commentDraft.text,
                            autoFocus: true,
                            placeholder: t('lightbox.comment.placeholder'),
                            'aria-label': t('lightbox.comment.placeholder'),
                            onChange: (event) => {
                              const value = event && event.target ? event.target.value : ''
                              setCommentDraft({ ...commentDraft, text: String(value) })
                            },
                            onKeyDown: (event) => {
                              if (!event) return
                              if (event.key === 'Enter') {
                                event.preventDefault(); event.stopPropagation(); saveComment(); return
                              }
                              if (event.key === 'Escape') {
                                event.preventDefault(); event.stopPropagation(); cancelCommentDraft()
                              }
                            },
                          }),
                          commentStatus === 'lightbox.comment.tooLong'
                            ? h('span', { className: 'knit-lightbox-editor-hint' }, commentStatusText)
                            : null,
                          h('div', { className: 'knit-lightbox-editor-foot' },
                            commentDraft.isNew
                              ? null
                              : h('button', {
                                  className: 'knit-btn',
                                  type: 'button',
                                  onClick: () => deleteComment(commentDraft.n),
                                }, t('lightbox.comment.delete')),
                            h('span', { className: 'knit-lightbox-editor-count' },
                              `${String(commentDraft.text || '').length}/${COMMENT_MAX_CHARS}`),
                            h('button', {
                              className: 'knit-btn',
                              type: 'button',
                              onClick: cancelCommentDraft,
                            }, t('lightbox.comment.cancel')),
                            h('button', {
                              className: 'knit-btn',
                              type: 'button',
                              onClick: saveComment,
                            }, t('lightbox.comment.save'))))
                      : null
                  )
                : null),
            commentOn
              ? h('div', {
                  className: 'knit-lightbox-comments',
                  role: 'region',
                  'aria-label': t('lightbox.comment.count', { n: commentList.length }),
                  onClick: (event) => { if (event && event.stopPropagation) event.stopPropagation() },
                },
                  h('div', { className: 'knit-lightbox-comments-list' },
                    commentList.length
                      ? commentList.map((item) => h('div', {
                          key: item.n,
                          className: 'knit-lightbox-comment-row',
                        },
                          h('span', { className: 'knit-lightbox-comment-n' }, String(item.n)),
                          h('button', {
                            className: 'knit-lightbox-comment-text',
                            type: 'button',
                            title: item.text,
                            onClick: (event) => openCommentEditor(event, item),
                          }, commentSummary(item.text)),
                          h('button', {
                            className: 'knit-lightbox-comment-del',
                            type: 'button',
                            title: t('lightbox.comment.delete'),
                            'aria-label': t('lightbox.comment.delete'),
                            onClick: () => deleteComment(item.n),
                          }, '✕'),
                        ))
                      : h('div', { className: 'knit-lightbox-comments-empty' },
                          h('span', { className: 'knit-lightbox-comments-emptyTitle' }, t('lightbox.comment.empty')),
                          h('span', { className: 'knit-lightbox-comments-emptyHint' }, t('lightbox.comment.emptyHint'))),
                  ),
                  h('div', { className: 'knit-lightbox-comments-right' },
                    commentStatusText
                      ? h('span', { className: 'knit-lightbox-comments-status' }, commentStatusText)
                      : null,
                    h('button', {
                      className: 'knit-btn knit-lightbox-comments-send',
                      type: 'button',
                      disabled: !commentList.length,
                      title: t('lightbox.comment.sendTitle'),
                      'data-knit-comment-send': '1',
                      onClick: sendComments,
                    }, t('lightbox.comment.send')),
                  ),
                )
              : null)
        : null

      return h('div', {
        className: `knit-root${fullscreen ? ' fullscreen' : ''}`,
        ref: rootRef,
        onKeyDownCapture: onRootKeyDownCapture,
      },
      h('div', { className: 'knit-head' },
        h('button', {
          type: 'button',
          className: 'knit-root-path',
          title: state.root ? t('path.openTitle') : '',
          disabled: !state.root,
          onClick: async () => {
            setNotice((await openLocalPath(state.hostRoot || state.root)) || '')
          },
        }, state.root || '—'),
        h('div', { className: 'knit-count', title: countTitle }, countText),
        localMode ? null : h('button', {
          type: 'button',
          className: `knit-btn${usageOn ? ' active' : ''}`,
          'aria-pressed': usageOn,
          title: t('usage.toggleTitle'),
          onClick: () => setUsageOn((value) => !value),
        }, t('usage.toggle')),
        h('button', { className: 'knit-btn', onClick: load, title: t('action.refreshNow') }, t('action.refresh'))),
      h('div', { className: 'knit-bar' },
        h('div', { className: 'knit-scope', role: 'group', 'aria-label': t('scope.title') },
          [[SCOPE_GLOBAL, 'scope.global', t('scope.globalTitle')],
            [SCOPE_LOCAL, 'scope.local', t('scope.localTitle', { session: sessionId || '—' })]].map(([value, labelKey, title]) =>
            h('button', {
              type: 'button',
              key: value,
              className: 'knit-scope-btn' + ((localMode ? SCOPE_LOCAL : SCOPE_GLOBAL) === value ? ' active' : ''),
              'aria-pressed': (localMode ? SCOPE_LOCAL : SCOPE_GLOBAL) === value,
              title,
              onClick: () => pickScope(value),
            }, t(labelKey)))),
        localMode ? null : h('div', { className: 'knit-seg' },
          h('button', {
            className: 'knit-seg-btn' + (effectiveSort === 'relevance' ? ' active' : ''),
            onClick: () => pickSort('relevance'),
            disabled: kind === KIND_MEDIA || kind === KIND_CHANGES,
            title: kind === KIND_CHANGES ? t('sort.changesTitle') : (kind === KIND_MEDIA ? t('sort.mediaTimeTitle') : t('sort.relevanceTitle')),
          }, t('sort.relevance')),
          h('button', {
            className: 'knit-seg-btn' + (effectiveSort === 'time' ? ' active' : ''),
            onClick: () => pickSort('time'),
            disabled: kind === KIND_MEDIA || kind === KIND_CHANGES,
            title: kind === KIND_CHANGES ? t('sort.changesTitle') : (kind === KIND_MEDIA ? t('sort.mediaTimeTitle') : t('sort.timeTitle')),
          }, t('sort.time'))),
        localMode ? null : h('div', { className: 'knit-types', role: 'tablist', 'aria-label': t('kind.title') },
          [[KIND_DOC, 'kind.doc'], [KIND_CODE, 'kind.code'], [KIND_MEDIA, 'kind.media'], [KIND_CHANGES, 'kind.changes']].map(([value, labelKey]) =>
            h('button', {
              type: 'button',
              key: value,
              role: 'tab',
              'aria-selected': kind === value,
              className: 'knit-type-btn' + (kind === value ? ' active' : ''),
              title: t('kind.title'),
              onClick: () => pickKind(value),
            }, t(labelKey)))),
        h('div', { className: 'knit-bar-right' },
          h('div', { className: 'knit-searchwrap' },
            h('input', {
              className: 'knit-filter',
              value: query,
              placeholder: t('filter.placeholder'),
              'aria-label': t('filter.aria'),
              onChange: (event) => setQuery(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Escape') { event.stopPropagation(); setQuery('') }
              },
            })))),
      relevance && contextView ? pipeNode : null,
      showRetrieval && semOn && !semLive ? h('div', { className: 'knit-retnote' }, semReasonText) : null,
      showRetrieval && semCfgOpen && semInfo && !semInfo.available ? semcfgNode : null,
      semOn && semNotice ? h('div', { className: 'knit-notice' }, semNotice) : null,
      relevance && excludedList.length > 0 ? h('div', { className: 'knit-excl' },
        h('span', { className: 'knit-excl-what' },
          t('control.excluded', { rel: excludedList.map((item) => item.rel).join('、') })),
        h('button', {
          className: 'knit-act',
          type: 'button',
          onClick: () => act('restore', excludedList[0].rel),
        }, t('control.restore'))) : null,
      notice ? h('div', { className: 'knit-notice' }, notice) : null,
      !localMode && usageOn && kind !== KIND_CHANGES ? lensNode : null,
      (lightboxDoc && lightboxDock
        ? h('div', { className: 'knit-canvas' }, lightboxContent)
        : (() => {
        const listNode = h('div', {
          className: 'knit-list',
          ref: listRef,
          tabIndex: 0,
          onKeyDown: onListKeyDown,
          onScroll: hoverClose,
          role: 'listbox',
          'aria-label': t('list.aria'),
          'aria-activedescendant': (() => {
            const list = navDocsOf()
            return list.some((doc) => doc.rel === cursor)
              ? docOptionId(list.find((doc) => doc.rel === cursor))
              : undefined
          })(),
        }, listBody())
        return listNode
      })()),
      !localMode && preview && !(lightboxDoc && lightboxDock) ? h(PreviewPanel, {
        preview,
        pathImages,
        fullscreen,
        ratio,
        find: {
          on: findOn,
          query: findQuery,
          index: findIndex,
          count: findCount,
          inputRef: findInputRef,
          onOpen: openFind,
          onQuery: onFindQuery,
          onStep: findStep,
          onClose: closeFind,
        },
        bodyRef: previewBodyRef,
        favorite: favoriteSet.has(preview.rel),
        onToggleFavorite: toggleFavorite,
        links,
        linksExpanded,
        onToggleLinks: toggleLinks,
        onOpenLink: (item) => requestPreview(item),
        onOpenLocal: previewAbsPath ? openPreviewLocal : null,
        onReveal: previewAbsPath ? openPreviewReveal : null,
        onOpenMap: (rel) => requestPreview({
          rel,
          title: rel.split('/').pop(),
          kind: KIND_GENERATED,
        }),
        onOpenWeb: typeof openInTab === 'function' ? () => onOpenTab(preview) : null,
        onClose: closePreview,
        onToggleFullscreen: () => setFullscreen((v) => !v),
        onResizeStart,
      }) : null,
      hoverShot
        ? h('div', {
            className: 'knit-shot',
            style: {
              left: `${hoverShot.box.left}px`,
              top: `${hoverShot.box.top}px`,
              width: `${hoverShot.box.width}px`,
              height: `${hoverShot.box.height}px`,
            },
            role: 'button',
            tabIndex: 0,
            title: t('lightbox.canvas.hintTitle'),
            'data-knit-hover-shot': '1',
            onMouseEnter: hoverKeep,
            onMouseLeave: hoverEnd,
            onClick: (event) => {
              if (event && event.stopPropagation) event.stopPropagation()
              const doc = hoverShot.doc
              hoverClose()
              if (doc) lightboxOpen(doc, { dock: true, comment: true })
            },
          },
            h('img', { src: hoverShot.src, alt: '', draggable: false }),
            h('span', { className: 'knit-shot-hint' }, t('lightbox.canvas.commentHint')))
        : null,
      ctxMenu ? mountLightbox((() => {
        const menuItem = (key, label, onPick) => h('button', {
          className: ctxMenu.where === 'lightbox' ? 'knit-lightbox-menu-item' : 'knit-menu-item',
          type: 'button',
          role: 'menuitem',
          [key]: '1',
          onClick: onPick,
        }, label)
        const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024
        const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 768
        const doc = ctxMenu.doc || {}
        return h('div', {
          className: 'knit-menu-layer',
          onClick: closeCtxMenu,
          onContextMenu: (event) => { if (event && event.preventDefault) event.preventDefault(); closeCtxMenu() },
        }, h('div', {
          className: ctxMenu.where === 'lightbox' ? 'knit-lightbox-menu' : 'knit-card-menu',
          role: 'menu',
          style: {
            left: `${Math.max(8, Math.min(ctxMenu.x, vw - 180))}px`,
            top: `${Math.max(8, Math.min(ctxMenu.y, vh - 86))}px`,
          },
          onClick: (event) => { if (event && event.stopPropagation) event.stopPropagation() },
          onContextMenu: (event) => { if (event && event.preventDefault) event.preventDefault() },
        },
        !doc.conversation && doc.rel ? menuItem('data-knit-copy-path', t('media.copyPath'), copyCtxPath) : null,
        doc.kind === 'video' ? null : menuItem('data-knit-save-local', t('lightbox.saveLocal'), saveCtxDoc)))
      })()) : null,
      lightboxDoc && !lightboxDock ? mountLightbox(lightboxContent) : null)
    }


    function openKnitPanel(ctx) {
      if (!ctx || typeof ctx.get !== 'function') return false

      const sidebarRight = ctx.get('sidebarRight')
      if (sidebarRight && typeof sidebarRight.openTab === 'function') {
        try {
          sidebarRight.openTab(KIND)
          return true
        } catch (error) {
          console.warn('[knit] sidebarRight.openTab failed', error)
        }
      }

      const betterSidebar = ctx.get('betterSidebar')
      if (betterSidebar && typeof betterSidebar.openTab === 'function') {
        try {
          betterSidebar.openTab({ type: BS_TAB_ID })
          return true
        } catch (error) {
          console.warn('[knit] betterSidebar.openTab failed', error)
        }
      }

      return false
    }

    function currentSessionId() {
      try {
        const sessions = rootCtx && typeof rootCtx.get === 'function' ? rootCtx.get('sessions') : null
        const snapshot = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function'
          ? sessions.list.getSnapshot()
          : null
        return (snapshot && snapshot.current) || ''
      } catch {
        return ''
      }
    }

    function KnitPeek({ rect, status, docs, total, now, onOpenDoc, onOpenPanel, onEnter, onLeave }) {
      const width = 300
      const viewportWidth = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1200
      const right = rect ? Math.max(8, viewportWidth - rect.right) : 16
      const top = rect ? rect.bottom + 6 : 56
      const style = { position: 'fixed', top: `${Math.round(top)}px`, right: `${Math.round(right)}px`, width: `${width}px` }

      const body = status === 'loading'
        ? h('div', { className: 'knit-peek-hint' }, t('preview.loading'))
        : docs.length === 0
          ? h('div', { className: 'knit-peek-hint' }, t('peek.empty'))
          : docs.map((doc) => h('button', {
              key: doc.path || doc.rel,
              type: 'button',
              className: 'knit-peek-doc',
              title: doc.rel,
              onClick: () => onOpenDoc(doc),
            },
            h('span', { className: 'knit-peek-name' }, doc.title || doc.name || doc.rel),
            h('span', { className: 'knit-peek-time' }, relTime(doc.mtimeMs, now))))

      return h('div', {
        className: 'knit-peek',
        style,
        onMouseEnter: onEnter,
        onMouseLeave: onLeave,
      },
      h('div', { className: 'knit-peek-head' },
        h(KnitGlyph, { size: 13 }),
        h('span', null, t('count', { n: total }))),
      h('div', { className: 'knit-peek-list' }, body))
    }

