// Every backend call goes through here, so failures are never silent.
// The service worker never caches or queues these requests (see vite.config.js).

export const API_URL = (
  import.meta.env.VITE_API_URL || 'https://lifting-app-production.up.railway.app'
).replace(/\/$/, '')

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ kind: 'offline' | 'network' | 'http', status?: number }} info
   */
  constructor(message, { kind, status } = {}) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

// Requests in flight. An app update waits until this is 0 before reloading,
// so a reload can never cut off a save halfway.
let inFlight = 0
const idleWaiters = []

/** Resolves once no API request is in flight. */
export function whenIdle() {
  return inFlight === 0 ? Promise.resolve() : new Promise((resolve) => idleWaiters.push(resolve))
}

export async function api(path, options) {
  inFlight++
  try {
    return await request(path, options)
  } finally {
    inFlight--
    if (inFlight === 0) idleWaiters.splice(0).forEach((resolve) => resolve())
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    throw new ApiError(
      offline ? "You're offline." : "Couldn't reach the server.",
      { kind: offline ? 'offline' : 'network' },
    )
  }

  if (!res.ok) {
    let detail = ''
    try {
      const data = await res.json()
      detail = typeof data?.detail === 'string' ? data.detail : ''
    } catch {
      // response had no JSON body
    }
    throw new ApiError(detail || `Server error (${res.status}).`, { kind: 'http', status: res.status })
  }

  return res.json()
}
