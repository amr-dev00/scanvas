import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '../../lib/auth'
import { I18nProvider } from '../../i18n/i18n'
import { ToastProvider } from '../../lib/toast'
import { __resetApiForTests } from '../../lib/api'
import { saveHandoff } from '../../lib/handoff'
import { defaultDesign } from '../../qr/design'
import Signup from './Signup'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const USER = { id: 'u1', email: 'ana@x.com', name: 'Ana', locale: 'en', role: 'user', plan: 'trial', trialEndsAt: null, emailVerified: false }

function setup(signupResponses: Response[]) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/me' || url === '/api/auth/refresh') return json(401, { error: { code: 'UNAUTHENTICATED', message: 'Please sign in' } })
    if (url === '/api/auth/signup') return signupResponses.shift() ?? json(500, {})
    return json(404, {})
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider>
        <I18nProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/signup?next=hosted']}>
              <Routes>
                <Route path="/signup" element={<Signup />} />
                <Route path="/app" element={<p>DASHBOARD</p>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </I18nProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return fetchMock
}

async function fill() {
  await userEvent.type(screen.getByLabelText('Your name'), 'Ana')
  await userEvent.type(screen.getByLabelText('Email'), 'ana@x')
  await userEvent.type(screen.getByLabelText('Password'), 'short')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Signup', () => {
  beforeEach(() => __resetApiForTests())
  afterEach(() => vi.unstubAllGlobals())

  it('shows server field errors next to the matching inputs, announced, without a toast', async () => {
    setup([
      json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Invalid input',
          fields: { email: 'Enter a valid email address', password: 'Password must be at least 8 characters' },
        },
      }),
    ])
    await fill()
    const email = screen.getByLabelText('Email')
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(email).toHaveAccessibleDescription(/Enter a valid email address\./)
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/Use 8 to 128 characters\./)
    expect(screen.getByLabelText('Your name')).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('alert')).toBeNull()
    await waitFor(() => expect(email).toHaveFocus())
  })

  it('shows a non-field error such as EMAIL_TAKEN as a toast', async () => {
    setup([json(409, { error: { code: 'EMAIL_TAKEN', message: 'This email is already registered' } })])
    await fill()
    expect(await screen.findByRole('alert')).toHaveTextContent('This email is already registered. Sign in instead.')
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
  })

  it('keeps the generator hand-off and lands on the dashboard after signing up', async () => {
    saveHandoff({ type: 'website', content: { url: 'yourshop.com' }, design: defaultDesign })
    const fetchMock = setup([json(201, { user: USER })])
    expect(screen.getByText('Your code is saved for after you sign up.')).toBeInTheDocument()
    await fill()
    expect(await screen.findByText('DASHBOARD')).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([u]) => u === '/api/auth/signup') as unknown as [string, RequestInit]
    expect(JSON.parse(String(call[1].body))).toEqual({ name: 'Ana', email: 'ana@x', password: 'short', locale: 'en' })
    expect(sessionStorage.getItem('sv.handoff')).not.toBeNull()
  })
})
