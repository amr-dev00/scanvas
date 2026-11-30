import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeUser, mockApi, renderApp } from '../../test/render'

vi.mock('../../generator/LatticePanel', () => ({ LatticePanel: () => <output /> }))

afterEach(() => vi.useRealTimers())

it('sends one request after typing pauses, shows the page sandboxed, and keeps it when an update fails', async () => {
  let fail = false
  const { calls } = mockApi({
    'GET /api/me': () => ({ body: { user: makeUser() } }),
    'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
    'GET /api/codes': () => ({ body: { codes: [] } }),
    'POST /api/pages/preview': (body) =>
      fail
        ? { status: 500, body: { error: { code: 'INTERNAL' } } }
        : { body: { html: `<p>${(body as { data: { businessName?: string } }).data.businessName ?? ''}</p>` } },
  })
  const sent = () => calls.filter((c) => c.key === 'POST /api/pages/preview')
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  renderApp('/app/new/payment')
  const name = await screen.findByLabelText('Business name')
  await user.click(screen.getByRole('button', { name: 'Show preview' }))
  await user.type(name, 'Shop')
  expect(sent()).toHaveLength(0)
  await act(() => vi.advanceTimersByTimeAsync(600))
  const frame = await screen.findByTitle('Page preview')
  await waitFor(() => expect(frame).toHaveAttribute('srcdoc', '<p>Shop</p>'))
  expect(frame).toHaveAttribute('sandbox', '')
  expect(sent()).toHaveLength(1)
  expect(sent()[0].body).toMatchObject({ type: 'payment', locale: 'en', data: { businessName: 'Shop' } })

  // Chrome tells the page only that its window lost focus when the keyboard moves into the frame.
  const phone = frame.parentElement!
  act(() => {
    frame.focus()
    window.dispatchEvent(new Event('blur'))
  })
  await waitFor(() => expect(phone).toHaveAttribute('data-focused', 'true'))
  act(() => {
    name.focus()
    window.dispatchEvent(new Event('focus'))
  })
  await waitFor(() => expect(phone).not.toHaveAttribute('data-focused'))

  fail = true
  await user.type(name, '!')
  await act(() => vi.advanceTimersByTimeAsync(600))
  expect(await screen.findByText('The preview could not update.')).toBeInTheDocument()
  expect(screen.getByTitle('Page preview')).toHaveAttribute('srcdoc', '<p>Shop</p>')
})
