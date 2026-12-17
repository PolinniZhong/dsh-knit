/**
 * Knit · **文件分类层**（v0.19）
 *
 * ## 为什么要有这一层
 *
 * v0.18 之前，「这个文件 Knit 管不管」只由一个 `kindOfName(name)` 回答：
 * `md` / `image` / `video`，其余一律丢掉。v0.19 要把代码纳入检索，如果继续在
 * scanner、retrieval、preview、UI 里各写一段 `if (ext === '.js')`，同一个判断会散成
 * 四五份互相漂移的副本 —— 加一个扩展名要改四个地方，漏一个就是一个静默的 bug。
 *
 * 所以判断收拢到这里：**`classifyFile(name)` 是唯一的事实来源。**
 * 其余模块只消费它的结果，不再看扩展名。
 *
 * ## 返回的不是一个字符串，而是一组「这个文件能用来做什么」
 *
 * 三个布尔位是这一层的核心，它们回答的是三个**互相独立**的问题：
 *
 * - `searchable`  —— 能不能进 BM25 语料（能不能被任务检索到）
 * - `contextual`  —— 能不能成为 Context Pack 候选（Primary / Supporting / Related）
 * - `previewable` —— Knit 面板能不能内联预览它
 *
 * 三者**不等价**，`.map` 就是那个把它们撕开的例子：
 * 它是文本（`previewable`）、但它不是上下文（`searchable:false, contextual:false`）。
 * 把这三件事压成一个「类型」字段，`.map` 这种边界就只能靠特判活下去。
 *
 * ## 边界（v0.19 需求 §5 §6 §7）
 *
 * - 代码白名单**严格限定**第一批高频 AI Coding 扩展名；`.go` / `.rs` / `.java` ...
 *   这一版明确不支持（返回 `ignored`），不是遗漏，是范围控制。
 * - `.map` / `.min.js` / `.bundle.js` / `.generated.js` / `.gen.js` / `*.lock`
 *   归为 `generated`：**能预览，但不进检索、不进上下文、不进列表**。
 * - 未知扩展名归为 `ignored`：Knit 不管它（不做 plain-text 兜底 —— `/knit/api/doc`
 *   是按路径读文件的接口，兜底等于把「读工作区里任意文件」的口子重新打开）。
 *
 * 这一层是**纯函数、零 I/O、零依赖**：给一个文件名，立刻得到一个答案。
 */

export const KIND_DOCUMENT = 'md'
export const KIND_CODE = 'code'
export const KIND_IMAGE = 'image'
export const KIND_VIDEO = 'video'
export const KIND_GENERATED = 'generated'
export const KIND_IGNORED = 'ignored'

export const IMAGE_TYPES = new Map([
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['gif', 'image/gif'],
  ['webp', 'image/webp'],
  ['avif', 'image/avif'],
  ['bmp', 'image/bmp'],
  ['ico', 'image/x-icon'],
  ['svg', 'image/svg+xml'],
])

export const VIDEO_TYPES = new Map([
  ['mp4', 'video/mp4'],
  ['m4v', 'video/mp4'],
  ['webm', 'video/webm'],
  ['mov', 'video/quicktime'],
  ['ogv', 'video/ogg'],
])

export const CODE_LANGUAGES = new Map([
  ['js', 'javascript'],
  ['mjs', 'javascript'],
  ['cjs', 'javascript'],
  ['ts', 'typescript'],
  ['tsx', 'tsx'],
  ['jsx', 'jsx'],
  ['py', 'python'],
  ['json', 'json'],
  ['html', 'html'],
  ['htm', 'html'],
  ['css', 'css'],
  ['scss', 'scss'],
  ['yaml', 'yaml'],
  ['yml', 'yaml'],
  ['sh', 'shell'],
  ['bash', 'shell'],
  ['zsh', 'shell'],
])

export const UNSUPPORTED_CODE_EXTENSIONS = new Set([
  'go', 'rs', 'java', 'kt', 'c', 'cpp', 'h', 'hpp', 'cs', 'php', 'rb', 'swift', 'sql',
])

const LOCK_FILES = new Set([
  'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'pnpm-lock.yml',
  'bun.lockb', 'bun.lock', 'composer.lock', 'cargo.lock', 'gemfile.lock', 'poetry.lock',
  'pipfile.lock',
])

const MINIFIED_RE = /\.min\.(?:js|cjs|mjs|css)$/
const BUNDLE_RE = /\.bundle\.(?:js|cjs|mjs)$/
const GENERATED_RE = /\.(?:generated|gen)\.(?:js|cjs|mjs|ts|tsx|jsx|css)$/

function baseName(name) {
  const text = String(name == null ? '' : name)
  const cut = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
  return cut >= 0 ? text.slice(cut + 1) : text
}

function extName(base) {
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

function record(kind, language, flags) {
  return {
    kind,
    language: language || null,
    previewable: flags.previewable !== false,
    searchable: flags.searchable === true,
    contextual: flags.contextual === true,
    generated: flags.generated === true,
    sourceMap: flags.sourceMap === true,
  }
}

function generated(language, sourceMap = false) {
  return record(KIND_GENERATED, language, {
    previewable: true, searchable: false, contextual: false, generated: true, sourceMap,
  })
}

export function classifyFile(name) {
  const base = baseName(name).toLowerCase()
  const ext = extName(base)

  if (ext === 'map') return generated(null, true)
  if (ext === 'lock' || LOCK_FILES.has(base)) return generated(null)
  if (MINIFIED_RE.test(base) || BUNDLE_RE.test(base) || GENERATED_RE.test(base)) {
    return generated(CODE_LANGUAGES.get(ext) || null)
  }

  if (ext === 'md') {
    return record(KIND_DOCUMENT, 'markdown', {
      previewable: true, searchable: true, contextual: true,
    })
  }

  const language = CODE_LANGUAGES.get(ext)
  if (language) {
    return record(KIND_CODE, language, {
      previewable: true, searchable: true, contextual: true,
    })
  }

  if (IMAGE_TYPES.has(ext)) {
    return record(KIND_IMAGE, null, { previewable: true, searchable: false, contextual: false })
  }
  if (VIDEO_TYPES.has(ext)) {
    return record(KIND_VIDEO, null, { previewable: true, searchable: false, contextual: false })
  }

  return record(KIND_IGNORED, null, { previewable: false, searchable: false, contextual: false })
}

export function isContextKind(kind) {
  return kind === KIND_DOCUMENT || kind === KIND_CODE
}

export function isPreviewKind(kind) {
  return kind === KIND_DOCUMENT || kind === KIND_CODE || kind === KIND_GENERATED
}
