import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeCode, makeUser, mockApi, renderApp } from '../../test/render'

vi.mock('../../generator/LatticePanel', () => ({ LatticePanel: () => <output /> }))

const base = (user = makeUser()) => ({
  'GET /api/me': () => ({ body: { user } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/codes': () => ({ body: { codes: [] } }),
})

it('lines server errors up with the rows on screen after blank rows are dropped', async () => {
  const { calls } = mockApi({
    ...base(),
    'POST /api/codes': () => ({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED', message: 'x', fields: { 'page.data.phones.0': 'invalid' } } },
    }),
  })
  renderApp('/app/new/vcard')
  await userEvent.type(await screen.findByLabelText('Full name'), 'Mona')
  const add = screen.getByRole('button', { name: 'Add a phone number' })
  await userEvent.click(add)
  await userEvent.click(add)
  await userEvent.click(add)
  await userEvent.type(screen.getByLabelText('Phone numbers 2'), 'abc')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/codes')).toBe(true))
  const body = calls.find((c) => c.key === 'POST /api/codes')!.body as { page: { data: Record<string, unknown> } }
  expect(body.page.data).toEqual({ name: 'Mona', phones: ['abc'] })
  const phone = await screen.findByLabelText('Phone numbers 1')
  await waitFor(() => expect(phone).toHaveAttribute('aria-invalid', 'true'))
  expect(screen.queryByLabelText('Phone numbers 2')).toBeNull()
  expect(phone).toHaveValue('abc')
  expect(phone).toHaveAccessibleDescription('Check this value.')
  expect(phone).toHaveFocus()
})

it('sends a new payment method with the provider shown on screen, and shows a missing-methods error', async () => {
  const { calls } = mockApi({
    ...base(),
    'POST /api/codes': () => ({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED', message: 'x', fields: { 'page.data.methods': 'required' } } },
    }),
  })
  renderApp('/app/new/payment')
  await userEvent.type(await screen.findByLabelText('Business name'), 'Shop')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Fill this in.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add a payment method' }))
  expect(screen.queryByText('Fill this in.')).toBeNull()
  await userEvent.selectOptions(screen.getByLabelText('Kind'), 'wallet')
  await userEvent.type(screen.getByLabelText('Wallet number'), '01000000000')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.filter((c) => c.key === 'POST /api/codes')).toHaveLength(2))
  expect(calls.filter((c) => c.key === 'POST /api/codes')[1].body).toMatchObject({
    type: 'payment',
    page: {
      data: { businessName: 'Shop', methods: [{ kind: 'wallet', provider: 'vodafone', number: '01000000000' }] },
      theme: { accent: '#2563eb', mode: 'light' },
    },
  })
})

it('locks an editable page when the trial has ended, but still allows downloads', async () => {
  const code = makeCode({ id: 'h1', name: 'Link' })
  mockApi({
    ...base(makeUser({ plan: 'expired' })),
    'GET /api/codes/h1': () => ({ body: { code } }),
    'GET /api/codes/h1/stats': () => ({ body: { stats: { total: 0, days: [] } } }),
  })
  renderApp('/app/codes/h1')
  expect(await screen.findByLabelText('Destination address')).toBeDisabled()
  expect(screen.getByLabelText('Name')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Download free' })).toHaveAttribute('aria-disabled', 'false')
})

it('refuses the wrong kind of file before sending anything', async () => {
  const { calls } = mockApi(base())
  const user = userEvent.setup({ applyAccept: false })
  renderApp('/app/new/pdf')
  await user.upload(await screen.findByLabelText('PDF file'), new File(['x'], 'notes.txt', { type: 'text/plain' }))
  expect(await screen.findByText('Choose a PDF file.')).toBeInTheDocument()
  expect(calls.some((c) => c.key === 'POST /api/uploads')).toBe(false)
})

it('keeps what was typed while a file was uploading', async () => {
  const id = '1b4e28ba-2fa1-11d2-883f-0016d3cca427'
  let release!: () => void
  const gate = new Promise<void>((done) => (release = done))
  const { calls } = mockApi({
    ...base(),
    'POST /api/uploads': () => ({ status: 201, body: { upload: { id, url: `/s-assets/u/${id}` } } }),
  })
  const plain = globalThis.fetch
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === '/api/uploads') await gate
    return plain(url, init)
  })
  renderApp('/app/new/pdf')
  await userEvent.upload(await screen.findByLabelText('PDF file'), new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' }))
  await userEvent.type(screen.getByLabelText('Title'), 'Menu')
  expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true')
  release()
  expect(await screen.findByRole('link', { name: 'Open file' })).toHaveAttribute('href', `/s-assets/u/${id}`)
  expect(screen.getByLabelText('Title')).toHaveValue('Menu')
  expect(calls.filter((c) => c.key === 'POST /api/uploads')).toHaveLength(1)
})
