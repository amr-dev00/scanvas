import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { SavedStyle, UploadView } from '../lib/codes'
import { makeUser, mockApi, renderApp } from '../test/render'

const file: UploadView = { id: 'f1', kind: 'pdf', mime: 'application/pdf', sizeBytes: 3 * 1024 * 1024, url: '/s-assets/u/f1', createdAt: '2026-11-20T10:00:00.000Z' }
const style: SavedStyle = { id: 's1', name: 'Brand', style: { fg: '#123456' }, createdAt: '2026-11-20T10:00:00.000Z' }

const routes = (uploads = [file], styles = [style]) => ({
  'GET /api/me': () => ({ body: { user: makeUser() } }),
  'GET /api/config': () => ({ body: { upgradeContact: null, trialHostedQuota: 10 } }),
  'GET /api/uploads': () => ({ body: { uploads } }),
  'GET /api/styles': () => ({ body: { styles } }),
})

const row = (text: string) => screen.getByText(text).closest('li')!

it('saves a new name and shows what the server stored', async () => {
  const { calls } = mockApi({ ...routes(), 'PATCH /api/me': () => ({ body: { user: makeUser({ name: 'Mona Adel' }) } }) })
  renderApp('/app/settings')
  const name = await screen.findByLabelText('Your name')
  expect(screen.getByLabelText('Email')).toHaveAttribute('readonly')
  await userEvent.clear(name)
  await userEvent.type(name, '  Mona Adel  ')
  await userEvent.click(screen.getByRole('button', { name: 'Save name' }))
  await waitFor(() => expect(name).toHaveValue('Mona Adel'))
  expect(calls.find((c) => c.key === 'PATCH /api/me')?.body).toEqual({ name: 'Mona Adel' })
})

it('keeps a file that is still in use and says why next to it', async () => {
  mockApi({
    ...routes(),
    'DELETE /api/uploads/f1': () => ({ status: 409, body: { error: { code: 'UPLOAD_IN_USE', message: 'x' } } }),
  })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderApp('/app/settings')
  expect(await screen.findByText('3.0 MB of 200 MB used')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Delete file 1' }))
  expect(await within(row('PDF')).findByText('A page, code or saved style still uses this file. Remove it there first.')).toBeInTheDocument()
})

it('sends nothing when a deletion is not confirmed', async () => {
  const { calls } = mockApi(routes())
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderApp('/app/settings')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete file 1' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete style Brand' }))
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(calls.some((c) => c.key.startsWith('DELETE'))).toBe(false)
})

it('deletes a saved style after confirmation', async () => {
  let styles = [style]
  mockApi({
    ...routes(),
    'GET /api/styles': () => ({ body: { styles } }),
    'DELETE /api/styles/s1': () => {
      styles = []
      return { status: 204 }
    },
  })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderApp('/app/settings')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete style Brand' }))
  expect(await screen.findByText(/No saved styles yet/)).toBeInTheDocument()
})

it('does not show a total when the list was cut short', async () => {
  const many = Array.from({ length: 200 }, (_, i) => ({ ...file, id: `f${i}`, sizeBytes: 1024 }))
  mockApi(routes(many, []))
  renderApp('/app/settings')
  expect(await screen.findByText('Only your 200 newest files are shown.')).toBeInTheDocument()
  expect(screen.queryByText(/of 200 MB used/)).toBeNull()
})
