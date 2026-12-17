import assert from 'node:assert/strict'
import http from 'node:http'

import { apply } from '../src/host/index.js'

export async function startKnitServer(options = {}) {
  const { root } = options
  const session = options.session
  const sessionId = options.sessionId || 's'
  if (!root) throw new Error('startKnitServer 需要 root')
  let handler = null
  const listeners = new Map()
  const fakeSession = {
    ...(session || {}),
    id: sessionId,
    header: { cwd: root, id: sessionId, ...((session && session.header) || {}) },
  }
  const provided = {
    webServer: {
      register({ handler: h }) { handler = h; return () => {} },
    },
    sessions: { get: () => fakeSession },
    effect(fn) { fn() },
  }
  apply({
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, [])
      listeners.get(name).push(fn)
      return () => {}
    },
    inject(deps, cb) {
      if (!deps.every((dep) => dep in provided)) return
      cb(provided)
    },
  })
  assert.ok(handler, 'apply 应注册路由 handler')
  assert.equal((listeners.get('session/event') || []).length, 1, 'apply 应恰好订阅一次 session/event')
  const emit = (event) => {
    for (const fn of listeners.get('session/event') || []) fn(fakeSession, event)
  }

  const server = http.createServer((req, res) => handler(req, res))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/knit`
  const close = () => new Promise((resolve) => server.close(resolve))
  return { base, close, emit }
}

