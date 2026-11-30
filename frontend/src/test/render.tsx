import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { expect, onTestFinished, vi } from 'vitest'
import App from '../App'
import { __resetApiForTests } from '../lib/api'
import { AuthProvider } from '../lib/auth'
import type { PublicUser } from '../lib/auth'
import { I18nFromAuth } from '../lib/I18nFromAuth'
import { ToastProvider } from '../lib/toast'
import type { Code } from '../lib/codes'

export type Route = (body: unknown) => { status?: number; body?: unknown }

/** Routes are keyed "METHOD /api/path". An unlisted request fails the test with its key. */
export function mockApi(routes: Record<string, Route>): { calls: { key: string; body: unknown }[] } {
  __resetApiForTests()
  const calls: { key: string; body: unknown }[] = []
  const unlisted: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${url}`
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : init.body
    calls.push({ key, body })
    const route = routes[key]
    if (!route) unlisted.push(key)
    const answer = route ? route(body) : { status: 500, body: { error: { code: 'UNLISTED' } } }
    const status = answer.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(answer.body ?? {}), { status })
  })
  onTestFinished(() => expect(unlisted).toEqual([]))
  return { calls }
}

/** Renders <App/> at `url` inside the same providers as main.tsx, with a fresh QueryClient. */
export function renderApp(url: string): { queryClient: QueryClient; unmount: () => void } {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <I18nFromAuth>
          <ToastProvider>
            <MemoryRouter initialEntries={[url]}>
              <App />
            </MemoryRouter>
          </ToastProvider>
        </I18nFromAuth>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return { queryClient, unmount }
}

export function makeUser(patch: Partial<PublicUser> = {}): PublicUser {
  return {
    id: 'u-1',
    email: 'mona@example.com',
    name: 'Mona',
    locale: 'en',
    role: 'user',
    plan: 'trial',
    trialEndsAt: new Date(Date.now() + 10 * 86_400_000).toISOString(),
    emailVerified: true,
    ...patch,
  }
}

export function makeCode(patch: Partial<Code> = {}): Code {
  return {
    id: 'c-1',
    kind: 'hosted',
    type: 'website_dynamic',
    name: 'My link',
    slug: 'abc2345',
    url: 'https://sv.test/s/abc2345',
    content: {},
    style: {},
    isActive: true,
    hideFooter: false,
    page: { data: { url: 'https://a.com' }, theme: { accent: '#2563eb', mode: 'light' } },
    scanCount: 0,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...patch,
  }
}
