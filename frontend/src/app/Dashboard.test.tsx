import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { makeCode, makeUser, mockApi, renderApp } from '../test/render'

const hosted = makeCode({ id: 'h1', name: 'Counter', scanCount: 7 })
const fixed = makeCode({ id: 's1', name: 'Wifi', kind: 'static', type: 'wifi', url: null, slug: null, page: null })
const routes = (user = makeUser(), codes = [hosted, fixed]) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes } }),
})
const row = (name: string) => screen.getByRole('heading', { name }).closest('li')!

it('lists codes with scan counts only where scans are counted, and filters by type', async () => {
  mockApi(routes())
  renderApp('/app')
  await screen.findByRole('heading', { name: 'Counter' })
  expect(within(row('Counter')).getByText('7 scans')).toBeInTheDocument()
  expect(within(row('Wifi')).getByText('Scans are not counted')).toBeInTheDocument()
  expect(within(row('Wifi')).queryByRole('switch')).toBeNull()
  await userEvent.selectOptions(screen.getByLabelText('Show'), 'wifi')
  expect(screen.queryByRole('heading', { name: 'Counter' })).toBeNull()
})

it('asks before switching a printed code off, and does nothing on cancel', async () => {
  const { calls } = mockApi({ ...routes(), 'POST /api/codes/h1/toggle': () => ({ body: { code: { ...hosted, isActive: false } } }) })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  renderApp('/app')
  const toggle = await screen.findByRole('switch', { name: 'On: Counter' })
  await userEvent.click(toggle)
  expect(calls.some((c) => c.key.includes('toggle'))).toBe(false)
  await userEvent.click(toggle)
  await waitFor(() => expect(calls.find((c) => c.key.includes('toggle'))?.body).toEqual({ active: false }))
  expect(confirm).toHaveBeenCalledTimes(2)
})

it('deletes only after confirmation', async () => {
  const { calls } = mockApi({ ...routes(), 'DELETE /api/codes/s1': () => ({ status: 204 }) })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderApp('/app')
  await screen.findByRole('heading', { name: 'Wifi' })
  await userEvent.click(within(row('Wifi')).getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /api/codes/s1')).toBe(true))
})

it.each([
  [makeUser({ plan: 'expired' }), 'Your trial ended. Contact us to upgrade.'],
  [makeUser({ emailVerified: false }), 'Confirm your email first.'],
])('explains why editable pages are unavailable', async (user, reason) => {
  mockApi(routes(user, []))
  renderApp('/app/new')
  expect(await screen.findByText(reason)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Payment page/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Wi/ })).toBeInTheDocument()
})
