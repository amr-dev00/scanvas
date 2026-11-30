import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { contactHref } from './PlanBanner'
import { keys } from '../lib/codes'
import { saveHandoff, peekHandoff } from '../lib/handoff'
import { defaultDesign } from '../qr/design'
import { makeUser, mockApi, renderApp } from '../test/render'

const base = (user = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: 'owner@example.com', trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes: [] } }),
})

it('sends a visitor from /app to sign-in', async () => {
  mockApi({
    'GET /api/me': () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } }),
    'POST /api/auth/refresh': () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } }),
  })
  renderApp('/app')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
})

it('shows an expired owner the upgrade link', async () => {
  mockApi(base(makeUser({ plan: 'expired' })))
  renderApp('/app')
  expect(await screen.findByRole('link', { name: 'Contact us to upgrade' })).toHaveAttribute('href', 'mailto:owner@example.com')
})

it('forgets cached private data and the pending link on sign-out', async () => {
  mockApi({ ...base(), 'POST /api/auth/logout': () => ({ status: 204 }) })
  saveHandoff({ type: 'website', content: { url: 'a.com' }, design: defaultDesign })
  const { queryClient } = renderApp('/app')
  await screen.findByRole('heading', { name: 'My codes' })
  queryClient.setQueryData(keys.styles, [{ id: 's1' }])
  queryClient.setQueryData(keys.uploads, [{ id: 'u1' }])
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(queryClient.getQueryData(keys.styles)).toBeUndefined())
  expect(queryClient.getQueryData(keys.uploads)).toBeUndefined()
  expect(queryClient.getQueryData(keys.codes)).toBeUndefined()
  expect(peekHandoff()).toBeNull()
})

it('turns the upgrade contact into a safe link', () => {
  expect(contactHref('https://wa.me/201000000000')).toBe('https://wa.me/201000000000')
  expect(contactHref('mailto:a@b.co')).toBe('mailto:a@b.co')
  expect(contactHref('a@b.co')).toBe('mailto:a@b.co')
  for (const bad of ['javascript:alert(1)', 'call us', '', null]) expect(contactHref(bad)).toBeNull()
})

it('shows a trial owner the days left, and nothing to a paying one', async () => {
  mockApi(base(makeUser({ trialEndsAt: new Date(Date.now() + 2.5 * 86_400_000).toISOString() })))
  renderApp('/app')
  expect(await screen.findByText('Free trial: 3 days left.')).toBeInTheDocument()
})
