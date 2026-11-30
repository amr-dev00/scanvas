import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PublicUser } from '../../lib/auth'
import type { Code, ScanStats } from '../../lib/codes'
import { makeCode, makeUser, mockApi, renderApp } from '../../test/render'

vi.mock('../../generator/LatticePanel', () => ({ LatticePanel: () => <output /> }))

const dates = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10))
const stats = (last: number[], total: number): ScanStats => ({
  total,
  days: dates.map((date, i) => ({ date, count: last[i - (30 - last.length)] ?? 0 })),
})

const routes = (answer: ScanStats, code: Code = makeCode({ id: 'h1' }), user: PublicUser = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes/h1': () => ({ body: { code } }),
  'GET /api/codes/h1/stats': () => ({ body: { stats: answer } }),
})

it('shows the total, one bar per day scaled to the busiest, and the counted days as text', async () => {
  mockApi(routes(stats([2, 4], 9)))
  renderApp('/app/codes/h1')
  expect(await screen.findByText('9 scans in total')).toBeInTheDocument()
  const bars = document.querySelectorAll<HTMLElement>('.stat-bar')
  expect(bars).toHaveLength(30)
  expect([bars[28].style.height, bars[29].style.height]).toEqual(['50%', '100%'])
  expect(bars[0].style.height).toBe('0%')
  const table = screen.getByRole('table')
  expect(within(table).getAllByRole('row')).toHaveLength(3) // header + the 2 days with scans
  expect(within(table).getByRole('row', { name: '2026-11-30 4' })).toBeInTheDocument()
})

it('says so when there were no scans in the last 30 days', async () => {
  mockApi(routes(stats([], 3)))
  renderApp('/app/codes/h1')
  expect(await screen.findByText('No scans in the last 30 days.')).toBeInTheDocument()
  expect(screen.queryByRole('table')).toBeNull()
})

it('keeps a hidden footer when a non-paying owner saves, but does not let them change it', async () => {
  const code = makeCode({ id: 'h1', type: 'vcard', hideFooter: true, page: { data: { name: 'Mona' }, theme: { accent: '#2563eb', mode: 'light' } } })
  const { calls } = mockApi({ ...routes(stats([], 0), code), 'PATCH /api/codes/h1': () => ({ body: { code } }) })
  renderApp('/app/codes/h1')
  const box = await screen.findByRole('checkbox', { name: 'Hide “Made with Scanvas”' })
  expect(box).toBeDisabled()
  expect(box).toBeChecked()
  expect(box).toHaveAccessibleDescription('Available on the paid plan.')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.find((c) => c.key === 'PATCH /api/codes/h1')?.body).toMatchObject({ hideFooter: true }))
})

it('lets an owner whose trial ended switch a page off, with the same warning as the list', async () => {
  const code = makeCode({ id: 'h1', name: 'Counter' })
  const { calls } = mockApi({
    ...routes(stats([], 0), code, makeUser({ plan: 'expired' })),
    'POST /api/codes/h1/toggle': () => ({ body: { code: { ...code, isActive: false } } }),
  })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderApp('/app/codes/h1')
  const toggle = await screen.findByRole('switch', { name: 'On: Counter' })
  expect(toggle).toBeEnabled()
  await userEvent.click(toggle)
  await waitFor(() => expect(toggle).not.toBeChecked())
  expect(confirm).toHaveBeenCalledOnce()
  expect(calls.find((c) => c.key === 'POST /api/codes/h1/toggle')?.body).toEqual({ active: false })
  expect(screen.getByRole('link', { name: 'Open page' })).toHaveAttribute('href', 'https://sv.test/s/abc2345')
})
