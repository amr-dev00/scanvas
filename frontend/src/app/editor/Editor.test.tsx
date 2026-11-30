import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { makeCode, makeUser, mockApi, renderApp } from '../../test/render'

vi.mock('../../generator/LatticePanel', () => ({ LatticePanel: ({ data }: { data: string }) => <output data-testid="payload">{data}</output> }))

const wifi = makeCode({ id: 's1', name: 'Cafe wifi', kind: 'static', type: 'wifi', url: null, slug: null, page: null, style: {},
  content: { ssid: ' Cafe ', password: ' pw ', security: 'WPA', hidden: false } })
const routes = {
  'GET /api/me': () => ({ body: { user: makeUser() } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/styles': () => ({ body: { styles: [] } }),
  'GET /api/codes/s1': () => ({ body: { code: wifi } }),
}

it('creates a fixed code with the API content shape and moves to its address', async () => {
  const saved = makeCode({ id: 'n1', name: 'Hello', kind: 'static', type: 'text', url: null, slug: null, page: null, content: { text: 'hi' }, style: {} })
  const { calls } = mockApi({ ...routes, 'POST /api/codes': () => ({ status: 201, body: { code: saved } }), 'GET /api/codes/n1': () => ({ body: { code: saved } }) })
  renderApp('/app/new/text')
  await userEvent.type(await screen.findByLabelText('Text'), 'hi')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/codes')?.body).toMatchObject({ type: 'text', content: { text: 'hi' }, hideFooter: false }))
  expect(await screen.findByDisplayValue('Hello')).toBeInTheDocument()
})

it('opens a saved code with its exact payload and blocks download while there are unsaved changes', async () => {
  mockApi(routes)
  renderApp('/app/codes/s1')
  expect(await screen.findByTestId('payload')).toHaveTextContent('WIFI:T:WPA;S: Cafe ;P: pw ;;', { normalizeWhitespace: false })
  const download = screen.getByRole('button', { name: 'Download free' })
  expect(download).toHaveAttribute('aria-disabled', 'false')
  await userEvent.type(screen.getByLabelText('Password'), 'x')
  expect(download).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByText('Save your changes to download.')).toBeInTheDocument()
})

it('shows a server field error next to its field and keeps what was typed', async () => {
  mockApi({ ...routes, 'PATCH /api/codes/s1': () => ({ status: 400, body: { error: { code: 'VALIDATION_FAILED', message: 'x', fields: { 'content.password': 'too_long' } } } }) })
  renderApp('/app/codes/s1')
  const password = await screen.findByLabelText('Password')
  await userEvent.type(password, 'zzz')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))
  expect(password).toHaveAccessibleDescription('This is too long.')
  expect(password).toHaveValue(' pw zzz')
})

it('asks before a link would throw away unsaved changes, and stays when refused', async () => {
  mockApi(routes)
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderApp('/app/codes/s1')
  await userEvent.type(await screen.findByLabelText('Password'), 'x')
  await userEvent.click(screen.getByRole('link', { name: 'Back to my codes' }))
  expect(confirm).toHaveBeenCalledWith('Leave without saving? Your changes will be lost.')
  expect(screen.getByLabelText('Password')).toHaveValue(' pw x')
})
