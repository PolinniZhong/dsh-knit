window.__ModuleLoader__.load({
  id: 'dsh-knit',
  factory: (require) => {
    const module = { exports: {} }
    const React = require('react')
    const ReactDOM = (() => { try { return require('react-dom') } catch { return null } })()
    const h = React.createElement


    const NS = 'knit'

    const ZH = {
      'type.label': 'Knit',
      'guide.title': 'Knit 最近文档',
      'guide.description': '按对话相关性排序，点开就地预览',
      'entry.label': 'Knit 最近文档',

      'count': '{n} 篇',
      'count.filtered': '{hit} / {total} 篇',
      'count.code': '{n} 个代码文件',
      'count.code.filtered': '{hit} / {total} 个代码文件',
      'count.media': '{n} 个媒体',
      'count.media.filtered': '{hit} / {total} 个媒体',
      'count.changes': '{n} 个变更文件',
      'count.local': '{n} 个交付文档',
      'scope.title': '切换浏览范围',
      'scope.global': '全局',
      'scope.local': '本会话',
      'scope.globalTitle': '全局：扫描整个工作区的文档、代码与媒体（Knit 原有模式）',
      'scope.localTitle': '本会话：只列出当前会话 {session} 通过 present 交付的文件，点击直接用原生预览打开',
      'list.loadingLocal': '正在读取本会话的交付记录…',
      'list.emptyLocal': '本会话还没有明确的交付文档。让助手保存文件并调用 present 后，会列在这里。',
      'list.emptyLocalHint': '这是当前会话的交付清单，不是整个工作区扫描。',

      'count.changes.filtered': '{hit} / {total} 个变更文件',
      'action.refresh': '刷新',
      'path.openTitle': '在文件管理器中打开',
      'peek.empty': '这个工作区里还没有 Markdown 文档。',
      'action.refreshNow': '立即刷新',

      'sort.relevance': '相关',
      'sort.time': '最新',
      'sort.mediaTimeTitle': '图片一律按时间排序（最新在前）',
      'sort.changesTitle': '变更按文件修改时间列出（最新在前）',
      'sort.relevanceTitle': '按与当前对话的相关性排序（纯本地关键词匹配，不调模型）',
      'sort.timeTitle': '按文件修改时间倒序',

      'kind.doc': '文档',
      'kind.code': '代码',
      'kind.media': '媒体',
      'kind.changes': '变更',
      'kind.title': '切换要列出的产物类型',

      'filter.placeholder': '过滤文档',
      'filter.aria': '过滤文档',

      'usage.toggle': '使用情况',
      'usage.toggleTitle': '打开后开始统计这个会话：先看的那篇有没有被读、有多少次读落在包外、上下文换过几回。只记事实，不给分数。',
      'usage.none': '还没有记录',
      'usage.note': '只统计本会话 · 数据在内核内存里，重启 DSH 就没了',

      'lens.title': '使用情况',
      'lens.expand': '展开使用情况',
      'lens.collapse': '收起使用情况',
      'lens.epoch': 'Epoch {n}',
      'lens.reads': '{n} 次读取',
      'lens.outside': '{n} 篇包外',
      'lens.changes': '上下文变化 {n} 次',
      'lens.currentContext': '当前上下文',
      'lens.recentRead': '最近读取',
      'lens.recentNone': '暂无记录',
      'lens.outsideDocs': '上下文外读取',
      'lens.more': '还有 {n} 篇',
      'lens.openDoc': '打开 {rel}',
      'lens.delta': '上下文变化',
      'lens.locate': '定位到{tier}上下文',
      'lens.coverageAria': '{tier}上下文：{read} / {total} 篇已读',
      'lens.deltaLatest': '最近一次',

      'usage.deltaEnter': '进入',
      'usage.deltaLeave': '离开',
      'usage.deltaMove': '换层',
      'usage.deltaTask': '任务上下文已更新',
      'usage.deltaMore': '还有 {n} 条',
      'lifecycle.unread': '未读',
      'lifecycle.read': '已读',
      'lifecycle.readCount': '已读 ×{n}',
      'lifecycle.readCountShort': '×{n}',
      'lifecycle.updatedAfterRead': '读后已更新',
      'lifecycle.rereadAfterUpdate': '修改后已重新读取',
      'tierName.primary': '主要',
      'tierName.supporting': '辅助',
      'tierName.related': '相关',

      'context.primary': '主要上下文',
      'context.supporting': '辅助上下文',
      'context.related': '相关上下文',
      'context.other': '其他相关文档',
      'context.primaryHint': '先看',
      'context.supportingHint': '辅助',
      'context.relatedHint': '背景',
      'context.why': '为什么在这里',
      'context.pinned': '固定上下文',
      'context.pinnedHint': '你自己标记的',
      'context.changes': '变更关联',
      'context.changesHint': '由未提交的改动牵出来的',
      'context.changesEmpty': '{files} 个变更文件，没有找到关联证据',
      'context.changesUnreadable': '读不到 Git 变更状态：{reason}',
      'prov.retrieval': '检索',
      'prov.relation': '关系',
      'prov.manual': '用户固定',
      'prov.semantic': '语义相关',
      'prov.change': '变更关联',
      'control.pin': '固定',
      'control.unpin': '取消固定',
      'control.exclude': '排除',
      'control.restore': '恢复',
      'control.excluded': '被用户排除：{rel}',
      'control.failed': '操作没生效：{error}',
      'rel.toggle': '点开看这一行的证据',
      'rel.references': '引用',
      'rel.imports': '导入',
      'rel.tests': '测试',
      'rel.documents': '描述',
      'rel.line': '第 {line} 行',
      'rel.open': '打开',
      'rel.more': '共 {n} 条关系，每项最多投影 {max} 条（预算，不是建议）',
      'pipe.collect': '收集 {n}',
      'pipe.exclude': '排除 {n}',
      'pipe.candidates': '候选 {n}',
      'pipe.rank': 'BM25 检索',
      'pipe.relations': '关系 {n} 条',
      'pipe.changesOff': '变更',
      'pipe.changesOn': '变更 {n}',
      'pipe.changesUnavailable': '变更 —',
      'changes.titleOff': '按 Git 变更查找需要一起检查的文件（只读：只跑一条 git status，不执行任何写操作）',
      'changes.titleOn': '{files} 个变更文件 · {related} 条关联证据 · 点一下关闭',
      'changes.titleUnavailable': '读不到 Git 变更状态：{reason}',
      'changes.reason.notARepo': '不是 Git 工作区',
      'changes.reason.gitMissing': '找不到 git 命令',
      'changes.reason.timeout': 'git 读取超时',
      'changes.reason.tooLarge': 'git 输出过大（已截断）',
      'changes.reason.failed': 'git 读取失败',
      'changes.reason.request': '变更关联接口请求失败',
      'changes.reason.unknown': '原因未知',
      'pipe.pin': '固定 {n}',
      'pipe.pack': '入包 {n}',
      'pipe.rankHybrid': 'BM25 + 语义补充',
      'pipe.semantic': '语义候选 {n} 条',
      'sem.mode.aria': '检索模式',
      'sem.mode.lexical': '词法',
      'sem.mode.hybrid': '混合',
      'sem.mode.lexicalTitle': '词法检索：BM25 + IDF，纯本地、零模型调用（默认）',
      'sem.mode.hybridTitle': '混合检索（实验）：在词法候选之外补充语义候选；需要先配置 provider',
      'sem.mode.lexicalOption': '词法检索',
      'sem.mode.hybridOption': '混合检索 · 实验',
      'sem.mode.lexicalDesc': '默认模式；沿用当前 BM25 + IDF 排序。',
      'sem.mode.hybridDesc': '在词法候选之外补充语义候选；需先配置 provider。',
      'sem.state.lexical': '当前按词法检索。',
      'sem.state.hybridLive': '混合已生效：语义候选只追加在「相关」层最后，主要 / 辅助两层不动。',
      'sem.state.noProvider': '未配置 provider —— 混合还没生效。',
      'sem.cfg.show': '配置语义 provider…',
      'sem.cfg.hide': '收起配置',
      'sem.reason.noProvider': '混合检索不可用：还没有配置 provider',
      'sem.reason.probeFailed': '混合检索不可用：provider 连不上',
      'sem.reason.timeout': '混合检索不可用：provider 超时',
      'sem.reason.badResponse': '混合检索不可用：provider 返回了无法解析的结果',
      'sem.reason.noQuery': '混合检索不可用：这一轮没有可用的查询文本',
      'sem.reason.unknown': '混合检索不可用：原因未知（已退回词法）',
      'sem.reason.notApplicable': '混合检索不适用：时间序没有相关性分层（已按词法）',
      'sem.unsupported': '混合检索不可用：当前宿主版本不支持（已退回词法）',
      'sem.kindAria': 'provider 类型',
      'sem.kind.ollama': 'Ollama（本地）',
      'sem.kind.openai': 'OpenAI 兼容',
      'sem.basePlaceholder': '服务地址，如 http://127.0.0.1:11434',
      'sem.baseAria': 'provider 服务地址',
      'sem.modelPlaceholder': '模型名，如 nomic-embed-text',
      'sem.modelAria': 'provider 模型名',
      'sem.save': '保存并测试',
      'sem.saving': '测试中…',
      'sem.saveTitle': '保存配置并让宿主探测一次（会发一次请求）',
      'sem.savedOk': '已保存：provider 可用',
      'sem.savedFail': '已保存，但 provider 现在还不可用',
      'sem.disclose.local': '本地服务：内容不离开这台机器',
      'sem.disclose.empty': '填上服务地址后，这里会写明内容会不会离开这台机器',
      'sem.disclose.remote': '内容会发送到你配置的服务 {base}',
      'why.direct': '直接命中 {term}',
      'why.titleMatch': '标题命中 {term}',
      'why.filenameMatch': '文件名命中 {term}',
      'why.pathMatch': '路径命中 {term}',
      'why.summaryMatch': '摘要命中 {term}',
      'why.bodyMatch': '正文命中 {term}',
      'why.bodyMatchPlain': '正文命中',
      'why.linkTarget': '被主要上下文引用',
      'why.linkSource': '引用了主要上下文',
      'why.related': '与当前任务相关',
      'why.semantic': '语义相关',

      'row.tooltip': '{path}\n单击就地预览 · 双击在新标签页打开',
      'row.passages': '命中段 {range}',
      'summary.empty': '（没有正文摘要）',

      'list.scanning': '正在扫描工作区…',
      'list.failed': '读取失败：{error}',
      'list.failedHint': '确认插件宿主半边已加载。',
      'list.empty': '这个工作区里还没有 Markdown 文档。',
      'list.emptyCode': '这个工作区里还没有可纳入上下文的代码文件。',
      'list.emptyMedia': '这个工作区里还没有图片或视频。',
      'media.loadingMore': '继续下滑加载更多',
      'list.emptyChanges': '工作区里没有未提交的改动。',
      'list.changeOnlyOther': '有 {n} 个变更文件，但没有可列出的 Markdown / 代码。',
      'list.changesLoading': '正在读取 Git 变更…',
      'changes.unavailable': '读不到 Git 变更：{reason}',
      'changes.status.modified': '修改',
      'changes.status.added': '新增',
      'changes.status.deleted': '删除',
      'changes.status.renamed': '重命名',
      'changes.status.untracked': '新文件',
      'changes.status.unmerged': '冲突',
      'changes.status.copied': '复制',
      'changes.binary': '二进制',
      'changes.lines': '行数统计不可用',
      'diff.loading': '正在读取 diff…',
      'diff.failed': '读取 diff 失败',
      'diff.binary': '二进制文件，没有文本 diff',
      'diff.truncated': 'diff 已截断',
      'changes.title': '未提交的改动（只读 git status + numstat）',
      'list.noMatch': '没有匹配「{query}」的文档。',
      'list.aria': '最近文档',

      'time.justNow': '刚刚',
      'time.minutesAgo': '{n}分钟前',
      'time.hoursAgo': '{n}小时前',
      'time.yesterday': '昨天',
      'time.daysAgo': '{n}天前',
      'time.monthDay': '{month}月{day}日',

      'media.play': '播放视频',


      'preview.loading': '正在读取…',
      'preview.truncated': '（文件较大，仅预览前 512 KB）',
      'lightbox.aria': '查看大图：{name}',
      'lightbox.close': '关闭（Esc）',
      'lightbox.comment.enter': '评论',
      'lightbox.comment.exit': '退出评论',
      'lightbox.comment.title': '在图上点一下落 pin，写一句给 agent',
      'lightbox.comment.placeholder': '哪里不对？写一句…',
      'lightbox.comment.pinAria': '第 {n} 条评论',
      'lightbox.comment.new': '新评论',
      'lightbox.comment.edit': '评论 {n}',
      'lightbox.comment.cancel': '取消',
      'lightbox.comment.save': '保存',
      'lightbox.comment.delete': '删除',
      'lightbox.comment.empty': '这张图还没有评论',
      'lightbox.comment.emptyHint': '点一下图片上的位置，写下第一条评论',
      'lightbox.comment.count': '{n} 条评论',
      'lightbox.comment.send': '发送',
      'lightbox.comment.sendTitle': '把坐标和文字投进输入框（不会自动发送）',
      'lightbox.comment.sent': '已投进输入框（含原图附件），按 Enter 发送',
      'lightbox.comment.sentNoImage': '已投递文本，但图片附件没带上（请手动把图拖进输入框）',
      'lightbox.comment.copied': '输入框没接住，已复制到剪贴板',
      'lightbox.comment.downloaded': '输入框没接住，已下载为 txt',
      'lightbox.comment.sendFailed': '投递失败，请手动复制',
      'lightbox.comment.tooLong': '一条最多 {max} 字',
      'lightbox.comment.full': '一张图最多 {max} 条评论',
      'lightbox.canvas.back': '返回',
      'lightbox.canvas.backTitle': '关掉画布，回到媒体列表',
      'lightbox.canvas.fullscreen': '全屏',
      'lightbox.canvas.fullscreenTitle': '在整屏里看细节（评论会保留）',
      'lightbox.canvas.dock': '画布',
      'lightbox.canvas.dockTitle': '回到 Knit 面板里的画布（不盖住会话）',
      'lightbox.canvas.commentHint': '评论',
      'lightbox.canvas.hintTitle': '点击在 Knit 面板里打开画布并评论（不盖住会话）',
      'lightbox.saveLocal': '保存到本地',
      'media.copyPath': '复制相对路径',
      'media.pathCopied': '已复制：{path}',
      'media.copyFailed': '复制失败，请重试。',
      'lightbox.saveFailed': '保存失败，请重试。',
      'lightbox.canvas.prev': '上一张',
      'lightbox.canvas.next': '下一张',
      'attach.badge': '对话',
      'attach.title': '对话里生成的图，还没保存到本地',
      'fav.off': '收藏',
      'fav.on': '已收藏',
      'fav.addTitle': '收藏（排在媒体列表最前面）',
      'fav.removeTitle': '取消收藏',
      'fav.mark': '已收藏',
      'find.openBtn': '查找',
      'find.openTitle': '在本文里查找（Cmd+F）',
      'find.placeholder': '在本文里查找',
      'find.aria': '在预览的文档里查找',
      'find.count': '{current}/{total}',
      'find.none': '无结果',
      'find.prev': '上一个',
      'find.next': '下一个',
      'find.close': '关闭查找',
      'preview.fullscreen': '全屏',
      'preview.exitFullscreen': '退出全屏',
      'preview.fullscreenTitle': '全屏阅读',
      'preview.exitFullscreenTitle': '退出全屏（Esc）',
      'preview.openWeb': '网页预览',
      'preview.openWebTitle': '{path}\n在官方文档预览里按网页渲染',
      'preview.openLocal': '{path}\n用系统默认应用打开这篇文档',
      'preview.openLocalBtn': '本地打开',
      'preview.reveal': '{path}\n在文件管理器中显示并选中这个文件',
      'preview.close': '收起预览',
      'preview.sourceMap': 'Source map',
      'preview.sourceMapTitle': '查看同名 source map（不进入上下文检索）',
      'preview.codeTruncated': '（文件较大，仅显示前 {n} 行）',
      'preview.copyFailed': '复制失败，请手动选择文本',
      'preview.resizeTitle': '拖动调整高度',
      'links.summary': '被引用 {in} · 引用了 {out}',
      'links.incoming': '被引用',
      'links.outgoing': '引用了',
      'links.noneIn': '没有被引用',
      'links.noneOut': '没有引用别的文档',
      'links.more': '还有 {count} 篇',
      'links.failed': '引用关系读取失败',
      'links.incomplete': '工作区较大，结果可能不完整',
      'preview.rawFallback': '原生 Markdown 渲染不可用，下面是纯文本。请看控制台的 [knit] 日志。',
      'code.copy': '复制',
      'code.copied': '已复制',

      'error.noSession': '当前 tab 没有 sessionId',
      'error.hostFailed': '宿主返回失败',
      'error.noHostTab': '当前宿主没有提供「在新标签页打开」',
      'error.noOpenResource': '座位没有提供 tab.actions.openResource',
      'error.openFailed': '打开失败：{error}',
      'error.bsNoContext': 'better-sidebar 上下文不可用',
      'error.bsNoService': 'betterSidebar 服务不可用',
      'error.bsEditorDisabled': 'better-sidebar 的「编辑器」标签页被禁用了（设置 → 侧边卡片）',

      'host.outsideWorkspace': '路径越出工作区',
      'host.notPreviewable': '这个类型不支持在面板里预览',
      'host.notFound': '文件不存在',
      'host.notAFile': '不是普通文件',
      'host.imageOnly': '只允许图片类型',
      'host.imageTooLarge': '图片过大',
      'host.mediaOnly': '仅支持图片或视频类型',
      'host.mediaTooLarge': '视频过大',
      'host.readFailed': '读取失败',
      'host.missingRel': '缺少 rel 参数',
      'host.diffFailed': '读取 diff 失败',
      'host.internal': '宿主内部错误',
    }

    const EN = {
      'type.label': 'Knit',
      'guide.title': 'Knit — recent documents',
      'guide.description': 'Relevance-sorted, click to preview in place',
      'entry.label': 'Knit — recent documents',

      'count': '{n} docs',
      'count.filtered': '{hit} / {total} docs',
      'count.code': '{n} code files',
      'count.code.filtered': '{hit} / {total} code files',
      'count.media': '{n} media',
      'count.media.filtered': '{hit} / {total} media',
      'count.changes': '{n} changed files',
      'count.local': '{n} delivered files',
      'scope.title': 'Switch browsing scope',
      'scope.global': 'Global',
      'scope.local': 'This session',
      'scope.globalTitle': 'Global: scan documents, code and media across the current workspace (original Knit behavior)',
      'scope.localTitle': 'This session: list only files explicitly delivered with present in session {session}; click to open directly in the native preview',
      'list.loadingLocal': 'Loading this session’s delivered documents…',
      'list.emptyLocal': 'No explicitly delivered documents in this session yet. Ask the assistant to save a file and call present; it will appear here.',
      'list.emptyLocalHint': 'This is the current session delivery list, not a workspace-wide scan.',

      'count.changes.filtered': '{hit} / {total} changed files',
      'action.refresh': 'Refresh',
      'path.openTitle': 'Open in file manager',
      'peek.empty': 'No Markdown documents in this workspace yet.',
      'action.refreshNow': 'Refresh now',

      'sort.relevance': 'Relevant',
      'sort.time': 'Recent',
      'sort.mediaTimeTitle': 'Images are always sorted by newest first',
      'sort.changesTitle': 'Changes are listed by file modification time (newest first)',
      'sort.relevanceTitle': 'Sort by relevance to the current conversation (local keyword matching, no model call)',
      'sort.timeTitle': 'Sort by file modified time, newest first',

      'kind.doc': 'Docs',
      'kind.code': 'Code',
      'kind.media': 'Media',
      'kind.changes': 'Changes',
      'kind.title': 'Switch which artifacts are listed',

      'filter.placeholder': 'Filter docs',
      'filter.aria': 'Filter documents',

      'usage.toggle': 'Usage',
      'usage.toggleTitle': 'Measure this session: whether the primary doc was read, how many reads fell outside the pack, how often the context changed. Facts only — no score.',
      'usage.none': 'Nothing recorded yet',
      'usage.note': 'This session only · kept in kernel memory, gone after a DSH restart',

      'lens.title': 'Usage',
      'lens.expand': 'Expand usage',
      'lens.collapse': 'Collapse usage',
      'lens.epoch': 'Epoch {n}',
      'lens.reads': '{n} reads',
      'lens.outside': '{n} outside the pack',
      'lens.changes': 'context changed {n}×',
      'lens.currentContext': 'Current context',
      'lens.recentRead': 'Recent read',
      'lens.recentNone': 'Nothing yet',
      'lens.outsideDocs': 'Reads outside context',
      'lens.more': '{n} more',
      'lens.openDoc': 'Open {rel}',
      'lens.delta': 'Context changes',
      'lens.locate': 'Locate {tier} context',
      'lens.coverageAria': '{tier} context: {read} / {total} read',
      'lens.deltaLatest': 'Latest',

      'usage.deltaEnter': 'Entered',
      'usage.deltaLeave': 'Left',
      'usage.deltaMove': 'Moved tier',
      'usage.deltaTask': 'Task context updated',
      'usage.deltaMore': '+{n} more',
      'lifecycle.unread': 'Unread',
      'lifecycle.read': 'Read',
      'lifecycle.readCount': 'Read ×{n}',
      'lifecycle.readCountShort': '×{n}',
      'lifecycle.updatedAfterRead': 'Updated after read',
      'lifecycle.rereadAfterUpdate': 'Re-read after update',
      'tierName.primary': 'Primary',
      'tierName.supporting': 'Supporting',
      'tierName.related': 'Related',

      'context.primary': 'Primary',
      'context.supporting': 'Supporting',
      'context.related': 'Related',
      'context.other': 'Other documents',
      'context.primaryHint': 'read first',
      'context.supportingHint': 'supporting',
      'context.relatedHint': 'background',
      'context.why': 'Why it is here',
      'context.pinned': 'Pinned',
      'context.pinnedHint': 'you marked these',
      'context.changes': 'Tied to changes',
      'context.changesHint': 'pulled in by your uncommitted edits',
      'context.changesEmpty': '{files} changed file(s), no related evidence found',
      'context.changesUnreadable': 'Git change status unavailable: {reason}',
      'prov.retrieval': 'retrieved',
      'prov.relation': 'relation',
      'prov.manual': 'pinned',
      'prov.semantic': 'semantic',
      'prov.change': 'change',
      'control.pin': 'Pin',
      'control.unpin': 'Unpin',
      'control.exclude': 'Exclude',
      'control.restore': 'Restore',
      'control.excluded': 'Excluded by you: {rel}',
      'control.failed': 'Action failed: {error}',
      'rel.toggle': 'open the evidence for this line',
      'rel.references': 'references',
      'rel.imports': 'imports',
      'rel.tests': 'tests',
      'rel.documents': 'documents',
      'rel.line': 'line {line}',
      'rel.open': 'Open',
      'rel.more': '{n} relations total, at most {max} projected per item',
      'pipe.collect': '{n} collected',
      'pipe.exclude': '{n} excluded',
      'pipe.candidates': '{n} candidates',
      'pipe.rank': 'BM25 retrieval',
      'pipe.relations': '{n} relations',
      'pipe.changesOff': 'Changes',
      'pipe.changesOn': 'Changes {n}',
      'pipe.changesUnavailable': 'Changes —',
      'changes.titleOff': 'Find the files to check alongside your Git changes (read-only: one git status, no write commands)',
      'changes.titleOn': '{files} changed file(s) · {related} related by evidence · click to turn off',
      'changes.titleUnavailable': 'Git change status unavailable: {reason}',
      'changes.reason.notARepo': 'not a Git working tree',
      'changes.reason.gitMissing': 'git command not found',
      'changes.reason.timeout': 'git timed out',
      'changes.reason.tooLarge': 'git output too large (truncated)',
      'changes.reason.failed': 'git read failed',
      'changes.reason.request': 'the change-links request failed',
      'changes.reason.unknown': 'unknown reason',
      'pipe.pin': '{n} pinned',
      'pipe.pack': '{n} in pack',
      'pipe.rankHybrid': 'BM25 + semantic',
      'pipe.semantic': '{n} semantic candidates',
      'sem.mode.aria': 'Retrieval mode',
      'sem.mode.lexical': 'Lexical',
      'sem.mode.hybrid': 'Hybrid',
      'sem.mode.lexicalTitle': 'Lexical retrieval: BM25 + IDF, fully local, no model call (default)',
      'sem.mode.hybridTitle': 'Hybrid retrieval (experimental): adds semantic candidates on top of lexical ones; needs a configured provider',
      'sem.mode.lexicalOption': 'Lexical retrieval',
      'sem.mode.hybridOption': 'Hybrid retrieval · experimental',
      'sem.mode.lexicalDesc': 'Default: keeps the current BM25 + IDF ranking.',
      'sem.mode.hybridDesc': 'Adds semantic candidates on top of the lexical ones; needs a configured provider.',
      'sem.state.lexical': 'Currently lexical retrieval.',
      'sem.state.hybridLive': 'Hybrid is live: semantic candidates are appended to the related tier only; primary and supporting are unchanged.',
      'sem.state.noProvider': 'No provider configured — hybrid is not active yet.',
      'sem.cfg.show': 'Configure semantic provider…',
      'sem.cfg.hide': 'Hide configuration',
      'sem.reason.noProvider': 'Hybrid retrieval unavailable: no provider configured yet',
      'sem.reason.probeFailed': 'Hybrid retrieval unavailable: provider is unreachable',
      'sem.reason.timeout': 'Hybrid retrieval unavailable: provider timed out',
      'sem.reason.badResponse': 'Hybrid retrieval unavailable: provider returned an unusable response',
      'sem.reason.noQuery': 'Hybrid retrieval unavailable: no usable query text this round',
      'sem.reason.unknown': 'Hybrid retrieval unavailable: unknown reason (fell back to lexical)',
      'sem.reason.notApplicable': 'Hybrid retrieval does not apply: a time-ordered list has no relevance tiers (kept lexical)',
      'sem.unsupported': 'Hybrid retrieval unavailable: this host version does not support it (fell back to lexical)',
      'sem.kindAria': 'Provider kind',
      'sem.kind.ollama': 'Ollama (local)',
      'sem.kind.openai': 'OpenAI-compatible',
      'sem.basePlaceholder': 'Service URL, e.g. http://127.0.0.1:11434',
      'sem.baseAria': 'Provider service URL',
      'sem.modelPlaceholder': 'Model name, e.g. nomic-embed-text',
      'sem.modelAria': 'Provider model name',
      'sem.save': 'Save and test',
      'sem.saving': 'Testing…',
      'sem.saveTitle': 'Save the configuration and let the host probe it once (sends one request)',
      'sem.savedOk': 'Saved: provider is available',
      'sem.savedFail': 'Saved, but the provider is still unavailable',
      'sem.disclose.local': 'Local service: content stays on this machine',
      'sem.disclose.empty': 'Once a service URL is filled in, this line says whether content leaves this machine',
      'sem.disclose.remote': 'Content will be sent to your configured service {base}',
      'why.direct': 'direct match: {term}',
      'why.titleMatch': 'title match: {term}',
      'why.filenameMatch': 'filename match: {term}',
      'why.pathMatch': 'path match: {term}',
      'why.summaryMatch': 'summary match: {term}',
      'why.bodyMatch': 'body match: {term}',
      'why.bodyMatchPlain': 'body match',
      'why.linkTarget': 'referenced by a primary document',
      'why.linkSource': 'references a primary document',
      'why.related': 'related to the current task',
      'why.semantic': 'semantic match',

      'row.tooltip': '{path}\nClick to preview here · double-click to open in a new tab',
      'row.passages': 'Passage: {range}',
      'summary.empty': '(no summary)',

      'list.scanning': 'Scanning the workspace…',
      'list.failed': 'Failed to read: {error}',
      'list.failedHint': 'Make sure the plugin’s host half is loaded.',
      'list.empty': 'No Markdown documents in this workspace yet.',
      'list.emptyCode': 'No code files eligible for context in this workspace yet.',
      'list.emptyMedia': 'No images or videos in this workspace yet.',
      'media.loadingMore': 'Scroll for more',
      'list.emptyChanges': 'No uncommitted changes in this workspace.',
      'list.changeOnlyOther': '{n} changed file(s), but no Markdown / code to list.',
      'list.changesLoading': 'Reading Git changes…',
      'changes.unavailable': 'Git changes unavailable: {reason}',
      'changes.status.modified': 'Modified',
      'changes.status.added': 'Added',
      'changes.status.deleted': 'Deleted',
      'changes.status.renamed': 'Renamed',
      'changes.status.untracked': 'Untracked',
      'changes.status.unmerged': 'Conflict',
      'changes.status.copied': 'Copied',
      'changes.binary': 'binary',
      'changes.lines': 'line counts unavailable',
      'diff.loading': 'Reading diff…',
      'diff.failed': 'Could not read the diff',
      'diff.binary': 'Binary file — no text diff',
      'diff.truncated': 'Diff truncated',
      'changes.title': 'Uncommitted changes (read-only git status + numstat)',
      'list.noMatch': 'No documents match “{query}”.',
      'list.aria': 'Recent documents',

      'time.justNow': 'just now',
      'time.minutesAgo': '{n} min ago',
      'time.hoursAgo': '{n} h ago',
      'time.yesterday': 'yesterday',
      'time.daysAgo': '{n} d ago',
      'time.monthDay': '{month}/{day}',

      'media.play': 'Play video',


      'preview.loading': 'Loading…',
      'preview.truncated': '(large file — showing the first 512 KB)',
      'lightbox.aria': 'Image viewer: {name}',
      'lightbox.close': 'Close (Esc)',
      'lightbox.comment.enter': 'Comment',
      'lightbox.comment.exit': 'Exit comment',
      'lightbox.comment.title': 'Click the image to drop a pin, then write one line for the agent',
      'lightbox.comment.placeholder': 'What is wrong here?',
      'lightbox.comment.pinAria': 'Comment {n}',
      'lightbox.comment.new': 'New comment',
      'lightbox.comment.edit': 'Comment {n}',
      'lightbox.comment.cancel': 'Cancel',
      'lightbox.comment.save': 'Save',
      'lightbox.comment.delete': 'Delete',
      'lightbox.comment.empty': 'No comments on this image yet',
      'lightbox.comment.emptyHint': 'Click a spot on the image to add the first comment',
      'lightbox.comment.count': '{n} comments',
      'lightbox.comment.send': 'Send',
      'lightbox.comment.sendTitle': 'Insert the coordinates and text into the composer (it will not be sent automatically)',
      'lightbox.comment.sent': 'Inserted into the composer with the original image — press Enter to send',
      'lightbox.comment.sentNoImage': 'Text inserted, but the image attachment failed — drag the image into the composer',
      'lightbox.comment.copied': 'Composer did not accept it — copied to clipboard',
      'lightbox.comment.downloaded': 'Composer did not accept it — downloaded as a txt file',
      'lightbox.comment.sendFailed': 'Delivery failed — copy it manually',
      'lightbox.comment.tooLong': 'Up to {max} characters per note',
      'lightbox.comment.full': 'Up to {max} comments per image',
      'lightbox.canvas.back': 'Back',
      'lightbox.canvas.backTitle': 'Close the canvas and return to the media list',
      'lightbox.canvas.fullscreen': 'Full screen',
      'lightbox.canvas.fullscreenTitle': 'View details full screen (comments are kept)',
      'lightbox.canvas.dock': 'Canvas',
      'lightbox.canvas.dockTitle': 'Back to the canvas inside the Knit panel (the conversation stays visible)',
      'lightbox.canvas.commentHint': 'Comment',
      'lightbox.canvas.hintTitle': 'Click to open the canvas in the Knit panel and comment (the conversation stays visible)',
      'lightbox.saveLocal': 'Save to local',
      'media.copyPath': 'Copy relative path',
      'media.pathCopied': 'Copied: {path}',
      'media.copyFailed': 'Could not copy. Try again.',
      'lightbox.saveFailed': 'Could not save the image. Try again.',
      'lightbox.canvas.prev': 'Previous image',
      'lightbox.canvas.next': 'Next image',
      'attach.badge': 'Chat',
      'attach.title': 'Generated in this chat — not saved locally yet',
      'fav.off': 'Favorite',
      'fav.on': 'Favorited',
      'fav.addTitle': 'Favorite this (it moves to the front of the media list)',
      'fav.removeTitle': 'Remove favorite',
      'fav.mark': 'Favorited',
      'find.openBtn': 'Find',
      'find.openTitle': 'Find in this document (Cmd+F)',
      'find.placeholder': 'Find in this document',
      'find.aria': 'Find in the previewed document',
      'find.count': '{current}/{total}',
      'find.none': 'No results',
      'find.prev': 'Previous',
      'find.next': 'Next',
      'find.close': 'Close find',
      'preview.fullscreen': 'Fullscreen',
      'preview.exitFullscreen': 'Exit fullscreen',
      'preview.fullscreenTitle': 'Read fullscreen',
      'preview.exitFullscreenTitle': 'Exit fullscreen (Esc)',
      'preview.openWeb': 'Web preview',
      'preview.openWebTitle': '{path}\nRender as a web page in the official document preview',
      'preview.openLocal': '{path}\nOpen this document in your default app',
      'preview.openLocalBtn': 'Open locally',
      'preview.reveal': '{path}\nShow this file in your file manager (and select it)',
      'preview.close': 'Close preview',
      'preview.sourceMap': 'Source map',
      'preview.sourceMapTitle': 'View the sibling source map (not part of context retrieval)',
      'preview.codeTruncated': '(large file — showing the first {n} lines)',
      'preview.copyFailed': 'Copy failed — select the text manually',
      'preview.resizeTitle': 'Drag to resize',
      'links.summary': 'Referenced by {in} · links to {out}',
      'links.incoming': 'Referenced by',
      'links.outgoing': 'Links to',
      'links.noneIn': 'Not referenced by anything',
      'links.noneOut': 'Links to no other document',
      'links.more': '{count} more',
      'links.failed': 'Could not read references',
      'links.incomplete': 'Large workspace — results may be incomplete',
      'preview.rawFallback': 'Native Markdown rendering is unavailable — showing plain text. Check the [knit] logs in the console.',
      'code.copy': 'Copy',
      'code.copied': 'Copied',

      'error.noSession': 'This tab has no sessionId',
      'error.hostFailed': 'The host returned a failure',
      'error.noHostTab': 'This host cannot open a new tab',
      'error.noOpenResource': 'The seat did not provide tab.actions.openResource',
      'error.openFailed': 'Open failed: {error}',
      'error.bsNoContext': 'better-sidebar context is unavailable',
      'error.bsNoService': 'The betterSidebar service is unavailable',
      'error.bsEditorDisabled': 'better-sidebar’s Editor tab is disabled (Settings → Side card)',

      'host.outsideWorkspace': 'Path escapes the workspace',
      'host.notPreviewable': 'This type cannot be previewed here',
      'host.notFound': 'File not found',
      'host.notAFile': 'Not a regular file',
      'host.imageOnly': 'Images only',
      'host.imageTooLarge': 'Image too large',
      'host.mediaOnly': 'Images or videos only',
      'host.mediaTooLarge': 'Video too large',
      'host.readFailed': 'Read failed',
      'host.missingRel': 'Missing the rel parameter',
      'host.diffFailed': 'Could not read the diff',
      'host.internal': 'Internal host error',
    }

    function format(template, params) {
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (whole, key) => (
        Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : whole
      ))
    }

    let t = (key, params) => format(ZH[key] !== undefined ? ZH[key] : key, params)

    const HOST_ERROR_KEY = {
      'knit/outside-workspace': 'host.outsideWorkspace',
      'knit/not-previewable': 'host.notPreviewable',
      'knit/not-found': 'host.notFound',
      'knit/not-a-file': 'host.notAFile',
      'knit/image-only': 'host.imageOnly',
      'knit/image-too-large': 'host.imageTooLarge',
      'knit/media-only': 'host.mediaOnly',
      'knit/media-too-large': 'host.mediaTooLarge',
      'knit/read-failed': 'host.readFailed',
      'knit/missing-rel': 'host.missingRel',
      'knit/diff-failed': 'host.diffFailed',
      'knit/internal': 'host.internal',
    }

    function hostMessage(data) {
      const code = data && data.code
      if (!code) return t('error.hostFailed')
      const key = HOST_ERROR_KEY[code]
      return key ? t(key) : code
    }

    let MarkdownText = null
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
      const candidate = primitives && primitives.MarkdownText
      if (candidate !== undefined && candidate !== null) MarkdownText = candidate
      else console.warn('[knit] ui-primitives does not export MarkdownText — preview falls back to plain text')
    } catch (error) {
      console.warn('[knit] could not load ui-primitives.MarkdownText — preview falls back to plain text', error)
    }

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

    const STYLE_ID = 'dsh-knit-style'
    const CSS = `
.knit-root{
  /* 交互强调色统一走 DSH 品牌令牌：浅色 #4176e6 / 暗色 #5686fe，随主题切换。
     这里曾经硬编码过一套紫与另一套蓝，两套都不跟主题，深色下尤其突兀。
     填充改用 DSH 选中态的半透明令牌，不自己混色 —— color-mix 在旧内核上
     会让整条声明失效（invalid at computed-value time），不是渐进增强。 */
  --knit-accent:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6);
  /* 悬停 / 选中 / 命中段的灰底：**一律从 DSH 官方那两个交互令牌推**，不自己发明色。
     官方值在 dsh-client-ui-theme/lib/client.js 里，浅色在前、暗色在后：
       --dsw-alias-interactive-bg-hover   浅 #2631480f = 5.88%   暗 #ffffff14 = 7.84%
       --dsw-alias-interactive-bg-active  浅 #2631481a = 10.20%  暗 #ffffff24 = 14.12%
     Knit 的行比 DSH 的控件更小更密，所以取官方透明度的**一个固定比例**，
     而不是把官方值原样搬过来（起因：用户觉得 DSH 默认那档「太灰了」，对比度被吃掉）。
     浅色比例：悬停 ×0.41、选中 ×0.60、命中段 ×0.90；**暗色是浅色这组再 ×0.9**
     （2026-10-07 用户：「暗色下最高那一档白得犯晕……再降一下，降 10%」）。
     命中段是三档里最高的一档，必须比「行选中」再深一点，否则它在被选中 / 悬停的行里会消失。 */
  --knit-hover-bg:rgba(38,49,72,.024);   /* 官方 5.88% × 0.41 */
  --knit-active-bg:rgba(38,49,72,.061);  /* 官方 10.20% × 0.60 */
  /* 「命中段」那一格要一个**灰底**而不是白描边（2026-10-07 用户裁决，原话是
     「叫它寻一个背景就行了，寻灰背景就行了，不需要在背景填充外面再加一个白色的描边」）。 */
  --knit-chip-bg:rgba(38,49,72,.092);    /* 官方 10.20% × 0.90 */

  display:flex;flex-direction:column;height:100%;min-height:0;
  color:var(--dsw-alias-label-primary,#e8eaed);font-size:13px}
body[data-ds-dark-theme] .knit-root{
  /* 2026-10-07 用户：暗色下列表里最高那一档「白得犯晕」—— 命中段的底原本是**纯白 13%**，
     确实是我们自己拍的数（官方 active 只有 14.12%）。现在三档一律「官方值 × 浅色比例 × 0.9」：
       悬停 7.84% × 0.41 × 0.9 ≈ .028（原 .031）
       选中 14.12% × 0.60 × 0.9 ≈ .076（原 .085）
       命中 14.12% × 0.90 × 0.9 ≈ .114（原 .13 —— 降幅最多，因为那个数本来就是自己拍的）
     α 只保留三位小数，所以是「≈」；三档相对深浅的关系没变。 */
  --knit-hover-bg:rgba(255,255,255,.028);
  --knit-active-bg:rgba(255,255,255,.076);
  --knit-chip-bg:rgba(255,255,255,.114);
}
.knit-head{display:flex;align-items:center;gap:8px;padding:10px 12px 8px;flex:none}
.knit-head .knit-root-path{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;font-size:11px;color:var(--dsw-alias-label-caption,#80868b);
  background:transparent;border:none;padding:0;text-align:left;font-family:inherit;
  cursor:pointer}
.knit-head .knit-root-path:hover{color:var(--dsw-alias-label-primary,#e8eaed);
  text-decoration:underline}
.knit-head .knit-root-path:disabled{cursor:default;text-decoration:none}
.knit-count{font-size:11px;color:var(--dsw-alias-label-caption,#80868b);flex:none}
.knit-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;
  height:28px;padding:0 10px;border-radius:8px;cursor:pointer;
  background:transparent;color:var(--dsw-alias-label-secondary,#9aa0a6);
  border:.5px solid var(--dsw-alias-border-l4,rgba(255,255,255,.08));font-size:12px;
  transition:background .16s ease,color .16s ease}
.knit-btn:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-btn.active{background:var(--knit-active-bg,rgba(255,255,255,.085));
  color:var(--dsw-alias-label-primary,#e8eaed);border-color:var(--dsw-alias-border-l4,rgba(255,255,255,.22))}
/* v0.19「低权重动作」：Source map。
   它**不是**主要操作 —— .map 不参与检索，只是一个「顺手看一眼」的旁路。
   所以去掉边框、压到 caption 色，让「复制 / 全屏 / 本地打开」保持主次分明。
   ⚠️ 不要在这里加 accent 色（类型页签那条守卫也是这个道理）。
   ⚠️ 这段注释在模板串里：**任何反引号都会截断样式表**（AGENTS.md 的老坑）。 */
.knit-btn-quiet{border-color:transparent;color:var(--dsw-alias-label-caption,#80868b);font-size:11px;padding:0 8px}
.knit-btn-quiet:hover{color:var(--dsw-alias-label-secondary,#9aa0a6)}
/* 排序切换与搜索框：v0.18 UI 迭代（md §四~§六）把这两个控件**按输入控件的尺度重做** ——
   圆角 10px / 字号 13px。原来那套 22px 迷你胶囊读起来像「标签」而不是控件，
   与 14px 的页签、15px 的 Usage 标题差了两档，是「审美欠缺」最直观的一处。
   ⚠️ 高度：md 写 36px，2026-10-06 用户看了真机后定成 **28px**（「太高了，不需要这么高」），
      与左边的「使用情况 / 刷新」同高。
   ⚠️ 描边色：用 **--dsw-alias-border-l3**，与 DSH 主区「对话」页签下面那条横线（官方
      .wSkVaW_header 的 border-bottom: .5px solid rgba(0,0,0,.12) = 浅色下的 border-l3）
      同一个 token —— 2026-10-06 用户要求「描边色值改成跟那条横一样」。不用更深的 l4：
      l4（浅色 rgba(0,0,0,.161)）比官方分割线重一档，摆在页签下面像两个输入框框住了内容。
    ⚠️ 描边粗细：**0.5px**（2026-10-06 用户第二轮要求「描边色值修改成 0.5px」）—— 官方那条
       横本身就是 .5px，色值对上而粗细仍写 1px，高分屏上比它粗一倍。三处同粗：.knit-seg
       外框、.knit-seg 内部竖线、.knit-filter。CSS 里统一写 0.5px（与官方 .wSkVaW_header 的 .5px 同值）。
   ⚠️ 选中态只改**底色 + 字重 600**（不是 700），hover 只改底色 —— 不许 scale / translate /
      box-shadow（md §五）。暗色下靠 --knit-active-bg 这个 token，不写死颜色。
   ⚠️ 2026-10-09（v0.21.x 用户规格）/ 2026-10-12（v0.23.1 用户裁决）：这一行是
      **两组 + 一个右对齐容器**，顺序就是控件顺序，别再挪 —— ① 排序「相关 / 最新」（灰底分段控件）
      ② 一条浅灰竖线 ③ 类型「文档 / 代码 / 媒体」（下划线页签，**三档**）
      ④ .knit-bar-right：检索模式小下拉（只在相关档出现）+ 搜索框（贴右、宽度自适应、唯一可伸缩项）。
      那根竖线是**边界**，不是把六个选项连成一个整体：排序与类型是两个互不干扰的条件，
      搜索只过滤当前范围、不重置它们（用户规格 §三.3）。 */
.knit-bar{display:flex;align-items:center;gap:8px;padding:0 12px 8px;flex:none}
/* v0.23（Phase A）：检索模式的两条行 —— 都只在**用户选了混合**时出现，默认词法时一个节点都不产生。
   ① .knit-retnote = 混合没生效时的**事实行**（未配置 / 连不上 / 超时 / 返回不合法 / 没有可用查询文本 /
      宿主版本较旧）。它是说明，不是错误提示，所以用次级文字色、不占卡片、不弹窗。
   ② .knit-semcfg = 「选了混合 + provider 不可用」时**就地**展开的一行最小配置。
      不是 Dashboard、不加滚动容器；三格控件都 flex:0/1 + min-width:0，窄面板先缩输入框。 */
/* 检索模式那两组控件（工具栏第三组 / 配置区的 provider 类型）用**自己的类名**：
   样式与 .knit-seg / .knit-seg-btn **逐字同值**（同一套 token、同一组数值、同一档 0.5px 描边），
   只是它们是**另一个控件** —— 用同一个类名会让「工具栏里恰好两个排序按钮」那类老守卫
   在查询 knit-seg-btn 时把检索模式的按钮也算进去。
   ⚠️ 这段注释里不许出现反引号 —— 整个 CSS 在一个模板串里，一个反引号就会提前截断它。 */
.knit-retseg{display:inline-flex;flex:none;border-radius:10px;overflow:hidden;
  border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-retseg-btn{height:28px;padding:0 15px;cursor:pointer;font-size:13px;font-weight:400;
  border:none;background:transparent;color:var(--dsw-alias-label-secondary,#9aa0a6);
  transition:background .16s ease,color .16s ease}
.knit-retseg-btn + .knit-retseg-btn{border-left:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-retseg-btn:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-retseg-btn.active{background:var(--knit-active-bg,rgba(255,255,255,.085));
  color:var(--dsw-alias-label-primary,#e8eaed);font-weight:600}
.knit-retnote{flex:none;padding:0 12px 8px;font-size:11px;line-height:1.5;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-semcfg{display:flex;align-items:center;gap:8px;padding:0 12px 8px;flex:none;flex-wrap:wrap}
.knit-semcfg-input{flex:1 1 140px;min-width:0;max-width:240px;height:28px;padding:0 12px;border-radius:10px;
  font-size:13px;background:transparent;color:var(--dsw-alias-label-primary,#e8eaed);
  border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-semcfg-note{flex:1 1 100%;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary,#9aa0a6)}
/* 排序组与类型组之间**不再有竖线**（2026-10-12 用户裁决：「最新跟文档之间那条竖线可以去掉」）——
   那根线的节点、类名与 CSS 规则**整体删除**，两组现在只靠 .knit-bar 的 gap 分隔。
   留档：从前那根线取 .knit-seg 外框 / .knit-filter 描边同一个 border-l3（三处一样淡）、
   粗细 1px（0.5px 在高分屏上看不见）、纯装饰 aria-hidden —— 这些理由随它一起作废。 */
.knit-seg{display:inline-flex;flex:none;border-radius:10px;overflow:hidden;
  border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-seg-btn{height:28px;padding:0 15px;cursor:pointer;font-size:13px;font-weight:400;
  border:none;background:transparent;color:var(--dsw-alias-label-secondary,#9aa0a6);
  transition:background .16s ease,color .16s ease}
.knit-seg-btn + .knit-seg-btn{border-left:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-seg-btn:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-seg-btn.active{background:var(--knit-active-bg,rgba(255,255,255,.085));
  color:var(--dsw-alias-label-primary,#e8eaed);font-weight:600}
/* Local scope: Global (workspace scan) vs This session (explicit present records). */
.knit-scope{display:inline-flex;flex:none;border-radius:10px;overflow:hidden;
  border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-scope-btn{height:28px;padding:0 12px;cursor:pointer;font-size:13px;font-weight:400;
  border:none;background:transparent;color:var(--dsw-alias-label-secondary,#9aa0a6);
  transition:background .16s ease,color .16s ease;font-family:inherit}
.knit-scope-btn + .knit-scope-btn{border-left:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-scope-btn:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-scope-btn.active{background:var(--knit-active-bg,rgba(255,255,255,.085));
  color:var(--dsw-alias-label-primary,#e8eaed);font-weight:600}
.knit-scope-btn:focus-visible{outline:2px solid var(--knit-accent);outline-offset:-2px}
/* 搜索框在工具栏**尾部**（用户规格 §二.3：搜索是对当前列表的进一步过滤，放最右符合
   工具栏惯例）。flex-basis 180px + grow ⇒ 常规面板里就是 180–240px 并贴住右边；
   max-width 240px 封顶之后剩下的空间交给 margin-left:auto（否则它会一路长到面板边缘）。
   ⚠️ min-width:0 = 面板窄了**先缩搜索框**；前面两组都 flex:none，永远不被它挤。
   v0.23（2026-10-11 用户裁决）：描边从 input 挪到**外层容器** —— 因为检索模式那个小下拉
   就贴在容器右端（中间一条细左线），两者共用一圈描边才像一个整体控件。
   焦点态挪到 :focus-within（输入框与下拉谁拿到焦点，外框都亮）—— 行为与原来一致。 */
/* v0.23.1：右侧两个控件的**右对齐容器** —— 检索模式在搜索框左边。
   margin-left:auto 从搜索框移交到这里；容器自身可缩（min-width:0），
   里面**只有搜索框**是 flex:1 1 的可伸缩项 ⇒ 窄屏先缩搜索框。
   ⚠️ 这段注释里不许出现反引号 —— 整个 CSS 在一个模板串里。 */
.knit-bar-right{display:flex;align-items:center;gap:8px;margin-left:auto;min-width:0;justify-content:flex-end}
.knit-searchwrap{display:flex;align-items:center;flex:1 1 180px;min-width:0;max-width:240px;
  border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12));border-radius:10px;
  transition:border-color .16s ease}
.knit-searchwrap:focus-within{border-color:var(--knit-accent)}
.knit-filter{flex:1 1 auto;min-width:0;height:28px;padding:0 12px;border:none;border-radius:10px;font-size:13px;
  background:transparent;color:var(--dsw-alias-label-primary,#e8eaed);outline:none}
/* v0.24（2026-10-12 用户裁决 + Demo 参考）：检索方式做成状态行里**可点的状态格**。
   外观（2026-10-12 第三次裁决，用户：「UI 视觉参考命中段那种来修改」）：
   **逐条对齐 .knit-hit（命中段）那套** —— 这是同一份视觉语言的复用，不是新造一个控件：
   · 底 = --knit-chip-bg（三档灰底里最深那档，命中段同源；比行选中那档深一点）；
   · 圆角 6px、内边距 1px 6px、描边一根都没有（与命中段逐字同值）；
   · 字色 = 次级灰，hover / 键盘焦点 → 主文本色 + 下划线（命中段同款提示）；
   · **字号 / 行高 / 字重与命中段逐字同值**（font:inherit + font-size:11px + line-height:15px、
     不设 font-weight ⇒ 跟随所在行）：2026-10-13 用户裁决「字号与背景胶囊修改成命中段一样」。
     ⚠️ 这一格因此比它所在的状态行（10.5px）**大 0.5px** —— 那是有意的：它是这一行里唯一的可点控件，
     与命中段同一档，才让人一眼认出「这两处是同一类东西」。 */
.knit-pipe-method-wrap{position:relative;flex:none}
.knit-pipe-method{display:inline-flex;align-items:center;flex:none;white-space:nowrap;cursor:pointer;
  padding:1px 6px;border:0;outline:none;border-radius:6px;
  background:var(--knit-chip-bg,rgba(255,255,255,.12));
  font:inherit;font-size:11px;line-height:15px;
  color:var(--dsw-alias-label-secondary,#61666b)}
/* 悬停只提亮颜色；**下划线给包文字的那一层**，不给按钮本身 ——
   父级的 text-decoration 会传播到全部子节点、子级又无法取消，
   所以写在按钮上会让箭头 › 也一起被划上（2026-10-13 用户裁决）。 */
.knit-pipe-method:hover,.knit-pipe-method:focus-visible{color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-pipe-method:hover .knit-pipe-method-label,
.knit-pipe-method:focus-visible .knit-pipe-method-label{text-decoration:underline}
.knit-pipe-method[aria-expanded="true"]{color:var(--dsw-alias-label-primary,#e8eaed)}
/* v0.25：Git 变更关联那一格。**与检索方式复用同一份视觉语言**（同 --knit-chip-bg、同圆角 6px、
   同内边距 1px 6px、同字号 11px / 行高 15px），但它是个**二态开关**：没有菜单、没有箭头。
   开态只把字色提到主文本色（属性选择器 aria-pressed=true）—— **不换底色、不用品牌色**，
   与检索方式「展开态」那条规则同一个手法：同一行里同类物，靠字重/字色分层，不靠颜色。
   ⚠️ 尾随的 › 在检索方式那边才画；这一格没有箭头，所以下划线直接给文字层即可。 */
.knit-pipe-changes{display:inline-flex;align-items:center;flex:none;white-space:nowrap;cursor:pointer;
  padding:1px 6px;border:0;outline:none;border-radius:6px;
  background:var(--knit-chip-bg,rgba(255,255,255,.12));
  font:inherit;font-size:11px;line-height:15px;
  color:var(--dsw-alias-label-secondary,#61666b);transition:color .14s ease}
.knit-pipe-changes:hover,.knit-pipe-changes:focus-visible{color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-pipe-changes:hover .knit-pipe-changes-label,
.knit-pipe-changes:focus-visible .knit-pipe-changes-label{text-decoration:underline}
.knit-pipe-changes[aria-pressed="true"]{color:var(--dsw-alias-label-primary,#e8eaed)}
@media (prefers-reduced-motion:reduce){.knit-pipe-changes{transition:none}}
/* 箭头：与「最近读取」行最右端那个 › 同一套视觉语言（同字形），基础态旋转 90° 变成「朝下」。
   ⚠️ 展开态用 **横向翻转 scaleX(-1)**，不是对调角度、也不是 scaleY(-1)（2026-10-13 用户裁决：
      「修改成横向翻转……默认箭头向下，交互展开箭头向上」）。
      · 对调成 rotate(-90deg) ⇒ 箭头在 0.14s 里**原地转 180°**（像风车），读起来是「在转」；
      · **scaleY(-1) 是空操作** —— › 这个字形本来就沿水平轴对称，上下镜像后一模一样，
        矩阵算出来仍是朝下（曾经写错过一次，被用户当场抓到，现在有几何守卫盯着）；
      · scaleX(-1) 才是「同一个字形左右翻个面」：先把 › 镜像成 ‹，再转 90° ⇒ 朝上。
   ⇒ 关=朝下、开=朝上，过程是横向翻转。 */
.knit-pipe-method-go{display:inline-block;margin-left:3px;font-size:12px;line-height:1;
  transform:rotate(90deg);transition:transform .14s ease}
.knit-pipe-method[aria-expanded="true"] .knit-pipe-method-go{transform:rotate(90deg) scaleX(-1)}
@media (prefers-reduced-motion:reduce){.knit-pipe-method-go{transition:none}}
.knit-retmenu{position:absolute;left:0;top:22px;z-index:20;width:272px;padding:6px;text-align:left;
  background:var(--dsw-alias-bg-base,#151517);border:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12));
  border-radius:10px;box-shadow:0 10px 26px rgba(0,0,0,.28)}
/* 菜单里那两个可选项：**沿用命中段那套**（2026-10-12 用户裁决「对，就这样修改」）——
   圆角 6px（命中段同值）、选中态底 = --knit-chip-bg（命中段那档）；
   菜单**面板本身**仍是浮层（bg-base + l3 描边 + 阴影 + 10px 圆角）：浮层必须读起来像浮层，
   把它也压成灰胶囊就没有层级了。 */
.knit-retmenu-item{display:block;width:100%;text-align:left;cursor:pointer;padding:8px 9px;border-radius:6px;
  border:none;background:transparent;color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-retmenu-item:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-retmenu-item.active{background:var(--knit-chip-bg,rgba(255,255,255,.12))}
.knit-retmenu-item strong{display:block;font-size:12.5px;font-weight:600}
.knit-retmenu-item span{display:block;margin-top:3px;font-size:11px;line-height:1.5;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-retmenu-note{margin-top:4px;padding:7px 9px 4px;font-size:11px;line-height:1.5;
  border-top:0.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12));
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-retmenu-cfg{display:block;width:100%;text-align:left;cursor:pointer;padding:7px 9px;border:none;
  border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary,#e8eaed);font-size:12px}
.knit-retmenu-cfg:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-filter::placeholder{color:var(--dsw-alias-label-caption,#80868b)}
/* v0.15「使用情况」→ v0.18「Context Usage Lens」：**列表上方的一块轻量观察层**。
   不是弹窗、不是新页面、不是 Dashboard、不画卡片、不画进度条、不用品牌色。
   它占的是原来「相关性排序」那一行的位置 —— 2026-09-30 用户裁决那一行整个删掉
   （排序方式由「相关 / 最新」那个切换按钮自己表达，再说一遍是重复），
   于是它是类型页签下面、列表上面唯一的一块弱化信息，不是一块新面板。
   ⚠️ 全宽横线一律不画：2026-09-29 用户要求**减少全宽分割线** ——
   「页面上横线一多，读起来就像文件管理表格」。层级由空间与字号建立。
   ⚠️ 它**自己不滚动**：滚动统一交给 .knit-list —— 窄侧栏里滚轮套滚轮很难用。
   ⚠️ 这一条不许加 background / width / 品牌色（有守卫盯着，见 client.test.mjs）。 */
.knit-usage{flex:none;padding:12px 12px 10px;font-size:12px;line-height:1.5;
  color:var(--dsw-alias-label-caption,#80868b)}
/* Lens 标题行：整行可点，展开 / 收起。**「使用情况」开关管统计开不开，
   这一行管「统计开着但看不看细节」—— 两件事**（2026-10-05 规格 §25）。
   v0.18 UI 迭代（2026-10-06，依 '02_方案与 Demo/dsh-knit V0.18 UI 重构开发提示词.md'
   §七 / §四十七 的尺度表）：标题 15px/600（它是这一块的**标题**，不是元信息）、
   Epoch 12px 弱化靠右、**不做成 Badge**（不画底、不画边）。 */
.knit-lens-head{display:flex;align-items:baseline;gap:8px;width:100%;appearance:none;
  border:0;background:none;margin:0;padding:0;font:inherit;cursor:pointer;text-align:left;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-lens-head:hover{color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-lens-head:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-lens-title{flex:none;font-size:15px;font-weight:600;line-height:20px;
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-lens-epoch{flex:none;margin-left:auto;font-size:12px;font-weight:400;line-height:20px;
  color:var(--dsw-alias-label-caption,#80868b)}
/* 摘要行：三件事实，一行。放不下就省略号 —— 绝不换行把列表顶下去。
   12px/18px、与标题 4~6px（md §九 / §十）。 */
.knit-lens-sum{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  margin-top:5px;font-size:12px;line-height:18px}
.knit-lens-sec{margin-top:13px}
.knit-lens-name{margin-bottom:6px;font-size:12px;font-weight:500;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
/* 「当前上下文」这一句是**分节标题**（比层名与行标签高一档，md §十三：13px/500）；
   距摘要行 12~14px 由 .knit-lens-sec 的 margin-top 给。 */
.knit-lens-cap{margin-bottom:6px;font-size:13px;font-weight:500;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
/* 当前上下文 Coverage：三层各「层名 + 已读 ÷ 总数 + 状态点」。
   v0.18 UI 迭代（md §十二~§十九）：三层用 '1fr 1.2fr 1.8fr' 的**网格**（Related 通常
   最多），层名与 'n / m' 落在**同一行**（数值右对齐），状态点是**真的 9px 圆点** ——
   不再是 '○ ●' 字符：字符圆点在不同字体 / 字号下大小不一，正是「不像设计稿」的那一处。
   ⚠️ 不是三张 Card：默认不画底、不画边，只有 hover 时一层很淡的底（md §十三 / §五十一）。
   ⚠️ 分母是这一层当前真实几篇：Primary 不存在时整列不显示（不画 0 / 0 的假层）。 */
.knit-cov{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,1.8fr);
  column-gap:14px;align-items:start;margin:0 -8px}
.knit-cov-col{display:grid;grid-template-columns:1fr auto;column-gap:8px;row-gap:7px;
  align-items:center;appearance:none;border:0;margin:0;padding:6px 8px;
  background:transparent;font:inherit;cursor:pointer;text-align:left;border-radius:10px;
  color:var(--dsw-alias-label-caption,#80868b);transition:background .16s ease}
.knit-cov-col:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-cov-col:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-cov-name{grid-column:1;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;font-size:12px;font-weight:500;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}
/* 状态点：**真 CSS 圆** —— 未读＝空心环（1px 中性边）、已读＝中性填充；'○→●' 只做
   background / border-color 两笔 220ms 过渡，不弹跳、不闪烁。
   ⚠️ 轮询不动数据就不动 className，于是补间不会被重播。
   ⚠️ 只用中性 token：没有绿 / 红 / 黄 / 蓝 —— 读没读过不是「好 / 坏」（PRD §7.3）。
   ⚠️ 与文档行里的 .knit-glyph-mark **同一对 token、同一个直径**：md §二十九 要求
   生命周期那枚空心圆与这里的空心圆「视觉完全一致」。 */
.knit-cov-dots{grid-column:1 / -1;display:flex;flex-wrap:wrap;gap:6px;row-gap:5px;
  min-height:6px;align-items:center}
/* ⚠️ 圆点直径 6px（2026-10-06 用户定：「9px 真圆请改成 6px」）。
   Coverage 与文档行的 glyph 必须**同一个直径、同一对 token**（守卫会比对两处）。 */
.knit-cov-dot{flex:none;display:block;width:6px;height:6px;border-radius:50%;
  border:1px solid var(--dsw-alias-label-caption,#80868b);background:transparent;
  transition:background .22s ease,border-color .22s ease}
.knit-cov-dot.on{background:var(--dsw-alias-label-caption,#80868b);
  border-color:var(--dsw-alias-label-caption,#80868b)}
.knit-cov-num{grid-column:2;text-align:right;font-size:11px;font-weight:400;
  font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-caption,#80868b)}
/* 最近读取：**可点的一行**（文件名 · 相对时间 ›）。整行可点、hover 只改底色。
   v0.18 UI 迭代（md §二十一 / §二十二）：高 38px、左右 10px、圆角 8px、
   文件 12px、时间 11px、箭头 16px。
   ⚠️ 语义仍是「最近一次成功 read」：文案不许写成「当前正在阅读」。 */
.knit-read-row{display:flex;align-items:center;gap:10px;width:100%;appearance:none;
  border:0;background:none;margin:0;padding:0 10px;height:38px;border-radius:8px;font:inherit;
  text-align:left;cursor:pointer;color:var(--dsw-alias-label-primary,#e8eaed);
  transition:background .16s ease}
.knit-read-row:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-read-row:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-read-rel{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;font-size:12px}
.knit-read-time{flex:none;font-size:11px;color:var(--dsw-alias-label-caption,#80868b)}
.knit-read-go{flex:none;font-size:16px;line-height:1;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-lens-empty{opacity:.75}
/* 包外读取：每一行都是**可点对象**（点开预览），但不许加入 Context ——
   V0.18 不做 Context Control，这里是「看一眼」，不是「改上下文」。
   v0.18 UI 迭代（md §三十四~§三十七）：展开后逐行
   '01  docs/…  ×3  已读'（序号 + 路径 + 次数 + 状态），11px、行内不画线。 */
.knit-out-row{display:flex;align-items:center;gap:9px;width:100%;appearance:none;
  border:0;background:none;margin:0;padding:5px 9px 5px 17px;border-radius:8px;font:inherit;
  text-align:left;cursor:pointer;color:var(--dsw-alias-label-caption,#80868b);
  transition:background .16s ease}
.knit-out-row:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-out-row:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-out-num{flex:none;width:18px;text-align:right;font-size:11px;
  font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-caption,#80868b);opacity:.75}
.knit-out-rel{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;font-size:11px}
.knit-out-count{flex:none;font-size:11px;font-variant-numeric:tabular-nums}
/* 行内生命周期 glyph（v0.17 起）：**极小、中性、不抢标题**。点它 = 打开 / 选中这篇。
   v0.18 UI 迭代（md §二十七~§二十九）：四态改成与 Coverage **同一套**圆点语言 ——
   未读＝空心环、已读＝实心、读后已更新＝空心环 + 中心点、修改后已重新读取＝ ↻ 字符。
   两者用同一对 token、同一个 9px 直径，所以「同一套状态语言」不靠自觉。
   ⚠️ 类名不能叫 knit-life-*：byClass 是子串匹配，会和 .knit-life 撞。 */
.knit-glyph{flex:none;display:inline-flex;align-items:center;justify-content:center;
  appearance:none;border:0;background:none;margin:0;padding:0;width:14px;height:18px;
  cursor:pointer;color:var(--dsw-alias-label-caption,#80868b)}
.knit-glyph:hover{color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-glyph:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-glyph-mark{flex:none;display:block;width:6px;height:6px;border-radius:50%;
  border:1px solid var(--dsw-alias-label-caption,#80868b);background:transparent;
  transition:background .22s ease,border-color .22s ease}
.knit-glyph-mark[data-mark="read"]{background:var(--dsw-alias-label-caption,#80868b)}
.knit-glyph-mark[data-mark="updated"]{position:relative}
.knit-glyph-mark[data-mark="updated"]::after{content:'';position:absolute;inset:1.5px;
  border-radius:50%;background:var(--dsw-alias-label-caption,#80868b)}
.knit-glyph-mark[data-mark="reread"]{width:9px;height:9px;border:0;background:transparent;
  font-size:9px;line-height:9px;text-align:center}
/* Coverage 点某一层 → 那一层**短暂高亮**（空间定位，不画横线、不加箭头）。
   1200ms 轻微背景（md §十七原写 500~700ms，2026-10-06 用户看真机后定成 1200ms），
   不许闪红、不许位移。CSS transition 的时长必须与 FLASH_MS 一致，否则会出现「已经取消高亮
   但背景还在慢慢褪」的错帧。 */
.knit-tier{transition:background 1.2s ease}
.knit-tier.flash{background:var(--knit-hover-bg,rgba(255,255,255,.03));border-radius:10px}

/* v0.17 文档生命周期（Document Lifecycle）—— 三条新信息，都只是**事实**。
   ⚠️ 状态是文字，不是徽章：不加底色、不加边框、不用红绿 —— 红绿会把「事实」读成
   「好 / 坏」（PRD §7.3）。永远不抢标题（标题 14px）。
   v0.18 UI 迭代：10.5px → **11px** —— md §四十七 的尺度表里最小一档就是 11px。
   ⚠️ 折叠块沿用 .knit-usage 的弱化灰阶：它们是同一行事实的展开，不是新卡片。
   ⚠️ 这一段**不含反引号**，整段可以直接放在 CSS 模板串里。 */
.knit-life{flex:none;font-size:11px;line-height:1.4;white-space:nowrap;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-usage-more{margin-top:10px}
/* 菜单式展开行（包外读取 / 上下文变化）：整行可点、高 38px、圆角 8px、hover 只改底色；
   左边是标题，右边是「数量 / 最近一次 + ›」，展开后箭头换成 ⌃（md §三十四 / §三十八）。 */
.knit-more-btn{display:flex;align-items:center;gap:10px;width:100%;
  appearance:none;border:0;background:none;margin:0;padding:0 10px;height:38px;
  border-radius:8px;font:inherit;font-size:12px;line-height:1;cursor:pointer;text-align:left;
  color:var(--dsw-alias-label-secondary,#9aa0a6);transition:background .16s ease}
.knit-more-btn:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-more-btn:focus-visible{outline:1px solid var(--knit-accent);outline-offset:1px}
.knit-more-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap}
.knit-more-meta{flex:none;font-size:11px;font-variant-numeric:tabular-nums;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-gap-row,.knit-delta-row{display:flex;gap:9px;align-items:baseline;
  padding:3px 9px 3px 17px;font-size:11px;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-gap-rel,.knit-delta-rel{flex:1 1 auto;min-width:0;overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap}
.knit-delta-head{margin-top:8px;padding:0 9px 0 17px;font-size:11px;font-weight:500;
  color:var(--dsw-alias-label-secondary,#9aa0a6)}


/* ── v0.14 右栏（Context Pack 面板）已整体删除（2026-09-29）────────
   用户裁定：Context Pack 是**数据层**结构（Primary / Supporting / Related），
   不是一个要单独显示的 UI 卡片。右栏与左栏的 Primary / Supporting / Related
   信息重复，「当前任务 / 命中 N 篇 / 证据」的视觉价值也有限，还容易把 Knit
   做成 AI Dashboard ⇒ 界面改成**单栏**，分组直接落在文档列表里。

   随这一栏删掉的东西（**删干净，不留死代码**）：
   .knit-context-layout / .knit-col-list / .knit-context-column（两列网格）、
   @media (max-width:1000px) 的并栏规则、.knit-grip（拖宽把手）、
   .knit-pack*（面板与头部）、.knit-evrow 一整套证据行、
   .knit-solo / .knit-undocked / .knit-snap 三个状态类。
   JS 那边对应的 clampPackW / clampFloatPos / nearRightEdge、拖拽与吸附、
   contextPanel 也一起删了。
   ⚠️ 留着一套永远渲染不出来的样式，下一个人只会以为它还在生效。

   ⚠️ 这段注释里不能出现反引号（整个 CSS 是一个模板串）。 */

.knit-tier{display:block}
.knit-tier + .knit-tier{margin-top:16px}
/* ⚠️ 组与组之间**不再画线**（2026-09-29）：以前是 margin-top:2px + 一条 border-top，
   读起来像表格。现在只有 16px 空间 —— 分组靠间距与组名建立，不靠横线。 */
.knit-tierline{display:flex;align-items:baseline;gap:6px;padding:0 12px 6px;
  font-size:10px;line-height:1.3;color:var(--dsw-alias-label-tertiary,#81858c)}
/* Design §14：层名走「大写 + 字距」这套页签式排版，中文 hint 退到 muted 那一档。
   ⚠️ uppercase 对中文是空操作，所以中文形态仍然是「主要上下文」——
   不为了对齐英文形态去改词典：界面语言该由 i18n 决定，不该由 CSS 决定。
   Design §14 里那个「可选的 5~6px 灰点」**不做** —— Primary 已经有一颗黑点了，
   再加一颗同形状的点会让「层标记」和「主上下文标记」看起来是一回事。 */
.knit-tiername{font-weight:600;font-size:12px;letter-spacing:.01em;
  text-transform:uppercase;color:var(--dsw-alias-label-secondary,#61666b)}
.knit-tierhint{font-weight:400}
/* 「为什么在这里」＋「命中段」：**同一条 metadata 行**（2026-10-07 用户裁决）。
   两条都是「这一行为什么在这里」，分两行会让每一行都变高；用户的原话是
   「这样就会减少文档列表的高度」。命中段在左（本版最该被看见的那一格），
   中间一条 1px 中性竖线分隔 —— 不是虚线、不是分隔带、不加底色。
   ⚠️ 仍然**独占一行**，不并到标题行右侧：那里的省略号会把它截成
   「标题命中当前…」，恰好把要传达的东西吃掉（Design §11 的字段顺序不变）。
   2026-10-08 用户规格：这一行的**右端**现在是操作组（固定 / 排除 / 来源词），
   所以行本身是「左证据 + 右动作」的两段式 —— 左边 flex:1 可截断，右边 flex:none。
   行高不变、也不因为动作出现或隐藏而跳动（隐藏用的是 visibility，位置一直留着）。 */
.knit-subrow{display:flex;flex-wrap:nowrap;align-items:baseline;gap:8px;min-width:0;padding-top:2px}
.knit-subrow-main{flex:1 1 auto;display:flex;flex-wrap:nowrap;align-items:baseline;gap:8px;min-width:0}
.knit-subrow-sep{flex:none;align-self:stretch;width:1px;margin:2px 0;
  background:var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
/* 11px 而不是 10px，因为它承担的是**信息**（可核验的理由），不是装饰标注。 */
.knit-why{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary,#81858c)}
/* v0.20 命中段（需求 §12）：metadata 行里**靠左**那一格，只有行号区间。
   它是个真 button（可 Tab、可回车、可读屏），但**不像按钮**：没有图标、没有描边
   （border:0 + outline:none，选中 / 聚焦都不画环）、没有品牌色 —— §26「只展示可验证信息」，
   行号是事实，不是分数，也不是 AI 判断。
   2026-10-07 用户裁决：**要一个灰底**（"叫它寻一个背景就行了，寻灰背景就行了，不需要在
   背景填充外面再加一个白色的描边"）—— 底用 --knit-chip-bg（比行选中那档深一点，
   免得它在被选中的行里消失），内边距 1px 6px。
   2026-10-07 同一天第二轮：圆角 **6px**（原话「圆角能不能改成一个胶囊……只是说圆角再增加 2 倍」，
   3px 那档「有点硬」；行高 15px + 上下各 1px ⇒ 盒子高 17px，6px 已接近半高，就是胶囊）。
   **描边仍然一根都没有**。
   键盘焦点靠与 hover 同款的下划线提示。 */
.knit-hit{display:block;flex:none;text-align:left;margin:0;padding:1px 6px;border:0;outline:none;
  border-radius:6px;background:var(--knit-chip-bg,rgba(255,255,255,.12));font:inherit;
  font-size:11px;line-height:15px;cursor:pointer;color:var(--dsw-alias-label-secondary,#61666b)}
.knit-hit:hover,.knit-hit:focus-visible{color:var(--dsw-alias-label-primary,#0f1115);text-decoration:underline}
/* ── v0.21 来源词 / 行级证据 / 固定与排除（需求 §6、§8）────────────
   这一层整体是**弱化层**：来源、动作、证据都排在标题与摘要之下，字号 10–11px、
   都是 caption / tertiary 灰。两条纪律：
   ① **来源不是强弱**：检索 / 关系 / 用户固定 三个词**共用一种灰**，靠字区分，
      不做彩色徽标、不做分数（需求 §8：颜色只用来区分来源，不用来表达强弱）；
   ② 证据列表是「点开才有」的第二层，默认一个节点都不渲染（默认视图一个字节都不变）。
   2026-10-08 用户规格（v0.21.x 布局改造）：来源词从标题行搬进证据行右端的操作组，
   成为那一组里的**第三个文字按钮**（固定 → 排除 → 来源词）—— 于是它不能再是
   一枚有底色的胶囊（§3.4：默认根本不显示，出现时就是克制的文字操作）。
   ⚠️ 它仍然是「这一条怎么进来的」这条**事实**：没有图标、没有描边、同一种灰；
      有关系可展开时才是 button（多一个 hover / 焦点的下划线反馈），
      没有证据可展开时就是一个 span：**不装成能点的样子**。 */
.knit-prov{flex:none;margin:0;padding:0 5px;border:0;outline:none;background:transparent;
  border-radius:5px;font:inherit;font-size:11px;line-height:15px;
  color:var(--dsw-alias-label-caption,#80868b)}
button.knit-prov{cursor:pointer}
button.knit-prov:hover,button.knit-prov:focus-visible{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#0f1115)}
/* 证据行右端的操作组：固定 → 排除 → 来源词。
   **默认整组不显示** —— 悬停到这一行、键盘光标在这一行（.cursor 类）、这一行处于
   选中态（.active 类）、或焦点进入这一行（:focus-within）才出现（2026-10-08 用户规格 §3.3）。
   ⚠️ 用 visibility:hidden 而**不是** opacity:0：隐藏时必须同时退出焦点序与命中测试，
      否则「看不见却 Tab 得到 / 点得到」就是骗人的（§3.3 第 4 条）。
   ⚠️ 没有 opacity / visibility 的过渡动画（§3.3 第 6 条：不加悬停动画、发光、装饰）。
   ⚠️ flex:none + visibility ⇒ 出现与隐藏都**不改变行高、不推挤左侧证据**。 */
.knit-rowacts{flex:none;display:flex;align-items:center;gap:2px;visibility:hidden}
.knit-doc:hover .knit-rowacts,.knit-doc.active .knit-rowacts,.knit-doc.cursor .knit-rowacts,
.knit-doc:focus-within .knit-rowacts{visibility:visible}
.knit-act{flex:none;margin:0;padding:0 5px;border:0;outline:none;background:transparent;
  border-radius:5px;font:inherit;font-size:11px;line-height:15px;cursor:pointer;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-act:hover,.knit-act:focus-visible{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#0f1115)}
/* 2026-10-09 用户反馈（真机体验过第一版之后）：① 「固定 / 排除 / 检索 这个字号有点太小了，
   可以跟命中段一样大小」⇒ 10px → **11px / 15px**，与命中段（.knit-hit）同档；
   ② 「悬停的时候那个背景可以再左右各加 4 个像素，热区有点小、有点点不到」⇒
   padding 5px → **9px**，同时用 **-4px 的负外边距**把那 4px 从布局宽度里收回来：
   于是**行宽与三个词之间的视觉间距一点没变**，只有悬停底色与可点区域向左右各长 4px。
   ⚠️ 只作用于证据行右端这一组（恢复那个单独的 .knit-act 不动，它旁边没有兄弟会被挤）。 */
.knit-rowacts .knit-act,.knit-rowacts .knit-prov{padding:0 9px;margin:0 -4px}
/* 「为什么」在**有关系可看**时是一个按钮（点开就是那一行的证据），但看起来必须仍是
   一行灰字：没有图标、没有描边、没有底色，只有 hover 时加下划线 —— 与 .knit-hit
   同一套语言（那是事实，不是操作）。
   ⚠️ 文本**一个字节都没变**（test/client.test.mjs 按 knit-why 取这一行的原文）。 */
button.knit-why{margin:0;padding:0;border:0;outline:none;background:transparent;font:inherit;
  font-size:11px;line-height:17px;text-align:left;cursor:pointer;
  color:var(--dsw-alias-label-tertiary,#81858c)}
button.knit-why:hover,button.knit-why:focus-visible{color:var(--dsw-alias-label-secondary,#61666b);
  text-decoration:underline}
/* 行级证据（需求 §6.2）：默认不渲染，点开才有。每条一行，四个字段都不省略：
   类型 · 方向 · 谁 · 第几行。.knit-relline 用等宽体承接行号（对齐扫读）。 */
.knit-rellist{margin-top:4px;padding:5px 0 0;display:flex;flex-direction:column;gap:2px;
  border-top:.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.12))}
.knit-relrow{display:flex;align-items:baseline;gap:6px;min-width:0;font-size:11px;line-height:16px;
  color:var(--dsw-alias-label-tertiary,#81858c)}
.knit-reltag{flex:none;font-size:10px;padding:0 4px;border-radius:4px;
  background:var(--knit-active-bg,rgba(38,49,72,.061));color:var(--dsw-alias-label-caption,#80868b)}
.knit-relwho{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.knit-relline{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px}
.knit-relopen{flex:none;margin:0;padding:0 4px;border:0;outline:none;background:transparent;
  border-radius:4px;font:inherit;font-size:10px;line-height:15px;cursor:pointer;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-relopen:hover,.knit-relopen:focus-visible{color:var(--dsw-alias-label-primary,#0f1115);
  text-decoration:underline}
.knit-relmore{font-size:10px;line-height:16px;color:var(--dsw-alias-label-caption,#80868b)}
/* 被用户排除的那一行：**单行弱化说明**，空的时候不出现、也不占位（需求 §6.3）。
   它说的是「这一批少了什么」，所以用中性描边而不是警告色 —— 这不是错误，是用户的选择。 */
.knit-excl{flex:none;display:flex;align-items:baseline;gap:6px;margin:0 12px 6px;padding:5px 8px;
  border-radius:6px;font-size:11px;line-height:16px;
  background:var(--knit-hover-bg,rgba(255,255,255,.03));color:var(--dsw-alias-label-caption,#80868b)}
.knit-excl-what{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 检索状态摘要（需求 §6.3；2026-10-09 用户规格重排）：**单行、三组、竖线分组** ——
   收集 79 · 排除 0 · 候选 79  ｜  BM25 词法检索 · 关系 24 条 · 固定 0  ｜  入包 9。
   三组就是阅读顺序：工作区候选 → 检索与调整 → 最终结果。
   ⚠️ 箭头（↓ / →）和「检索 / 排序（BM25 词法）」「关系投影」「固定覆盖」这些内部说法
      **已整体删除** —— 它们把一条**已经完成**的管线画成了流程图（用户原话：箭头「增加理解成本」）。
   ⚠️ 它仍然只是一串计数：没有图标、没有胶囊、没有卡片、没有色块、没有装饰性边框，
      只有灰字 + 中点 + 一根细竖线。
   ⚠️ 中点与竖线都是**文本节点**（不是伪元素、不是边框）：它们跟同一行流排版，
      基线天然对齐，窄面板换行时也不会留下一条贴边的孤线。
   ⚠️ 这段是模板字符串：注释里**不许出现反引号**（AGENTS.md §6.1，踩过三回了）。 */
.knit-pipe{flex:none;display:flex;align-items:baseline;flex-wrap:wrap;gap:4px;
  margin:0 12px 8px;font-size:10.5px;line-height:15px;
  color:var(--dsw-alias-label-caption,#80868b)}
.knit-pipecell{flex:none;white-space:nowrap}
.knit-pipecell.strong{color:var(--dsw-alias-label-secondary,#61666b);font-weight:500}
.knit-pipedot,.knit-pipesep{flex:none;color:var(--dsw-alias-label-caption,#80868b)}
.knit-pipesep{margin:0 3px}
/* 滚动条**不要自己画**：DSH 主题里已有全局样式
   （::-webkit-scrollbar 宽 8px ＋ --dsh-scrollbar-thumb，见 dsh-client-ui-theme）。
   曾经在这里写死 6px 宽 ＋ rgba(255,255,255,.14) 的滑块 —— 白色 14% 在白底上完全隐形，
   用户的原话是「没有一个右侧的滑动条」。删掉即继承主题默认（l1），与侧栏列表一致。
   ⚠️ CSS 注释里不要出现反引号：这段是模板字符串，反引号会把它提前截断。 */
.knit-list{flex:1 1 auto;min-height:0;overflow-y:auto;scrollbar-gutter:stable;padding:8px;display:flex;flex-direction:column;gap:6px;outline:none}
/* 文档列表**没有网格**：永远一个文档一行（2026-09-29 用户拍板，第四版也是最后一版）。
   ⚠️ 这里曾经有 「.knit-multicol.cols-2」 那一档（JS 按可用宽度算列数、再加类），
   连同 「docLayoutFor」 / 「DOC_TRACK_PX」 / 「DOC_SUMMARY_MIN_PX」 / 「.no-sum」 一起删了 ——
   留着一套永远算不出 2 列的代码，下一个人只会以为它还在生效。
   媒体网格不走这里（它有自己的 「.knit-media-grid」 + CSS auto-fill，不受影响）。 */
.knit-list:focus-visible{box-shadow:inset 0 0 0 1px var(--knit-accent)}
/* 列表行＝**两列的 grid**（2026-09-29 用户追加要求：「文档列表序号放在独立最左边，
   其他数据放在右边」）。第一列＝序号那条竖直的轴（.knit-num），第二列＝其余全部数据
   （.knit-body）。用 grid 而不是「有号才插一个元素」，是因为没有号的条目（时间序 /
   筛选结果 /「其他相关文档」）也要和有的条目**左边缘对齐** —— 轨道一直在，
   正文就永远不会因为少一个序号而左移。
   2026-10-01 补：光对齐还不够 —— **混着**才刺眼（整屏没号时没人觉得缺东西）。所以
   这一屏里有号时，没号的行在同一列渲染一个 .knit-gapmark（·）把格子顶住。 */
/* 行的**静止态没有底色**（2026-09-29 用户反馈：「深色模式下，文档列表没有选中，鼠标没有悬停，
   不需要有背景。或者是说，跟深色模式的最底下的背景一样」）。
   ⚠️ 这里以前写的是 bg-layer-1 —— 浅色主题下它和面板底色都是 #fff（根本看不出来），
   **暗色主题下它比 bg-base 亮一档**，于是每一行都像一张浮起来的小卡片，哪怕没选中、没悬停。
   现在静止态直接 transparent，露出宿主侧边栏的底色（.knit-root / .knit-list 都不画底色）；
   ⚠️ 右栏删除后这段注释里提到的 .knit-pack 已经不存在了（2026-09-29），
   hover 与 .active 各有自己的令牌，
   两者都**不该**跟着改成 transparent（那样一屏灰里就认不出选中态了）。
   ⚠️ 2026-09-30 用户反馈：「悬停跟选中，最外层那个描边，我觉得也不需要了，还是有点影响」
   ⇒ 原来那圈 .5px solid transparent（悬停 / 选中时才上色）**整条删掉**。
   padding 各加 .5px 补回那条边框占掉的宽度，行的几何尺寸与改前逐像素一致
   （所以下面这两条 padding 数字是有来历的，不是随手写的小数）。 */
.knit-doc{display:grid;grid-template-columns:22px minmax(0,1fr);column-gap:8px;align-items:start;
  padding:10.5px 11.5px;border-radius:10px;cursor:pointer;
  background:transparent;
  transition:background .18s,transform .18s,opacity .18s}
.knit-doc:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03));transform:translateX(-2px)}
/* 选中（正在预览）＝**只有灰底**（2026-09-30 用户裁决）。
   ⚠️ 这条的上一版是「中性描边 + 灰底」（2026-09-29 裁决，用来取代更早的品牌色描边）。
   用户这次的原话是「文档列表悬停跟选中，最外层那个描边，我觉得也不需要了」⇒
   描边整条删掉，**选中态只剩灰底**。
   ⚠️ 灰底是选中唯一的分层信号，**不许**跟着改成 transparent（一屏灰里就认不出选中了）。
   ⚠️ hover 与选中的区别现在**只**是底色深浅（--knit-hover-bg / --knit-active-bg），
   不再有任何一圈线。 */
.knit-doc.active{background:var(--knit-active-bg,rgba(255,255,255,.085))}
/* .knit-doc.cursor **故意不设样式**：键盘焦点靠「移动即预览」的预览面板表达，
   再加描边会与 .active 的整块背景重复，显得突兀。
   （曾经有一条 「.knit-multicol .knit-doc.cursor」 的中性环，是为多列网格补的 ——
   多列没了，那条也删了。） */
/* ── 列表进出动效的**静态**部分（v0.17，2026-10-03 用户要求）───────────────
   补间本身在 JS 里用 WAAPI 跑（见 client.js 的 DocRow 与 MOTION_* 那段）—— 高度要按
   量出来的自然高度补间，CSS 的 @keyframes 做不到（height:auto 不可插值）。这里只管两件事：
   ① .leaving ＝正在离开的幽灵行：不吃指针事件、内容裁掉；
   ② 系统开了「减弱动态效果」时，连底色过渡一起去掉（进出本来就不播）。 */
.knit-doc.leaving{pointer-events:none;user-select:none;overflow:hidden}
@media (prefers-reduced-motion: reduce){
  .knit-doc{transition:none}
  .knit-cov-dots,.knit-cov-dot{transition:none}
  .knit-tier,.knit-tier.flash{transition:none}
  .knit-cov-col,.knit-read-row,.knit-out-row,.knit-more-btn,.knit-glyph-mark{transition:none}
}
/* 行一＝**标题行**：Primary 点 + 标题 + 相对时间（**时间靠右**）。
   2026-09-29 这一天里这一行改了三次：先是「序号 + 标题 + 时间」，然后
   「时间跟那个置顶的序号可以一行」（序号留下、标题移出去），再后来
   「序号放在独立最左边」（序号也出去、只剩点与时间）；最后用户要求
   「将时间放到标题同行，时间放在右边，然后标题跟时间就可以以序号平行，居中平行」
   ⇒ 标题**回到这一行**，时间从行尾滑到标题右边。
   序号那一列与这一行**垂直居中**：靠 .knit-num 的 line-height 与标题行高对齐
   （见下面 .knit-num 的说明 —— 两处必须同步改）。 */
.knit-row1{display:flex;align-items:center;gap:8px;margin-bottom:5px}
/* v0.14（Design §11 / §13）：**最左边独立一列**的序号（2026-09-29 用户追加要求）。
   序号是「这个包里的第几篇」，不是分数；Primary 只给一个 5px 黑点 ——
   不是星标、不是徽章、不是 AI 图标。「重要来自位置和结构，不来自图标」。
   ⚠️ 深浅主题都要能看见：用文字色令牌，不写死 #242426（暗色下会消失）。
   ⚠️ 没有序号的行**不渲染这个节点**；那一列由 .knit-doc 的 grid 轨道保着
   （时间序 / 筛选结果 /「其他相关文档」照样和有条目的行左边缘对齐）。
   ⚠️ line-height **19.6px 是把序号与标题第一行居中的唯一手段**：
   它＝.knit-title 的 14px × 1.4。格的 align-items:start 让这一列从卡片顶边
   开始排，所以只要这个行盒与标题行盒等高，两个字号不同的文本就自然居中。
   **改 .knit-title 的字号或行高时，这里必须同步改**，否则序号会与标题错开。 */
.knit-num,.knit-gapmark{grid-column:1;font-size:11px;line-height:19.6px;font-variant-numeric:tabular-nums;
  color:var(--dsw-alias-label-caption,#80868b)}
/* 中性占位标记（2026-10-01 用户反馈）：「其他相关文档」那一节没有序号，空着的那一格
   被读成「漏了一个号」（原话：「没有序号以后左边就空了，视觉上比较割裂，就觉得是个 bug 一样」）。
   没号的行就在同一列放一个最轻的 · —— 不冒充序号，也不让轨道断掉。
   ⚠️ 只有**这一屏里有号**时才渲染（时间序 / 平铺列表整屏都没号 ⇒ 一个标记都没有：
   一屏里要么都有、要么都没有；混着才是刺眼的原因）。
   ⚠️ 几何与 .knit-num 共用同一条选择器 —— 这就是「改一处必须改另一处」的执行方式。 */
/* 右边这一列＝其余全部数据（标题行 / 摘要 / 理由）。
   ⚠️ min-width:0 不能省：轨道是 minmax(0,1fr)，但**单元格本身**默认也是按
   min-content 撑的，不写它标题的省略号和摘要的两行截断就不生效（会把行撑宽）。 */
.knit-body{grid-column:2;min-width:0}
.knit-dot{flex:none;width:5px;height:5px;border-radius:50%;
  background:var(--dsw-alias-label-primary,#0f1115)}
/* 时间**在标题右边的行尾**（2026-09-29 用户要求「时间放在右边」）。
   ⚠️ 这条推翻了同一天早先的写法（那时候时间跟在点后面左对齐，理由是
   「元信息行读起来像一句话」）—— 时间现在和标题同一行，左对齐会把标题夹在中间。
   靠 .knit-title 的 flex:1 1 auto 把时间挤到行尾；这里只要 flex:none 不被压扁。 */
.knit-time{flex:none;font-size:11px;color:var(--dsw-alias-label-caption,#80868b)}
/* 标题现在和 Primary 点、时间**同行**（见 .knit-row1 的说明；margin-bottom 移到了那一行）。
   仍是单行省略 —— 列表是扫读用的，想看全标题就预览或打开；折行会让每条卡高度不一，
   「移动到下一项」的位移就没法预期。
   flex:1 1 auto + min-width:0 是**时间能被推到行尾、且长标题在时间之前省略**的前提：
   去掉 min-width:0，标题会把整行撑宽（省略号失效）；去掉 flex-grow，时间会紧贴标题而不是靠右。 */
.knit-title{flex:1 1 auto;min-width:0;font-weight:600;font-size:14px;line-height:1.4;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.knit-sum{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#9aa0a6);
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.knit-sum.empty{font-style:italic;color:var(--dsw-alias-label-caption,#80868b)}
/* ── 列表行里为什么没有路径（2026-09-29） ────────────────────
   这里曾经是「.knit-meta」（相对路径那一行）。用户否掉了它：
   「文档列表中的文档路径，我觉得不需要出现了，因为点开查看文档详情的时候已经有了，
   所以这里是重复的，隐藏掉」。
   ⇒ **删掉，不是 display:none** —— 预览头的面包屑（.knit-preview-path）已经
   始终显示完整路径，重复的那一份没有存在的理由。
   ⚠️ 不要和「多列砍字段」那条教训混起来：**摘要（.knit-sum）仍然任何情况下都不许
   display:none** —— 那条守的是「不许因为排版窄就静默少给信息」，而路径是**重复信息**。
   ⚠️ 另：本文件整份 CSS 在一个模板串里，**注释里不能出现反引号**（会截断模板）——
   这个教训在这里被踩到过一次（就是写上面这段注释的时候）。
/* ── 曾经在这里的一段：2 列时的卡片 ─────────────────────────
   它按「格子窄了」改排版（时间纵向排、标题折两行、摘要按格子宽让位、路径折两行），
   并顺手把 :hover 的 translateX 关掉。
   **2026-09-29 整段删除**：列表不再有第二列，这些规则一条也匹配不到。
   删的时候**没有**把 「transform:none」 留下来 —— 上面的 「.knit-doc:hover」
   仍然保留 「translateX(-2px)」（单列的悬停位移从来没被这些规则影响过）。 */
.knit-msg{padding:24px 16px;text-align:center;font-size:12px;
  color:var(--dsw-alias-label-caption,#80868b);line-height:1.7}
.knit-notice{margin:6px 8px 0;padding:7px 10px;border-radius:7px;font-size:11px;line-height:1.5;
  background:rgba(255,120,120,.12);border:.5px solid rgba(255,120,120,.3);color:#ffb4b4}
.knit-badge{font-size:10px;margin-right:3px}
/* v0.25 媒体收藏：★ 是**状态标记**，所以吃品牌色（与聚焦圈 / 分区「查看全部」同一档）；
   只在**名字行里**占一个字形的位置，不上缩略图、不加底色、不做 hover —— 网格不许长出第二套 chrome。 */
.knit-fav{font-size:10px;margin-right:3px;color:var(--knit-accent)}
/* v0.25：对话里生成的图 —— 标记用**文字**（承担信息：还没存进项目、存进去就消失）。
   字色取次级灰：它不是层级，是来源说明，不该抢过 ★。 */
.knit-conv{font-size:10px;margin-right:3px;color:var(--dsw-alias-label-caption,#80868b)}
/* v0.25 媒体档「悬停看大图」—— 与入口浮窗同一套外框（圆角 / 阴影 / 边框 / 层级）。
   ⚠️ pointer-events:none 是必须的：它只是看一眼，绝不许挡住卡片的点击。
   尺寸由 JS 下发（上限 800，按可用空间收缩），这里只负责「图在盒子里等比铺满」。 */
.knit-shot{position:fixed;z-index:60;display:flex;align-items:center;justify-content:center;
  padding:6px;border-radius:12px;pointer-events:auto;cursor:pointer;
  background:var(--dsw-alias-bg-layer-2,#2c2c2e);
  border:.5px solid var(--dsw-alias-border-l4,rgba(255,255,255,.12));
  box-shadow:0 12px 32px rgba(0,0,0,.32)}
.knit-shot img{display:block;max-width:100%;max-height:100%;border-radius:8px;object-fit:contain}
.knit-shot-hint{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);
  padding:4px 12px;border-radius:999px;font-size:12px;line-height:1.4;white-space:nowrap;
  color:var(--dsw-alias-label-primary-inverted);
  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color)}
.knit-shot:hover .knit-shot-hint{opacity:1}
/* v0.25 媒体档「双击全屏」：整窗遮罩 + 毛玻璃；左侧留 96px 给缩略图带。 */
.knit-lightbox{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:stretch;justify-content:center;
  padding:32px 32px 32px 96px;outline:none;cursor:zoom-out;overflow:hidden;box-sizing:border-box;
  /* ⚠️ 遮罩的 α 是**人眼定的**（与 box-shadow 同一性质，推不出来）；两套值**必须不同**，
     否则「随深色模式变化」就是假话（有守卫）。
     ⚠️ 这两个变量故意**挂在查看器自己身上** —— 它被 portal 到 document.body 之后
     不在 .knit-root 里了，读不到那层的变量（第一版就是这么静默变成透明遮罩的）。 */
  --knit-scrim:rgba(255,255,255,.62);
  /* 评论栏底：面板画布能吃到 .knit-root 的 --knit-active-bg；整屏 portal 里读不到，
     就回落到官方交互令牌。浅色下两者都是可见的灰，不会和纯白画布糊在一起。 */
  --knit-comment-surface:var(--knit-active-bg,var(--dsw-alias-interactive-bg-active));
  background:var(--knit-scrim);backdrop-filter:blur(22px) saturate(1.1);
  -webkit-backdrop-filter:blur(22px) saturate(1.1)}
body[data-ds-dark-theme] .knit-lightbox{--knit-scrim:rgba(18,18,20,.72)}
.knit-lightbox-stage{flex:1 1 auto;min-width:0;min-height:0;height:100%;display:flex;align-items:center;
  justify-content:center;cursor:default;position:relative}
.knit-lightbox-img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;border-radius:10px;cursor:default;
  box-shadow:0 24px 64px rgba(0,0,0,.36);background:var(--dsw-alias-bg-base,#fff)}
/* v0.28：查看器右键菜单（保存到本地）。浮在遮罩之上，坐标用 clientX/Y。 */
/* 通用浮层菜单：查看器右键与媒体卡片右键共用（portal 到 body，坐标是 clientX/Y）。 */
/* 菜单层必须**高于**查看器遮罩（2147483000）：两者同为 fixed 兄弟节点时，
   只靠 portal 挂载先后次序分胜负 —— 次序一变，菜单就落到毛玻璃遮罩后面点不到。 */
.knit-menu-layer{position:fixed;inset:0;z-index:2147483002}
.knit-lightbox-menu,.knit-card-menu{position:fixed;z-index:2147483001;min-width:150px;padding:4px;border-radius:10px;
  background:var(--dsw-alias-bg-base,#fff);border:.5px solid var(--dsw-alias-border-l3,transparent);
  box-shadow:0 10px 28px rgba(0,0,0,.22);cursor:default}
.knit-lightbox-menu-item,.knit-card-menu .knit-menu-item{display:block;width:100%;padding:7px 10px;border:0;border-radius:6px;
  background:transparent;color:var(--dsw-alias-label-primary,#0f1115);font-family:inherit;font-size:12px;
  line-height:1.4;text-align:left;cursor:pointer}
.knit-lightbox-menu-item:hover,.knit-card-menu .knit-menu-item:hover{background:var(--knit-hover-bg,var(--dsw-alias-interactive-bg-hover))}
/* v0.28：整屏的上一张 / 下一张。滚轮翻页已删除（一次滑动会连翻好几张），
   改成**显式点按**。左列缩略图带占 96px，所以 prev 让到它右边。 */
.knit-lightbox-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:2;
  width:40px;height:40px;padding:0;border:0;border-radius:50%;display:flex;align-items:center;
  justify-content:center;font-family:inherit;font-size:22px;line-height:1;cursor:pointer;
  color:var(--dsw-alias-label-primary,#0f1115);background:var(--knit-hover-bg,transparent);opacity:.72}
.knit-lightbox-nav:hover{opacity:1;background:var(--knit-active-bg,var(--dsw-alias-interactive-bg-active))}
.knit-lightbox-nav.prev{left:104px}
.knit-lightbox-nav.next{right:22px}
/* 查看器是全屏 portal 层，面板里的 .knit-notice 压在遮罩后面看不见 ——
   所以在遮罩之内再放一条自己的提示（复制成功 / 失败都要看得见）。 */
.knit-lightbox-notice{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:3;
  max-width:70%;padding:6px 12px;border-radius:8px;pointer-events:none;font-size:12px;line-height:1.4;
  color:var(--dsw-alias-label-primary,#0f1115);background:var(--dsw-alias-bg-base,#fff);
  box-shadow:0 6px 18px rgba(0,0,0,.18)}
.knit-lightbox-tools{position:absolute;top:18px;right:62px;z-index:2;display:flex;align-items:center;gap:6px}
.knit-lightbox-close{position:absolute;top:18px;right:18px;z-index:2;width:34px;height:34px;padding:0;
  display:flex;align-items:center;justify-content:center;border:0;border-radius:10px;
  cursor:pointer;font-family:inherit;font-size:15px;line-height:1;
  color:var(--dsw-alias-label-primary,#0f1115);background:transparent;opacity:.7}
.knit-lightbox-close:hover{opacity:1;background:var(--knit-hover-bg,transparent)}
.knit-lightbox-rail{position:absolute;left:10px;top:50%;z-index:2;transform:translateY(-50%);display:flex;
  flex-direction:column;gap:6px;max-height:88vh;overflow-y:auto;padding:4px;cursor:default}
.knit-lightbox-thumb{flex:none;width:64px;height:64px;padding:0;border:0;border-radius:8px;overflow:hidden;
  cursor:pointer;background:transparent;opacity:.68;transition:opacity .16s ease}
.knit-lightbox-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.knit-lightbox-thumb:hover{opacity:1}
.knit-lightbox-thumb.active{opacity:1;box-shadow:0 0 0 2px var(--knit-accent,var(--dsw-alias-brand-primary-new-colorprimary-new-color))}
@media (prefers-reduced-motion: reduce){.knit-lightbox-thumb{transition:none}}

/* ── v0.26 图内评论 ───────────────────────────────────────────
   pin = 圆点 + 序号（用户 2026-11 选的最轻形态，不做引线标注块）。
   ⚠️ 颜色一律吃 DSH 语义 token（查看器被 portal 到 body，读不到 .knit-root 那层变量）；
   **这里一个硬编码色值都不许出现**，源码守卫 test/comments.test.mjs 会逐条扫本段。
   ⚠️ pin 层 pointer-events:none，只有 pin 与编辑框恢复 auto ——
   否则整块覆盖层会吃掉「点图片以外关闭」与 stage 的落点点击。 */
.knit-lightbox-pins{position:absolute;inset:0;pointer-events:none;z-index:1}
.knit-lightbox-pin{position:absolute;transform:translate(-50%,-50%);width:22px;height:22px;padding:0;
  display:flex;align-items:center;justify-content:center;border:0;border-radius:50%;
  cursor:pointer;pointer-events:auto;font-family:inherit;font-size:11px;font-weight:600;line-height:1;
  color:var(--dsw-alias-label-primary-inverted);
  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color);
  box-shadow:0 0 0 2px var(--dsw-alias-bg-base)}
.knit-lightbox-pin:hover{opacity:.86}
.knit-lightbox-pin.draft{opacity:.55;pointer-events:none}
.knit-lightbox-pin:focus-visible{outline:2px solid var(--dsw-alias-border-l4);outline-offset:2px}
.knit-lightbox-editor{position:absolute;pointer-events:auto;box-sizing:border-box;
  display:flex;flex-direction:column;gap:7px;width:280px;max-width:calc(100vw - 24px);padding:9px;
  border-radius:10px;background:var(--dsw-alias-bg-layer-2);
  border:.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-primary)}
.knit-lightbox-editor-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.knit-lightbox-editor-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}
.knit-lightbox-editor-pos{font-size:11px;color:var(--dsw-alias-label-caption);white-space:nowrap}
.knit-lightbox-editor-input{width:100%;box-sizing:border-box;padding:6px 8px;border-radius:8px;
  border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-base);
  color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12px;line-height:1.5;outline:none}
.knit-lightbox-editor-input:focus{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color)}
.knit-lightbox-editor-foot{display:flex;align-items:center;justify-content:flex-end;gap:6px}
.knit-lightbox-editor-count{margin-right:auto;font-size:11px;color:var(--dsw-alias-label-caption)}
.knit-lightbox-editor-hint{font-size:11px;color:var(--dsw-alias-label-caption);line-height:1.4}
.knit-lightbox-comments{position:fixed;left:50%;bottom:18px;z-index:2;transform:translateX(-50%);box-sizing:border-box;
  width:min(560px,calc(100vw - 160px));display:flex;align-items:flex-end;gap:12px;padding:10px 12px;
  min-height:54px;border-radius:12px;background:var(--knit-comment-surface);
  border:.5px solid var(--dsw-alias-border-l4);
  box-shadow:0 10px 28px var(--dsw-alias-interactive-bg-hover);
  color:var(--dsw-alias-label-primary);cursor:default}
.knit-lightbox-comments-empty{display:flex;flex-direction:column;gap:2px;padding:2px 0}
.knit-lightbox-comments-emptyTitle{font-size:12px;color:var(--dsw-alias-label-secondary)}
.knit-lightbox-comments-emptyHint{font-size:11px;color:var(--dsw-alias-label-caption)}
.knit-lightbox-comments-send{height:30px;padding:0 16px;font-weight:600;
  color:var(--dsw-alias-label-primary-inverted);
  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color);
  border-color:transparent}
.knit-lightbox-comments-send:disabled{color:var(--dsw-alias-label-caption);
  background:var(--dsw-alias-interactive-bg-active);border-color:var(--dsw-alias-border-l4)}
.knit-lightbox-nav{width:30px;height:30px;padding:0;font-size:16px;line-height:1}
.knit-lightbox-dockcount{margin-left:auto;font-size:11px;color:var(--dsw-alias-label-caption);white-space:nowrap}
.knit-lightbox-comments-list{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px;
  max-height:30vh;overflow-y:auto}
.knit-lightbox-comment-row{display:flex;align-items:center;gap:8px;min-width:0}
.knit-lightbox-comment-n{flex:none;font-size:11px;font-weight:600;
  color:var(--dsw-alias-brand-primary-new-colorprimary-new-color)}
.knit-lightbox-comment-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;
  background:transparent;border:0;padding:0;text-align:left;font-family:inherit}
.knit-lightbox-comment-text:hover{color:var(--dsw-alias-label-primary)}
.knit-lightbox-comment-del{flex:none;width:20px;height:20px;padding:0;border:0;border-radius:6px;
  background:transparent;color:var(--dsw-alias-label-caption);cursor:pointer;font-family:inherit;
  font-size:11px;line-height:1}
.knit-lightbox-comment-del:hover{background:var(--dsw-alias-interactive-bg-hover);
  color:var(--dsw-alias-label-primary)}
.knit-lightbox-comments-right{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.knit-lightbox-comments-status{font-size:11px;color:var(--dsw-alias-label-caption);text-align:right}
.knit-lightbox-comments-empty{font-size:12px;color:var(--dsw-alias-label-caption)}
/* v0.26 返工：面板内画布（lightboxDock）—— 与整屏查看器共用同一份 DOM，
   只把「定位 / 底色 / 左右留白 / 评论栏位置」换掉，评论逻辑一行不分叉。
   ⚠️ 会话永远不被盖住：它只是面板里的一个视图，且面板本身就在会话旁边。 */
.knit-canvas{flex:1 1 auto;min-height:0;position:relative;display:flex;
  margin:6px 8px 8px;border-radius:12px;overflow:hidden;
  background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l3)}
.knit-lightbox.docked{position:relative;inset:auto;z-index:auto;width:100%;height:100%;
  padding:8px;display:flex;align-items:stretch;justify-content:center;cursor:default;
  background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:0}
.knit-lightbox.docked .knit-lightbox-tools{top:10px;right:10px;z-index:3}
.knit-lightbox.docked .knit-lightbox-comments{position:absolute;left:10px;right:10px;bottom:10px;
  width:auto;transform:none;max-height:44%}
.knit-lightbox-dockhead{position:absolute;left:12px;top:10px;right:280px;z-index:2;
  display:flex;align-items:baseline;gap:8px;min-width:0;pointer-events:none}
.knit-lightbox-dockname{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.knit-lightbox-dockctx{flex:none;font-size:11px;color:var(--dsw-alias-label-caption);
  max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;text-align:left}

/* ── 列表下方的预览面板 ───────────────────────────────
   要让人一眼看出「这是另一层，不是列表的续行」，靠**结构**而不是底色：
   ① 顶部圆角 + 更强的上边界；② 一层向上的柔影。
   ⚠️ 底色**不再**参与分层（2026-09-20 起一律是纯阅读底色），理由见下面那条注释。
   ⚠️ 也不要再拿 bg-layer-2 来做层级：浅色主题下 bg-layer-1/2/3 解析出来全是 #fff，
      换过去等于没换（实测官方 theme 变量）。 */
/* 预览面板的底色：**一律用纯阅读底色**（浅 #fff / 深 #151517）。
   曾经是「先分层灰、用户一滚正文才过渡到白」，用户 2026-09-20 否掉了：
   「下拉出现详情时背景是灰的，这个交互比较差……把它改成整个都是白」。
   分层不靠底色了 —— 靠上边界 + 顶部圆角 + 向上柔影（下面三件仍然都在）。
   ⚠️ 别只看浅色主题：这里必须走 bg-base，深色下它是 #151517；
   写死 #fff 会在暗色主题里白得刺眼。 */
.knit-preview{position:relative;flex:none;display:flex;flex-direction:column;min-height:0;
  border-top:.5px solid var(--dsw-alias-border-l3,rgba(255,255,255,.14));
  border-top-left-radius:12px;border-top-right-radius:12px;
  background:var(--dsw-alias-bg-base,#fff);
  box-shadow:0 -8px 24px rgba(0,0,0,.06)}
body[data-ds-dark-theme] .knit-preview{box-shadow:0 -8px 24px rgba(0,0,0,.38)}
/* 拖拽把手：**绝对定位、不占布局高度**。
   它原来是一条 11px 的普通 flex 行，把 38px 的头整体往下推 —— 用户看到的就是
   「文档名和那几个按钮偏下」。改成浮在头顶的窄条后，头里的内容才真正上下居中。
   高度取 6px：头里的按钮高 24px、在 37.5px 内容区里居中 → 顶边在 6.75px，
   所以 6px 的把手**不会盖住按钮**（盖住会吃掉点击）。 */
.knit-resize{position:absolute;top:0;left:0;right:0;height:6px;z-index:2;
  cursor:ns-resize;background:transparent;
  display:flex;align-items:center;justify-content:center}
.knit-resize::after{content:'';width:44px;height:3px;border-radius:2px;
  background:var(--dsw-alias-border-l3,rgba(255,255,255,.2));transition:background .15s,width .15s}
.knit-resize:hover::after{background:var(--knit-accent);width:64px}
/* 头对齐官方文档预览面板（.dhJKeW_header）：38px 高，
   里面放路径面包屑而不是标题 —— 正文 H1 已经写了标题，重复只添乱。
   ⚠️ 2026-09-30 用户裁决：官方那条 border-l3 底边**不要** ——
   「查看文档详情被引用，上下那两条横线，细细的横线，我觉得也不需要的」。
   头部与引用条 / 正文之间现在只靠留白分层（配合 .knit-links 同时去掉的那条）。 */
.knit-preview-head{box-sizing:border-box;display:flex;align-items:center;gap:4px;
  height:38px;padding:0 6px 0 12px;flex:none}
/* 路径：**可点** —— 用系统默认应用打开这篇本地文档（阅读时多一个入口）。
   目录一律不展开，只留一个「…/」占位（2026-10-01 用户要求：「前面那一串都用三个点点点表示」，
   头部宽度让给文件名）；文件名不收缩。**完整相对路径不丢** —— 在 .knit-preview-path 的悬停提示里。
   ⚠️ 本段在 CSS 那一个大模板串里：注释里**不能出现反引号**（写 .knit-preview-path 这种
   带反引号的类名会把模板提前截断，客户端半边整个加载失败 —— 2026-10-01 又踩一次）。 */
.knit-preview-path{flex:1 1 auto;min-width:0;display:flex;align-items:center;
  margin-right:6px;font-size:12px;white-space:nowrap;overflow:hidden;
  background:transparent;border:none;padding:0;font-family:inherit;text-align:left;
  color:inherit;cursor:pointer}
.knit-preview-path:disabled{cursor:default}
.knit-preview-path:hover:not(:disabled) .knit-preview-name{text-decoration:underline}
.knit-preview-dir{flex:0 0 auto;color:var(--dsw-alias-label-tertiary,rgba(255,255,255,.4))}
.knit-preview-name{flex:0 0 auto;color:var(--dsw-alias-label-primary,#e8eaed)}
/* 正文区把滚动条提到 l2 —— 与官方文档预览面板同一档（那边的 .body 也覆盖这两个变量）。
   不重写 ::-webkit-scrollbar，只覆盖变量，所以宽度/圆角/悬停都跟 DSH 完全一致。 */
.knit-preview-body{--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);
  flex:1;min-height:0;overflow-y:auto;padding:10px 14px 16px;font-size:12.5px}
.knit-preview-close{flex:none;width:24px;height:24px;border-radius:6px;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;font-size:13px;
  background:transparent;border:none;color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-preview-close:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-raw{margin:0;white-space:pre-wrap;word-break:break-word;font-size:11.5px;line-height:1.6;
  color:var(--dsw-alias-label-secondary,#9aa0a6);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.knit-preview-note{font-size:11px;color:var(--dsw-alias-label-caption,#80868b);padding:2px 0 8px}

/* v0.19：代码行的语言徽章（TS / JS / PY …）。
   刻意**不是**一个胶囊：没有底色、没有边框、没有圆角 —— 它是一条弱注释，
   不是标签墙。字号比标题小两档，颜色用 caption，永远不抢标题。
   窄侧边栏里它 flex:none，压缩的是标题（.knit-title 会省略号收尾）而不是它。 */
.knit-change-badge{margin-left:6px;flex:none;font-size:10px;line-height:16px;padding:0 5px;
  border-radius:4px;background:var(--knit-chip-bg);color:var(--dsw-alias-label-secondary)}
.knit-change-count{display:inline-flex;gap:4px;flex:none;margin-left:6px;font-size:11px;
  font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-caption)}
.knit-change-add{color:var(--dsw-alias-state-success-primary)}
.knit-change-del{color:var(--dsw-alias-label-error)}
.knit-change-binary{color:var(--dsw-alias-label-caption)}
/* v0.26.x 变更档：逐行 diff（只画内容行，不接语法高亮 / 折叠 / 编辑器） */
.knit-diff{display:flex;flex-direction:column;gap:8px;min-height:100%;overflow-x:auto}
.knit-diff-sum{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;font-size:11px;
  color:var(--dsw-alias-label-caption);position:sticky;top:0;z-index:1;padding:2px 0;
  background:var(--dsw-alias-bg-base)}
.knit-diff-file{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-secondary)}
.knit-diff-add{color:var(--dsw-alias-state-success-primary);font-variant-numeric:tabular-nums}
.knit-diff-del{color:var(--dsw-alias-label-error);font-variant-numeric:tabular-nums}
.knit-diff-note{color:var(--dsw-alias-label-caption)}
.knit-diff-body{display:flex;flex-direction:column;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
  font-size:11.5px;line-height:1.7;min-width:max-content;border-radius:6px;overflow:hidden}
/* 行底：用**语义色 + 低透明度覆盖层**，不写死 rgba、也不用 color-mix（AGENTS §6.3）。
   绿 / 红只表达 diff 的增删，不表达好坏；正文仍在最上层。 */
.knit-diff-line{position:relative;display:flex;align-items:baseline;gap:8px;white-space:pre;
  padding:0 8px 0 4px;border-left:2px solid transparent}
.knit-diff-line.add,.knit-diff-line.del{background:var(--knit-hover-bg,var(--dsw-alias-interactive-bg-hover))}
.knit-diff-line.add{border-left-color:var(--dsw-alias-state-success-primary)}
.knit-diff-line.del{border-left-color:var(--dsw-alias-label-error)}
.knit-diff-line.add::before,.knit-diff-line.del::before{content:'';position:absolute;inset:0;
  pointer-events:none;z-index:0}
.knit-diff-line.add::before{background:var(--dsw-alias-state-success-primary);opacity:.13}
.knit-diff-line.del::before{background:var(--dsw-alias-label-error);opacity:.11}
.knit-diff-line > *{position:relative;z-index:1}
.knit-diff-line.hunk{color:var(--dsw-alias-label-caption);background:transparent;
  border-left-color:transparent;margin-top:6px;padding-top:2px;padding-bottom:2px}
.knit-diff-old,.knit-diff-new{flex:none;width:40px;text-align:right;color:var(--dsw-alias-label-caption);
  font-variant-numeric:tabular-nums;user-select:none;font-size:11px}
.knit-diff-line.add .knit-diff-old,.knit-diff-line.add .knit-diff-new{color:var(--dsw-alias-state-success-primary)}
.knit-diff-line.del .knit-diff-old,.knit-diff-line.del .knit-diff-new{color:var(--dsw-alias-label-error)}
.knit-diff-sign{flex:none;width:12px;text-align:center;color:var(--dsw-alias-label-secondary);font-weight:600}
.knit-diff-line.add .knit-diff-sign{color:var(--dsw-alias-state-success-primary)}
.knit-diff-line.del .knit-diff-sign{color:var(--dsw-alias-label-error)}
.knit-diff-text{flex:none;min-width:0;color:var(--dsw-alias-label-primary)}
.knit-lang{flex:none;margin-left:6px;font-size:10px;letter-spacing:.04em;
  text-transform:uppercase;color:var(--dsw-alias-label-caption,#80868b)}

/* ── 代码预览（v0.19）────────────────────────────────────
   轻量：行号栏 + 代码正文。**不做语法高亮、不做折叠、不做 minimap**，
   也没引入 Monaco / CodeMirror —— Knit 不是编辑器（需求 §8 §25）。
   横向滚动只发生在正文那一格（overflow-x:auto + min-width:0），
   行号栏 flex:none 留在左边；纵向滚动仍由外面的 .knit-preview-body 负责，
   所以这里**不开第二个纵向滚动容器**（两个纵向滚动条会互相打架）。 */
.knit-codepane{position:relative;display:flex;align-items:stretch;min-height:100%;
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;line-height:1.6}
/* v0.20 命中区域（需求 §13）：一层**中性灰**横带（不是品牌色、不是荧光笔 —— §6.3
   「用灰阶建立层级」）。绝对定位在代码正文之上、pointer-events:none ⇒ 它不参与
   点击、不参与选中、也不改 DOM 结构（正文仍是**一个**文本节点）。 */
/* v0.20 命中段的高亮横带。2026-10-07 用户裁决：**再浅一半**（原话「背景太深了，
   再减少一半的，这样就让它显点，不用这么明显」）—— 用 opacity:.5 而不是换一个更浅的
   写死色：令牌仍然是同一个中性灰（.knit-doc.active 那块），两个主题自动一致，
   而且不引入新的 --knit-* 变量。 */
.knit-code-hit{position:absolute;left:0;right:0;pointer-events:none;z-index:0;opacity:.5;
  background:var(--knit-active-bg,rgba(255,255,255,.085))}
/* v0.20：Markdown 预览跳到命中段之后，那一块**短暂**亮一下（2026-10-07 用户裁决：
   「文档这边也参考代码块一样……要指定到段落」）。与代码那边是同一个意思、同一档灰，
   只是形状不同：代码是一整条横带，Markdown 只能是「命中的那个块」。
   ⚠️ transition 写在**基础选择器**上（不是 .knit-doc-hit 上）：写进 hit 类的话，
   类一移除 transition 也跟着没了 —— 背景会「啪」地消失（Coverage 那层踩过同一个坑）。
   ⚠️ 时长必须 == FLASH_MS（1200），否则会出现「高亮已取消但底色还在慢慢褪」的错帧。
   这一块**不画边框、不位移、不留状态**，也不进任何列表数据。 */
.knit-md-body :is(p,li,h1,h2,h3,h4,h5,h6,pre,blockquote,table,td,th,dt,dd,summary,figcaption){
  transition:background 1.2s ease;border-radius:6px}
.knit-md-body .knit-doc-hit{background:var(--knit-active-bg,rgba(38,49,72,.061))}
/* ⚠️ 文字必须在横带**之上**：横带是定位元素（z-index:0），会盖住静态兄弟节点。
   所以 position:relative;z-index:1 写进下面两条既有规则里 —— **不新增选择器**：
   test/client.test.mjs 用 .knit-code-src\\{([^}]*)\\} 抓这两条规则，多一条同后缀的
   规则会让它抓到错的那条（真的踩过：守卫报的是 z-index 里没有 overflow-x）。 */
.knit-code-gutter{flex:none;white-space:pre;text-align:right;user-select:none;
  position:relative;z-index:1;
  padding:0 8px 0 2px;color:var(--dsw-alias-label-caption,#80868b);
  border-right:1px solid var(--dsw-alias-border-l3,rgba(255,255,255,.08))}
.knit-code-src{flex:1 1 auto;min-width:0;margin:0;padding:0 0 0 10px;
  position:relative;z-index:1;
  white-space:pre;overflow-x:auto;color:var(--dsw-alias-label-primary,#e8eaed)}

/* ── 引用条（v0.12）────────────────────────────────────
   夹在预览头与正文之间的一层。全用中性令牌：它是「信息」，不是「操作」。
   ⚠️ 2026-09-30 用户裁决：它自己那条 border-l2 底边**删掉** —— 与预览头的底边
   一上一下两条细线把这一小块夹成了独立一截，用户的原话是「有点割裂」。
   现在这一层不画任何横线，收紧的 padding 就是它的边界。
   注意 CSS 里不要写反引号 —— 这段样式是模板字符串，一个反引号就会把它截断。 */
/* v0.25 查找条：与 .knit-links 同一层（夹在头与正文之间，**不参与正文滚动**）。
   输入框直接复用工具栏那套（.knit-searchwrap + .knit-filter）—— 同一份视觉语言，不新造控件；
   这里只把它的最大宽度放开（查找条要占满一行）。
   ⚠️ 注意：本段注释里不许出现反引号 —— 整个 CSS 在一个模板串里。 */
.knit-findbar{flex:none;display:flex;align-items:center;gap:6px;padding:4px 12px 6px}
.knit-findbar .knit-searchwrap{flex:1 1 auto;max-width:none}
.knit-findcount{flex:none;font-size:11px;color:var(--dsw-alias-label-caption,#80868b);
  font-variant-numeric:tabular-nums}
.knit-findnav{flex:none;width:22px;height:22px;border-radius:6px;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center;font-size:12px;
  background:transparent;border:none;color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-findnav:hover:not(:disabled){background:var(--knit-hover-bg,rgba(255,255,255,.03));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-findnav:disabled{opacity:.4;cursor:default}
/* 命中的样式 —— **只有底色**。没有 padding、没有 border、颜色继承 —— 一有内边距就会改变行高与折行，
   而代码预览的命中横带是按「滚动高度 ÷ 行数」算行高的，动了就会错位。
   两级灰阶建立层级（普通命中 = hover 那档，当前命中 = 命中段那档），不引入第二种颜色。 */
mark.knit-find{background:var(--knit-hover-bg,rgba(255,255,255,.03));color:inherit;
  padding:0;border:0;border-radius:2px}
mark.knit-find-current{background:var(--knit-chip-bg)}
.knit-links{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary,#9aa0a6)}
.knit-links-state{padding:5px 12px;color:var(--dsw-alias-label-caption,#80868b)}
.knit-links-head{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;
  padding:5px 12px;background:transparent;border:none;cursor:pointer;text-align:left;
  font:inherit;color:inherit}
.knit-links-head:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-links-arrow{flex:none;width:10px;font-size:9px;opacity:.75}
.knit-links-summary{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.knit-links-note{padding:2px 12px 6px;color:var(--dsw-alias-label-caption,#80868b)}
.knit-links-body{padding:0 12px 8px;max-height:180px;overflow:auto}
.knit-links-group + .knit-links-group{margin-top:6px}
.knit-links-label{font-weight:600;color:var(--dsw-alias-label-caption,#80868b);margin-bottom:2px}
.knit-links-empty{color:var(--dsw-alias-label-caption,#80868b);padding:1px 0}
.knit-links-list{list-style:none;margin:0;padding:0}
.knit-link-row{box-sizing:border-box;display:block;width:100%;text-align:left;padding:2px 4px;
  border:none;background:transparent;border-radius:4px;cursor:pointer;font:inherit;color:inherit}
.knit-link-row:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-link-name{display:block;color:var(--dsw-alias-label-primary,#e8eaed);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.knit-link-path{display:block;font-size:10px;color:var(--dsw-alias-label-caption,#80868b);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ── 类型切换（文档 / 图片与视频 / 全部）────────────── */
/* v0.14（Design §20）：**不再是三个并排的灰底按钮**，改成下划线式页签 ——
   选中的那个用「深色文字 + 2px 深色下划线」表达。
   ⚠️ 2026-09-29 用户裁决：这条**覆盖**了早先那条「选中填充背景灰就可以」。
   当时用户的原话是「选中的时候不用加绿色、蓝色的描边，就跟下面列表一样」——
   诉求是「别用品牌色描边」；现在连灰底也不要了，层级交给下划线，
   依然不许出现 --knit-accent / --knit-accent-fill（Design §8：灰阶分层）。
   ⚠️ 2026-09-30 用户反馈：页签条底下原本还有一条全宽 hairline（border-l1）——
   「最细最淡那条横线」与下面的列表割裂，**删掉**。层级现在只由选中项自己那条
   2px 下划线表达，页签条本身不画线（也不是「下划线悬空」：它画在自己的文字下面）。
   ⚠️ 排序切换（.knit-seg-btn，Design §18）是**另一个控件**，它保持灰底不变。
   ⚠️ 2026-10-09（v0.21.x 用户规格）：这一组从**自己一行**搬进了 .knit-bar，排在排序组
   右边（2026-10-12 起中间**没有竖线了** —— 靠 .knit-bar 的 gap 分开）。于是这里**不再自带左右 12px 内边距**（那是
   .knit-bar 的事，再写一遍就是双重缩进、两组对不齐）。下划线式选中态**保持不变** ——
   用户这次说「选中项用浅色背景或文字强调即可」，下划线 + 主色文字正是「文字强调」，
   而且它覆盖 2026-09-29 那条「不要灰底」的裁决，不要因为并排就退回灰底按钮。 */
.knit-types{display:flex;gap:14px;flex:none}
.knit-type-btn{flex:none;height:30px;padding:0;cursor:pointer;
  border:none;border-bottom:2px solid transparent;background:transparent;
  color:var(--dsw-alias-label-secondary,#9aa0a6);font-family:inherit;font-size:14px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  transition:color .15s,border-color .15s}
.knit-type-btn:hover{color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-type-btn.active{color:var(--dsw-alias-label-primary,#e8eaed);font-weight:600;
  border-bottom-color:var(--dsw-alias-label-primary,#e8eaed)}

/* ── 图片与视频：方形缩略图网格 ─────────────────────
   **列数由浏览器自己数**（用户 2026-09-20 点名的机制，取自 AIGC 资产中心的图片网格）：
   auto-fill + 固定下限 104px —— 面板拖宽约 120px 就多出一列，格子大小基本不变。

   ⚠️ **1fr 是有意写的，不要改成固定轨道**。第一版把上下限都写成 JS 算的「实际格宽」，
   结果列数被**条目数**锁死（条目 >8 个就把格宽压到 64px）：实测 400→1200px 全是 5 列，
   只有格子从 64px 被吹到 224px —— 用户的原话是「它不是真的响应式」。
   改成 minmax(104px, 1fr) 后列数只跟**可用宽度**有关，与有几个媒体无关。

   ⚠️ 但**下限也不能省**：只写 1fr 会让只有一个媒体时那张图撑满整个面板宽度。

   ⚠️ **网格不许设 maxHeight、也不自己滚动**。前两版把高度封在「两行」并给网格加
   overflow-y:auto，真机上第三行只能露出一点点（用户原话：「本来有三行，结果第三行
   只显示了一点点，应该纵向也完整显示」）—— 封顶高度是按「两行」算死的，与面板实际多高无关，
   必然截断。现在有多少行就铺多少行，纵向滚动统一交给 .knit-list（与资产中心一致）。

   fallback 那一行（3 列）是给不认 minmax(变量) 的旧内核用的，必须写在前面。
   --knit-media-cell 由 JS 按当前列数下发，只用于 height 的方形兜底。
   ⚠️ 注释里不要出现反引号 —— 这段是模板字符串，反引号会把它提前截断（见 AGENTS §6.9）。 */
.knit-media-grid{display:grid;gap:${MEDIA_GAP_PX}px;
  --knit-media-label:block;
  --knit-media-track:${MEDIA_TRACK_PX}px;
  --knit-media-cell:120px;
  grid-template-columns:repeat(3,1fr);
  grid-template-columns:repeat(auto-fill,minmax(var(--knit-media-track,104px),1fr));
  padding:8px 12px 16px;align-content:start;min-height:0}
/* 分区里的网格：不留内边距。滚动一律交给 .knit-list，网格自己**不滚** ——
   嵌套滚动会在「全部」里变成滚动陷阱，而且封顶高度必然截断最后一行。 */
.knit-media-card{min-width:0;cursor:pointer;border-radius:10px}
.knit-media-thumbbox{position:relative;width:100%;height:var(--knit-media-cell,auto);aspect-ratio:1/1;
  border-radius:9px;overflow:hidden;
  background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06));
  border:.5px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  transition:border-color .15s,box-shadow .15s}
.knit-media-card:hover .knit-media-thumbbox{border-color:var(--dsw-alias-border-l4,rgba(255,255,255,.22))}
/* 键盘移动 → 只有中性描边。必须排在 .active 之前：键盘光标默认常驻第一项，
   若排在后面会把「正在预览」的品牌色描边盖成灰色，点第一张图就看不到选中态。 */
.knit-media-card.cursor .knit-media-thumbbox{
  border-color:var(--dsw-alias-border-l4,rgba(255,255,255,.22));
  box-shadow:0 0 0 1.5px var(--dsw-alias-interactive-bg-active,rgba(255,255,255,.1))}
/* 正在预览 → 品牌色描边（排在 cursor 之后，确保同时命中时以「选中」为准） */
.knit-media-card.active .knit-media-thumbbox{
  border-color:var(--knit-accent);box-shadow:0 0 0 1.5px var(--knit-accent)}
/* v0.28：小图还没生成时的占位（骨架）。用中性灰阶，不用品牌色 —— 它是等待，不是状态。 */
.knit-thumb-pending{background:var(--knit-active-bg,var(--dsw-alias-interactive-bg-active))}
/* 分批次加载的哨兵：细一行提示，滚到这里就自动追加下一批。 */
.knit-media-more{grid-column:1 / -1;display:flex;align-items:center;justify-content:center;
  min-height:36px;font-size:11px;color:var(--dsw-alias-label-caption,#80868b)}
/* 格子窄到 96px 以下时，文件名与时间会挤成一团 —— 整块让位给缩略图（mediaLayoutFor 的 scaled） */
.knit-media-meta{margin-top:5px;display:var(--knit-media-label,block)}
.knit-media-name{display:flex;align-items:center;gap:3px;font-size:11.5px;line-height:1.3;
  color:var(--dsw-alias-label-primary,#e8eaed);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.knit-media-time{margin-top:1px;padding:0 1px;font-size:10px;color:var(--dsw-alias-label-caption,#80868b)}

/* ── 缩略图本体（图片 / 视频首帧 + 播放三角 + 时长）── */
.knit-thumb{position:absolute;inset:0}
.knit-thumb img,.knit-thumb video{width:100%;height:100%;object-fit:cover;display:block;background:#000}
.knit-thumb-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  color:#fff;pointer-events:none}
.knit-thumb-play svg{width:32%;height:32%;fill:currentColor;opacity:.95;
  filter:drop-shadow(0 1px 4px rgba(0,0,0,.65))}
.knit-thumb-dur{position:absolute;right:5px;bottom:5px;padding:1px 5px;border-radius:5px;
  background:rgba(0,0,0,.7);color:#fff;font-size:10px;line-height:1.5;font-variant-numeric:tabular-nums;
  pointer-events:none}

/* ── 预览面板里的图片 / 视频 ───────────────────────── */
.knit-preview-body.is-media{display:flex;align-items:center;justify-content:center;
  padding:12px;background:rgba(0,0,0,.22)}
.knit-preview-media{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}
video.knit-preview-media{width:100%;background:#000}

/* Knit 图标：走 DSH 的**主文本色令牌**（浅 #0f1115 / 暗 #f9fafb），
   不写死 #000 / #fff —— 令牌自己随主题切，所以**不需要**一条暗色覆盖规则。
   ⚠️ 2026-10-07：暗色那一版原来是写死的 #fff，比 DSH 自己的主文本色还亮
   （官方暗色 #f9fafb），属于「自己创造一套」，已删。 */
.knit-icon{color:var(--dsw-alias-label-primary,#0f1115)}

/* 入口按钮：挂在会话头部右侧与输入框工具行两处 list 座位上 */
/* 悬停偷看浮层：自己画的，不碰框架（所以不会推开右侧栏） */
.knit-peek-anchor{display:inline-flex;position:relative}
.knit-peek{position:fixed;z-index:60;display:flex;flex-direction:column;max-height:60vh;
  padding:5px;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.32);
  background:var(--dsw-alias-bg-layer-2,#2c2c2e);
  border:.5px solid var(--dsw-alias-border-l4,rgba(255,255,255,.12));
  color:var(--dsw-alias-label-primary,#e8eaed)}
.knit-peek-head{display:flex;align-items:center;gap:7px;padding:5px 7px 7px;
  font-size:11px;color:var(--dsw-alias-label-caption,#80868b)}
.knit-peek-list{display:flex;flex-direction:column;gap:1px;min-height:0;overflow-y:auto}
.knit-peek-doc{display:flex;align-items:baseline;gap:8px;width:100%;padding:7px 8px;
  border:none;border-radius:8px;cursor:pointer;text-align:left;font-family:inherit;
  background:transparent;color:inherit}
.knit-peek-doc:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08))}
.knit-peek-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.knit-peek-time{flex:none;font-size:10.5px;color:var(--dsw-alias-label-caption,#80868b)}
.knit-peek .knit-peek-hint{padding:7px;font-size:10.5px;
  color:var(--dsw-alias-label-caption,#80868b)}

.knit-entry{display:inline-flex;align-items:center;justify-content:center;flex:none;
  width:28px;height:28px;padding:0;border:none;border-radius:8px;cursor:pointer;
  background:transparent;color:var(--dsw-alias-label-secondary,#9aa0a6);
  transition:background .15s}
.knit-entry:hover{background:var(--knit-hover-bg,rgba(255,255,255,.03))}
.knit-entry:active{transform:scale(.94)}

/* 全屏阅读：藏掉头部与列表，只留预览 */
.knit-root.fullscreen .knit-head,
.knit-root.fullscreen .knit-bar,
.knit-root.fullscreen .knit-types,
.knit-root.fullscreen .knit-list{display:none}
/* v0.19 修补（2026-10-07 用户反馈）：**使用情况也是列表上方的观察层**，全屏时同样让位。
   这条规则漏了它 ⇒ 开着「使用情况」再点全屏，Lens 仍占掉面板上方约三分之一，
   预览被挤在下面 —— 看起来就像「全屏没生效」。它是 flex:none 的自然高度，
   不是浮层，所以必须显式 display:none，光靠预览 flex:1 抢不回来。 */
.knit-root.fullscreen .knit-usage{display:none}
/* 全屏时预览铺满整个面板：圆角与向上柔影是「浮在列表上」的隐喻，这里没有列表，去掉 */
.knit-root.fullscreen .knit-preview{flex:1 1 auto;max-height:none;
  border-top:none;border-radius:0;box-shadow:none}
`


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

    function makeEntryButton(onOpen) {
      return function KnitEntryButton(props) {
        const [peek, setPeek] = React.useState(null)
        const btnRef = React.useRef(null)
        const showTimer = React.useRef(null)
        const hideTimer = React.useRef(null)

        const seatSessionId = (props && props.sessionId) || ''
        const sidRef = React.useRef(seatSessionId)
        sidRef.current = seatSessionId || currentSessionId()

        const clearTimers = () => {
          if (showTimer.current) { clearTimeout(showTimer.current); showTimer.current = null }
          if (hideTimer.current) { clearTimeout(hideTimer.current); hideTimer.current = null }
        }

        const loadPeek = async () => {
          const sessionId = sidRef.current
          if (!sessionId) {
            setPeek((cur) => (cur ? { ...cur, status: 'ready', docs: [], total: 0 } : cur))
            return
          }
          try {
            const url = `${LIST_API}?sessionId=${encodeURIComponent(sessionId)}&limit=${PEEK_LIMIT}&sort=${readSortPref()}`
            const res = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
            const data = await res.json()
            setPeek((cur) => (cur
              ? { ...cur, status: 'ready', docs: (data && data.docs) || [], total: (data && data.total) || 0 }
              : cur))
          } catch {
            setPeek((cur) => (cur ? { ...cur, status: 'ready', docs: [], total: 0 } : cur))
          }
        }

        const scheduleShow = () => {
          clearTimers()
          showTimer.current = setTimeout(() => {
            const node = btnRef.current
            const rect = node && typeof node.getBoundingClientRect === 'function' ? node.getBoundingClientRect() : null
            setPeek({ rect, status: 'loading', docs: [], total: 0, now: Date.now() })
            loadPeek()
          }, PEEK_SHOW_DELAY)
        }

        const scheduleHide = () => {
          clearTimers()
          hideTimer.current = setTimeout(() => setPeek(null), PEEK_HIDE_DELAY)
        }

        return h('span', {
          className: 'knit-peek-anchor',
          onMouseEnter: scheduleShow,
          onMouseLeave: scheduleHide,
        },
        h('button', {
          ref: btnRef,
          type: 'button',
          className: 'knit-entry',
          title: t('entry.label'),
          'aria-label': t('entry.label'),
          onClick: (event) => {
            if (event && typeof event.preventDefault === 'function') event.preventDefault()
            if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
            clearTimers()
            setPeek(null)
            if (!onOpen()) console.warn('[knit] no sidebar host available — the entry button cannot open the panel')
          },
        }, h(KnitGlyph, { size: 16 })),
        peek ? h(KnitPeek, {
          ...peek,
          now: peek.now || Date.now(),
          onEnter: clearTimers,
          onLeave: scheduleHide,
          onOpenDoc: (doc) => {
            requestPreview(doc)
            clearTimers()
            setPeek(null)
            onOpen()
          },
          onOpenPanel: () => {
            clearTimers()
            setPeek(null)
            onOpen()
          },
        }) : null)
      }
    }


    function OfficialTabBody(tabProps) {
      const sessionId = tabProps && tabProps.sessionId

      const useTabInfo = tabProps && tabProps.useTabInfo
      const tabInfo = typeof useTabInfo === 'function' ? useTabInfo() : null
      const actions = tabInfo && tabInfo.tab ? tabInfo.tab.actions : null

      const visible = !tabInfo || !tabInfo.tab || tabInfo.tab.visible !== false

      const openInTab = React.useCallback((doc) => {
        if (!actions || typeof actions.openResource !== 'function') {
          return t('error.noOpenResource')
        }
        try {
          actions.openResource(sessionFileAddress(sessionId, doc.rel))
          return ''
        } catch (error) {
          return t('error.openFailed', { error: String((error && error.message) || error) })
        }
      }, [actions, sessionId])

      return h(KnitBody, { sessionId, openInTab, visible })
    }

    function BetterSidebarTabBody(bsProps) {
      const sessionId = bsProps && bsProps.scope ? bsProps.scope.sessionId : undefined
      const ctx = bsProps && bsProps.ctx

      const openInTab = React.useCallback((doc) => {
        if (!ctx || typeof ctx.get !== 'function') return t('error.bsNoContext')
        const bs = ctx.get('betterSidebar')
        if (!bs || typeof bs.openTab !== 'function') return t('error.bsNoService')
        if (typeof bs.isTabEnabled === 'function' && !bs.isTabEnabled('editor')) {
          return t('error.bsEditorDisabled')
        }
        try {
          bs.openTab({ type: 'editor', path: doc.path, title: doc.name })
          return ''
        } catch (error) {
          return t('error.openFailed', { error: String((error && error.message) || error) })
        }
      }, [ctx])

      return h(KnitBody, { sessionId, openInTab })
    }


    const KNIT_ICON_PATH = 'M78.73 31.92L78.44 31.53L78.12 31.16L77.79 30.80L77.44 30.45L77.07 30.11L76.69 29.79L76.30 29.48L75.89 29.19L75.46 28.91L75.02 28.64L74.57 28.39L74.10 28.16L73.62 27.94L73.13 27.74L72.62 27.55L72.11 27.38L71.58 27.23L71.04 27.09L70.49 26.97L69.93 26.87L69.36 26.79L68.78 26.72L68.20 26.67L67.60 26.64L67.00 26.63L66.39 26.63L65.78 26.65L65.16 26.70L64.53 26.76L63.90 26.83L63.26 26.93L62.62 27.05L61.98 27.18L61.33 27.33L60.68 27.50L60.03 27.69L59.38 27.90L58.73 28.13L58.08 28.37L57.43 28.64L56.78 28.92L56.13 29.21L55.48 29.53L54.83 29.86L54.19 30.22L53.55 30.58L52.91 30.97L52.28 31.37L51.66 31.79L51.04 32.23L50.42 32.68L49.82 33.14L49.21 33.63L48.62 34.12L48.03 34.64L47.46 35.16L46.89 35.71L46.33 36.26L45.78 36.83L45.23 37.41L44.70 38.01L44.18 38.61L43.68 39.23L43.18 39.86L42.69 40.51M51.45 83.91L51.94 83.83L52.42 83.74L52.90 83.63L53.37 83.49L53.84 83.34L54.31 83.16L54.77 82.97L55.23 82.75L55.68 82.52L56.13 82.26L56.57 81.99L57.01 81.69L57.43 81.38L57.85 81.05L58.26 80.70L58.67 80.33L59.06 79.94L59.45 79.54L59.82 79.12L60.19 78.68L60.54 78.22L60.88 77.75L61.21 77.26L61.54 76.76L61.84 76.24L62.14 75.70L62.42 75.15L62.69 74.59L62.95 74.01L63.19 73.42L63.42 72.82L63.64 72.20L63.84 71.57L64.02 70.93L64.19 70.28L64.35 69.62L64.49 68.95L64.62 68.27L64.73 67.58L64.82 66.88L64.90 66.17L64.96 65.46L65.00 64.74L65.03 64.01L65.04 63.27L65.04 62.54L65.01 61.79L64.98 61.04L64.92 60.29L64.85 59.53L64.76 58.77L64.65 58.01L64.53 57.25L64.39 56.49L64.23 55.72L64.06 54.96L63.87 54.20L63.66 53.43L63.44 52.67L63.20 51.91L62.95 51.16L62.68 50.41L62.39 49.66L62.09 48.91L61.77 48.17M19.85 34.46L19.68 34.91L19.52 35.38L19.39 35.85L19.27 36.33L19.18 36.82L19.10 37.32L19.05 37.82L19.01 38.32L19.00 38.84L19.00 39.35L19.02 39.87L19.07 40.40L19.13 40.92L19.22 41.45L19.32 41.99L19.44 42.52L19.59 43.05L19.75 43.59L19.94 44.13L20.14 44.66L20.37 45.19L20.61 45.73L20.87 46.26L21.16 46.79L21.46 47.31L21.78 47.84L22.12 48.35L22.48 48.87L22.86 49.38L23.25 49.88L23.67 50.38L24.10 50.87L24.55 51.36L25.02 51.84L25.50 52.31L26.00 52.77L26.52 53.23L27.05 53.67L27.60 54.11L28.16 54.53L28.74 54.95L29.33 55.36L29.94 55.75L30.56 56.14L31.20 56.51L31.84 56.87L32.50 57.22L33.17 57.56L33.86 57.88L34.55 58.19L35.26 58.49L35.97 58.78L36.70 59.05L37.43 59.30L38.17 59.54L38.93 59.77L39.68 59.98L40.45 60.18L41.22 60.36L42.00 60.53L42.79 60.68L43.57 60.82L44.37 60.94L45.16 61.04'

    function KnitGlyph({ size, className }) {
      ensureStyle()

      const s = size || 16
      return h('svg', {
        width: s,
        height: s,
        viewBox: '0 0 100 100',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 16.67,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        className: className ? `knit-icon ${className}` : 'knit-icon',
        'aria-hidden': 'true',
        focusable: 'false',
      }, h('path', { d: KNIT_ICON_PATH }))
    }

    function KnitTitle() {
      return h('span', {
        style: { display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0 },
      }, h(KnitGlyph, { size: 16 }), t('type.label'))
    }


    let rootCtx = null

    let pendingPreview = null
    const previewSubscribers = new Set()

    const expandedLinks = new Set()

    function previewKey(sessionId, rel) {
      return `${sessionId || ''}\u0000${rel || ''}`
    }

    function requestPreview(doc) {
      if (!doc || !doc.rel) return
      const target = { rel: doc.rel, title: doc.title || doc.name || doc.rel }
      if (doc.path) target.path = doc.path
      if (doc.kind) target.kind = doc.kind
      if (previewSubscribers.size === 0) {
        pendingPreview = target
        return
      }
      previewSubscribers.forEach((notify) => notify(target))
    }

    function subscribePreview(notify) {
      previewSubscribers.add(notify)
      return () => previewSubscribers.delete(notify)
    }

    async function openLocalPath(path, options = {}) {
      if (!path) return t('error.hostFailed')
      const services = rootCtx && typeof rootCtx.get === 'function' ? rootCtx.get('remote.session') : null
      if (!services || typeof services.openWorkspacePath !== 'function') {
        return t('error.noHostTab')
      }
      const request = options.reveal ? { path, action: 'reveal' } : { path }
      try {
        const result = await services.openWorkspacePath(request)
        if (result && result.ok === false) {
          const detail = result.error && (result.error.message || result.error.code)
          return t('error.openFailed', { error: String(detail || 'unknown') })
        }
        return ''
      } catch (error) {
        return t('error.openFailed', { error: String((error && error.message) || error) })
      }
    }

    module.exports.inject = ['slots', 'locale']
    module.exports.apply = (ctx) => {
      rootCtx = ctx
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-knit: dictionaries')
      t = ctx.locale.bind(NS)

      const EntryButton = makeEntryButton(() => openKnitPanel(ctx))

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'knit:entry',
        order: 40,
        locale: NS,
      }, EntryButton))

      ctx.inject(['sidebarRightTabs'], (srCtx) => {
        const tabs = srCtx.sidebarRightTabs
        if (!tabs || typeof tabs.register !== 'function') {
          console.info('[knit] official right sidebar unavailable — skipping tab registration')
          return
        }

        srCtx.effect(() => tabs.register({
          id: TAB_ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('type.label'),
          guide: [{
            order: 30,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
            icon: KnitGlyph,
          }],
        }), 'dsh-knit: sidebar-right type')

        srCtx.effect(() => srCtx.slots.inject('sidebar.right.pane.tab', () => srCtx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
        }, OfficialTabBody)), 'dsh-knit: sidebar-right body')

        srCtx.effect(() => srCtx.slots.inject('sidebar.right.pane.tab.title', () => srCtx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: TAB_ID,
        }, KnitTitle)), 'dsh-knit: sidebar.right title')

        console.log('[knit] registered on the official right sidebar: kind =', KIND)
      })

      ctx.inject(['betterSidebar'], (bsCtx) => {
        const bs = bsCtx.betterSidebar
        if (!bs || typeof bs.registerTab !== 'function') {
          console.info('[knit] betterSidebar service not present — skipping tab registration')
          return
        }

        bsCtx.effect(() => bs.registerTab({
          id: BS_TAB_ID,
          title: () => t('guide.title'),
          icon: KnitGlyph,
          order: 30,
          single: true,                       // 同类型只开一个
          hidden: true,                       // 别让镜像在官方 guide 里再挂一行（见上）
          component: (props) => h(BetterSidebarTabBody, props),
        }), 'dsh-knit: better-sidebar tab')

        console.log('[knit] registered on dsh-better-sidebar: ', BS_TAB_ID)
      })
    }

    return module.exports
  },
})
