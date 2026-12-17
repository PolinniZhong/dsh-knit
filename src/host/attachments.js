/**
 * **对话里「工具产出」的图**（v0.25）。
 *
 * 为什么要这个模块：在对话里生成的图**不在工作区里** —— 它们落在 DSH 的附件库
 * `<dsh home>/attachments/v1/objects/<前两位>/<sha256>`，而 Knit 的扫描只能看会话工作区内，
 * 所以那些图在媒体档里一个都看不到。
 *
 * 为了看到它们，这个模块只走一条**窄路**（与 L1 §6.9 / `SECURITY.md` 同一条纪律）：
 *
 * 1. **列表从事件来，不从盘来** —— 会话事件里本来就带着完整元数据
 *    （`attachmentId: sha256:…` / `mediaType` / `width` / `height` / `bytes` / `name`），
 *    所以「本会话有哪些图」**零 I/O**。
 * 2. **只认 `tool/result` 里的图** —— 那是工具产出的（模型生成的）；用户自己贴的图走
 *    `user/message` / `agent/inbox/spliced`，**默认不进媒体档**（隐私更保守）。
 * 3. **字节只按 sha256 读** —— 路由不接受任何路径，只接受 `sha256:<64 hex>`；
 *    而且**只有本会话出现过**的 id 才允许读（跨会话一律 404）。
 * 4. **去重不扫全库** —— 附件 id 就是内容的 sha256，所以「工作区里已经有了吗」只要拿
 *    **大小相同**的候选文件算哈希即可（候选来自扫描结果里现成的 `size`，零额外 stat）。
 *
 * 纯函数与 I/O 分离：`attachmentsFromEvent` / `dropSaved` / `objectPath` 都能用假件真断言，
 * 真正读盘只在 `readAttachment` 一处。
 */

import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const ATTACHMENT_ID_RE = /^sha256:([0-9a-f]{64})$/

const MAX_ATTACHMENTS_PER_SESSION = 200
const MAX_TRACKED_SESSIONS = 24
export const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024

const MEDIA_RE = /^(image|video)\/[a-z0-9][a-z0-9.+-]*$/i

export function isAttachmentId(value) {
  return ATTACHMENT_ID_RE.test(String(value == null ? '' : value))
}

export function attachmentHex(value) {
  const m = ATTACHMENT_ID_RE.exec(String(value == null ? '' : value))
  return m ? m[1] : ''
}

export function attachmentsRoot(env = process.env) {
  const home = env && typeof env.DSH_HOME === 'string' && env.DSH_HOME ? env.DSH_HOME : join(homedir(), '.dsh')
  return join(home, 'attachments', 'v1', 'objects')
}

export function objectPath(root, id) {
  const hex = attachmentHex(id)
  if (!hex || typeof root !== 'string' || !root) return ''
  return join(root, hex.slice(0, 2), hex)
}

export function attachmentsFromEvent(event) {
  if (!event || event.type !== 'tool/result') return []
  const data = event.data && typeof event.data === 'object' ? event.data : {}
  const message = data.message && typeof data.message === 'object' ? data.message : {}
  const content = Array.isArray(message.content) ? message.content : []
  const out = []
  for (const part of content) {
    if (!part || typeof part !== 'object') continue
    if (part.type !== 'image' && part.type !== 'video') continue
    const meta = part.attachment
    if (!meta || typeof meta !== 'object') continue
    const id = typeof meta.attachmentId === 'string' ? meta.attachmentId : ''
    if (!isAttachmentId(id)) continue
    const mediaType = typeof meta.mediaType === 'string' ? meta.mediaType : ''
    if (!MEDIA_RE.test(mediaType)) continue
    const bytes = Number.isFinite(meta.bytes) ? meta.bytes : 0
    if (!(bytes > 0) || bytes > MAX_ATTACHMENT_BYTES) continue
    const kind = mediaType.toLowerCase().indexOf('video/') === 0 ? 'video' : 'image'
    const name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : `attachment-${attachmentHex(id).slice(0, 8)}`
    out.push({
      id,
      name,
      mediaType: mediaType.toLowerCase(),
      kind,
      width: Number.isFinite(meta.width) ? meta.width : 0,
      height: Number.isFinite(meta.height) ? meta.height : 0,
      bytes,
      at: Number.isFinite(event.time) ? event.time : 0,
    })
  }
  return out
}

export function createAttachmentStore(options = {}) {
  const maxSessions = Number.isFinite(options.maxSessions) ? options.maxSessions : MAX_TRACKED_SESSIONS
  const maxPerSession = Number.isFinite(options.maxPerSession) ? options.maxPerSession : MAX_ATTACHMENTS_PER_SESSION
  const bySession = new Map()

  const touch = (sessionId) => {
    let bag = bySession.get(sessionId)
    if (!bag) {
      bag = new Map()
      bySession.set(sessionId, bag)
    } else {
      bySession.delete(sessionId)
      bySession.set(sessionId, bag)
    }
    return bag
  }

  return {
    note(sessionId, event) {
      if (typeof sessionId !== 'string' || !sessionId) return 0
      const items = attachmentsFromEvent(event)
      if (!items.length) return 0
      const bag = touch(sessionId)
      for (const item of items) bag.set(item.id, item)
      while (bag.size > maxPerSession) bag.delete(bag.keys().next().value)
      while (bySession.size > maxSessions) bySession.delete(bySession.keys().next().value)
      return items.length
    },
    list(sessionId) {
      const bag = bySession.get(sessionId)
      return bag ? [...bag.values()] : []
    },
    get(sessionId, id) {
      const bag = bySession.get(sessionId)
      return bag ? bag.get(id) : undefined
    },
    has(sessionId, id) {
      return Boolean(this.get(sessionId, id))
    },
    reset() {
      bySession.clear()
    },
    get size() {
      return bySession.size
    },
  }
}

export async function dropSaved(items, io = {}) {
  const list = Array.isArray(items) ? items : []
  if (!list.length) return []
  const candidates = Array.isArray(io.candidates) ? io.candidates : []
  const sha256Of = io.sha256Of
  if (!candidates.length || typeof sha256Of !== 'function') return list.slice()
  const sizes = new Set(list.map((item) => item.bytes))
  const suspects = candidates.filter((c) => c && sizes.has(c.bytes))
  if (!suspects.length) return list.slice()
  const saved = new Set()
  for (const candidate of suspects) {
    let hex = ''
    try { hex = await sha256Of(candidate.rel) } catch { hex = '' }
    if (hex) saved.add(hex)
  }
  return list.filter((item) => !saved.has(attachmentHex(item.id)))
}
