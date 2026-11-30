import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, setOnSessionLost, __resetApiForTests } from './api'

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  })
}

const fail = (p: Promise<unknown>): Promise<ApiError> =>
  p.then(
    () => {
      throw new Error('expected a rejection')
    },
    (e: ApiError) => e,
  )

const unauth = () => json(401, { error: { code: 'UNAUTHENTICATED', message: 'Please sign in' } })

describe('api', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    __resetApiForTests()
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const calls = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => String(url) === `/api${path}`).length

  it('sends cookies and JSON, and parses the response', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { user: { id: '1' } }))
    const out = await api<{ user: { id: string } }>('/me', { method: 'PATCH', body: { locale: 'ar' } })
    expect(out.user.id).toBe('1')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/me')
    expect(init.credentials).toBe('include')
    expect(init.method).toBe('PATCH')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.body).toBe('{"locale":"ar"}')
  })

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValueOnce(json(204))
    await expect(api('/auth/forgot-password', { method: 'POST', body: {} })).resolves.toBeUndefined()
  })

  it('parses the error body into ApiError with code and fields', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { error: { code: 'VALIDATION_FAILED', message: 'Invalid input', fields: { email: 'Enter a valid email address' } } }),
    )
    const err = await fail(api('/auth/signup', { method: 'POST', body: {} }))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(400)
    expect(err.code).toBe('VALIDATION_FAILED')
    expect(err.fields).toEqual({ email: 'Enter a valid email address' })
  })

  it('maps a non-JSON error to HTTP_<status> and a thrown fetch to NETWORK', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>bad gateway</html>', { status: 502 }))
    expect((await fail(api('/me'))).code).toBe('HTTP_502')
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const err = await fail(api('/me'))
    expect(err.code).toBe('NETWORK')
    expect(err.status).toBe(0)
  })

  it('two parallel 401s trigger exactly one refresh and both retry once', async () => {
    let refreshed = false
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/refresh') {
        await new Promise((r) => setTimeout(r, 10))
        refreshed = true
        return json(200, { user: { id: '1' } })
      }
      return refreshed ? json(200, { ok: url }) : unauth()
    })
    const [a, b] = await Promise.all([api<{ ok: string }>('/me'), api<{ ok: string }>('/codes')])
    expect(a.ok).toBe('/api/me')
    expect(b.ok).toBe('/api/codes')
    expect(calls('/auth/refresh')).toBe(1)
    expect(calls('/me')).toBe(2)
    expect(calls('/codes')).toBe(2)
  })

  it('a failed refresh rejects every waiting request once, without looping, and reports the lost session', async () => {
    const lost = vi.fn()
    setOnSessionLost(lost)
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/auth/refresh') {
        await new Promise((r) => setTimeout(r, 5))
        return json(401, { error: { code: 'REFRESH_REUSED', message: 'Your session ended' } })
      }
      return unauth()
    })
    const results = await Promise.allSettled([api('/me'), api('/codes'), api('/styles')])
    for (const r of results) {
      expect(r.status).toBe('rejected')
      expect((r as PromiseRejectedResult).reason.code).toBe('REFRESH_REUSED')
    }
    expect(calls('/auth/refresh')).toBe(1)
    expect(calls('/me')).toBe(1)
    expect(lost).toHaveBeenCalledTimes(1)
  })

  it('a later 401 after a finished refresh starts a new refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(200, { n: 1 }))
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(200, { n: 2 }))
    expect(await api('/me')).toEqual({ n: 1 })
    expect(await api('/me')).toEqual({ n: 2 })
    expect(calls('/auth/refresh')).toBe(2)
  })

  it.each(['/auth/login', '/auth/signup', '/auth/refresh', '/auth/logout'])('%s never triggers a refresh', async (path) => {
    fetchMock.mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'no' } }))
    const err = await fail(api(path, { method: 'POST', body: {} }))
    expect(err.code).toBe('INVALID_CREDENTIALS')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('sends FormData as it is, letting the browser set the multipart boundary', async () => {
    fetchMock.mockResolvedValueOnce(json(200, {}))
    const form = new FormData()
    await api('/uploads', { method: 'POST', body: form })
    expect(fetchMock.mock.calls[0][1].body).toBe(form)
    expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBeUndefined()
  })

  it.each([429, 502])('a refresh answering %i is not a lost session', async (status) => {
    const lost = vi.fn()
    setOnSessionLost(lost)
    fetchMock.mockImplementation(async (url: string) => (url === '/api/auth/refresh' ? json(status, {}) : unauth()))
    expect((await fail(api('/codes'))).status).toBe(status)
    expect(lost).not.toHaveBeenCalled()
  })
})
