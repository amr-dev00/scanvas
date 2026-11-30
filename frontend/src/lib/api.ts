/**
 * One way to talk to the Scanvas API.
 * - Cookies always travel (`credentials: 'include'`).
 * - Errors become ApiError with the server's fixed `code` (translated by the UI) and optional `fields`.
 * - A 401 triggers a refresh. Only one POST /api/auth/refresh is ever in flight: the server rotates the
 *   refresh token on every use and treats a reused token as theft (ending every session), so parallel
 *   requests that got 401 must share the same refresh and retry once after it.
 */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export interface ApiInit {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

const BASE = '/api'
const NO_REFRESH = new Set(['/auth/refresh', '/auth/login', '/auth/signup', '/auth/logout'])

let refreshing: Promise<void> | null = null
let onSessionLost: (() => void) | null = null

export function setOnSessionLost(fn: (() => void) | null): void {
  onSessionLost = fn
}

export function __resetApiForTests(): void {
  refreshing = null
  onSessionLost = null
}

async function send(path: string, init: ApiInit): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: BodyInit | undefined
  if (init.body instanceof FormData) {
    body = init.body
  } else if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.body)
  }
  try {
    return await fetch(`${BASE}${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers,
      body,
      signal: init.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'NETWORK', 'Network error')
  }
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const data = (await res.json()) as { error?: { code?: string; message?: string; fields?: Record<string, string> } }
    if (data?.error?.code) {
      return new ApiError(res.status, data.error.code, data.error.message ?? '', data.error.fields)
    }
  } catch {
    // not JSON (proxy error page, empty body)
  }
  return new ApiError(res.status, `HTTP_${res.status}`, res.statusText || 'Request failed')
}

function refreshOnce(): Promise<void> {
  if (!refreshing) {
    refreshing = (async () => {
      const res = await send('/auth/refresh', { method: 'POST' })
      if (!res.ok) {
        const err = await toError(res)
        // A server error or a rate limit says nothing about the session: signing out would throw away open work.
        if (res.status === 401 || res.status === 403) onSessionLost?.()
        throw err
      }
    })().finally(() => {
      refreshing = null
    })
  }
  return refreshing
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toError(res)
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function api<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  let res = await send(path, init)
  if (res.status === 401 && !NO_REFRESH.has(path)) {
    await refreshOnce()
    res = await send(path, init)
  }
  return parse<T>(res)
}
