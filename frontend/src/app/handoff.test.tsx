import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { peekHandoff, saveHandoff } from '../lib/handoff'
import { defaultDesign } from '../qr/design'
import { makeCode, makeUser, mockApi, renderApp } from '../test/render'

vi.mock('../generator/LatticePanel', () => ({ LatticePanel: () => <output /> }))

const pending = { type: 'website', content: { url: 'a.com' }, design: defaultDesign } as const

const base = (user = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes: [] } }),
})

const created = makeCode({ id: 'n1', name: 'a.com' })
const editor = {
  'GET /api/codes/n1': () => ({ body: { code: created } }),
  'GET /api/codes/n1/stats': () => ({ body: { stats: { total: 0, days: [] } } }),
}

it('keeps the pending link for a new tab, for seven days', () => {
  saveHandoff(pending)
  sessionStorage.clear()
  expect(peekHandoff()?.content.url).toBe('a.com')

  const stored = JSON.parse(localStorage.getItem('sv.handoff')!) as Record<string, unknown>
  localStorage.setItem('sv.handoff', JSON.stringify({ ...stored, savedAt: Date.now() - 8 * 86_400_000 }))
  expect(peekHandoff()).toBeNull()
  expect(localStorage.getItem('sv.handoff')).toBeNull()
})

it('creates the editable code once, even on a double click, then forgets the pending link', async () => {
  const { calls } = mockApi({ ...base(), ...editor, 'POST /api/codes': () => ({ status: 201, body: { code: created } }) })
  saveHandoff(pending)
  renderApp('/app')
  await userEvent.dblClick(await screen.findByRole('button', { name: 'Create editable code' }))
  await waitFor(() => expect(peekHandoff()).toBeNull())
  const posts = calls.filter((c) => c.key === 'POST /api/codes')
  expect(posts).toHaveLength(1)
  expect(posts[0].body).toMatchObject({ type: 'website_dynamic', name: 'a.com', page: { data: { url: 'https://a.com' } } })
  expect(await screen.findByDisplayValue('a.com')).toBeInTheDocument()
})

it('keeps the pending link when creating it fails', async () => {
  mockApi({ ...base(), 'POST /api/codes': () => ({ status: 403, body: { error: { code: 'EMAIL_NOT_VERIFIED' } } }) })
  saveHandoff(pending)
  renderApp('/app')
  await userEvent.click(await screen.findByRole('button', { name: 'Create editable code' }))
  expect(await screen.findByText('Confirm your email first.')).toBeInTheDocument()
  expect(peekHandoff()).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Create editable code' })).toBeEnabled()
})

it('discards the pending link when asked', async () => {
  mockApi(base())
  saveHandoff(pending)
  renderApp('/app')
  await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
  expect(peekHandoff()).toBeNull()
  expect(screen.queryByRole('button', { name: 'Create editable code' })).toBeNull()
})

it('takes a signed-in person from the home page to their pending link', async () => {
  mockApi(base())
  renderApp('/')
  await userEvent.type(await screen.findByLabelText('Website address'), 'a.com')
  await screen.findByRole('button', { name: 'Save to my codes' })
  await userEvent.click(screen.getByRole('switch', { name: 'Make it editable and trackable' }))
  expect(await screen.findByRole('button', { name: 'Create editable code' })).toBeInTheDocument()
  expect(peekHandoff()?.content.url).toBe('a.com')
})

it('saves a fixed code from the home page', async () => {
  const fixed = makeCode({ id: 'n1', name: 'Website', kind: 'static', type: 'website', url: null, slug: null, page: null, content: { url: 'https://a.com' } })
  const { calls } = mockApi({
    ...base(),
    'GET /api/codes/n1': () => ({ body: { code: fixed } }),
    'POST /api/codes': () => ({ status: 201, body: { code: fixed } }),
  })
  renderApp('/')
  const save = await screen.findByRole('button', { name: 'Save to my codes' })
  expect(save).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Website address'), 'a.com')
  await userEvent.click(save)
  await waitFor(() =>
    expect(calls.find((c) => c.key === 'POST /api/codes')?.body).toMatchObject({ type: 'website', name: 'Website', content: { url: 'https://a.com' } }),
  )
  expect(await screen.findByDisplayValue('Website')).toBeInTheDocument()
})
