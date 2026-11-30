/** Findings of the whole-branch review of Plan 4. */
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ME_KEY } from '../lib/auth'
import { keys } from '../lib/codes'
import { peekHandoff, saveHandoff, takeHandoff } from '../lib/handoff'
import { defaultDesign } from '../qr/design'
import { makeCode, makeUser, mockApi, renderApp } from '../test/render'

vi.mock('../generator/LatticePanel', () => ({ LatticePanel: () => <output /> }))

const pending = { type: 'website', content: { url: 'a.com' }, design: defaultDesign } as const

const base = (user = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes: [] } }),
})

it('keeps the person signed in, and their typing, when checking the session fails', async () => {
  let down = false
  const routes = base()
  mockApi({
    ...routes,
    'GET /api/me': () => (down ? { status: 502, body: {} } : routes['GET /api/me']()),
  })
  const { queryClient } = renderApp('/app/new/text')
  await userEvent.type(await screen.findByLabelText('Text'), 'half typed')
  down = true
  await act(() => queryClient.invalidateQueries({ queryKey: ME_KEY }))
  // React Query tells the screen on the next tick.
  await act(() => new Promise((done) => setTimeout(done, 50)))
  expect(screen.getByLabelText('Text')).toHaveValue('half typed')
  expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull()
})

it('lets nothing be typed into a new code while it is being created, because it would be thrown away', async () => {
  const saved = makeCode({ id: 'n1', name: 'Text', kind: 'static', type: 'text', url: null, slug: null, page: null, content: { text: 'hi' } })
  mockApi({
    ...base(),
    'POST /api/codes': () => ({ status: 201, body: { code: saved } }),
    'GET /api/codes/n1': () => ({ body: { code: saved } }),
  })
  let release!: () => void
  const gate = new Promise<void>((done) => (release = done))
  const plain = globalThis.fetch
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST' && url === '/api/codes') await gate
    return plain(url, init)
  })
  renderApp('/app/new/text')
  await userEvent.type(await screen.findByLabelText('Text'), 'hi')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByLabelText('Text')).toBeDisabled()
  expect(screen.getByLabelText('Name')).toBeDisabled()
  release()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download free' })).toHaveAttribute('aria-disabled', 'false'))
  expect(screen.getByLabelText('Text')).toBeEnabled()
})

it('does not show one person the link another person left pending', async () => {
  saveHandoff(pending)
  mockApi(base(makeUser({ id: 'first' })))
  const first = renderApp('/app')
  await screen.findByRole('button', { name: 'Create editable code' })
  first.unmount()

  // The first session ends without a sign-out, and someone else signs in on this browser.
  mockApi(base(makeUser({ id: 'second' })))
  renderApp('/app')
  await screen.findByRole('heading', { name: 'My codes' })
  expect(screen.queryByRole('button', { name: 'Create editable code' })).toBeNull()
  expect(peekHandoff()).toBeNull()
})

it('still shows the pending link to the same person after they sign in again', async () => {
  saveHandoff(pending)
  mockApi(base(makeUser({ id: 'first' })))
  const first = renderApp('/app')
  await screen.findByRole('button', { name: 'Create editable code' })
  first.unmount()
  renderApp('/app')
  expect(await screen.findByRole('button', { name: 'Create editable code' })).toBeInTheDocument()
})

it('does not create the link again from a tab that is still showing it', async () => {
  const { calls } = mockApi(base())
  saveHandoff(pending)
  renderApp('/app')
  const create = await screen.findByRole('button', { name: 'Create editable code' })
  takeHandoff() // another tab has created it
  await userEvent.click(create)
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Create editable code' })).toBeNull())
  expect(calls.some((c) => c.key === 'POST /api/codes')).toBe(false)
})

it('tells other open tabs about a sign-out', async () => {
  mockApi({ ...base(), 'POST /api/auth/logout': () => ({ status: 204 }) })
  renderApp('/app')
  await screen.findByRole('heading', { name: 'My codes' })
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(localStorage.getItem('sv.signedOut')).not.toBeNull())
})

it('forgets everything when another tab signs out', async () => {
  let signedOut = false
  mockApi({ ...base(), 'GET /api/codes': () => ({ body: { codes: signedOut ? [] : [makeCode({ name: 'Private code' })] } }) })
  const { queryClient } = renderApp('/app')
  await screen.findByRole('heading', { name: 'Private code' })
  queryClient.setQueryData(keys.styles, [{ id: 's1' }])
  signedOut = true
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'sv.signedOut', newValue: '123' }))
  })
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(queryClient.getQueryData(keys.styles)).toBeUndefined()
  expect(screen.queryByText('Private code')).toBeNull()
  expect(JSON.stringify(queryClient.getQueryData(keys.codes) ?? [])).not.toContain('Private code')
})
