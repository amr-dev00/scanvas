import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider } from '../i18n/i18n'
import { ContentForm } from './ContentForm'
import { TypeChips } from './TypeChips'
import { emptyContent, encode } from '../qr/encode'
import { QR_TYPES } from '../qr/types'
import type { ContentByType, QrType } from '../qr/types'

function Harness({ start = 'website' as QrType }) {
  const [type, setType] = useState<QrType>(start)
  const [all, setAll] = useState<ContentByType>(
    () => Object.fromEntries(QR_TYPES.map((t) => [t, emptyContent(t)])) as unknown as ContentByType,
  )
  return (
    <I18nProvider>
      <TypeChips value={type} onChange={setType} />
      <ContentForm type={type} value={all[type]} onChange={(v) => setAll((a) => ({ ...a, [type]: v }))} />
      <output data-testid="payload">{encode(type, all[type])}</output>
    </I18nProvider>
  )
}

const payload = () => screen.getByTestId('payload').textContent

describe('ContentForm', () => {
  it('website: typing a bare domain encodes an https URL', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Website address'), 'yourshop.com')
    expect(payload()).toBe('https://yourshop.com')
  })

  it('wifi: fields produce an escaped WIFI payload; open network hides the password', async () => {
    render(<Harness start="wifi" />)
    await userEvent.type(screen.getByLabelText('Network name'), 'Café;Guest')
    await userEvent.type(screen.getByLabelText('Password'), 'a:b')
    expect(payload()).toBe('WIFI:T:WPA;S:Café\\;Guest;P:a\\:b;;')
    await userEvent.click(screen.getByLabelText('Hidden network'))
    expect(payload()).toBe('WIFI:T:WPA;S:Café\\;Guest;P:a\\:b;H:true;;')
    await userEvent.selectOptions(screen.getByLabelText('Security'), 'nopass')
    expect(screen.queryByLabelText('Password')).toBeNull()
    expect(payload()).toBe('WIFI:T:nopass;S:Café\\;Guest;H:true;;')
  })

  it('whatsapp: number and message become a wa.me link', async () => {
    render(<Harness start="whatsapp" />)
    await userEvent.type(screen.getByLabelText('Phone number'), '+20 100 123 4567')
    await userEvent.type(screen.getByLabelText('Message'), 'Hi')
    expect(payload()).toBe('https://wa.me/201001234567?text=Hi')
  })

  it('email and sms encode mailto and SMSTO', async () => {
    render(<Harness start="email" />)
    await userEvent.type(screen.getByLabelText('Send to'), 'a@b.eg')
    await userEvent.type(screen.getByLabelText('Subject'), 'Hi there')
    expect(payload()).toBe('mailto:a@b.eg?subject=Hi%20there')
    await userEvent.click(screen.getByRole('button', { name: 'SMS' }))
    await userEvent.type(screen.getByLabelText('Phone number'), '0100')
    expect(payload()).toBe('SMSTO:0100:')
  })

  it('location: coordinates encode geo:, an out-of-range value shows the problem', async () => {
    render(<Harness start="location" />)
    await userEvent.type(screen.getByLabelText('Latitude'), '30.0444')
    await userEvent.type(screen.getByLabelText('Longitude'), '31.2357')
    expect(payload()).toBe('geo:30.0444,31.2357')
    await userEvent.clear(screen.getByLabelText('Latitude'))
    await userEvent.type(screen.getByLabelText('Latitude'), '120')
    expect(payload()).toBe('')
    expect(screen.getByText(/Latitude runs from/)).toBeInTheDocument()
  })

  it('switching type keeps what was typed for each type', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Website address'), 'a.eg')
    await userEvent.click(screen.getByRole('button', { name: 'Text' }))
    await userEvent.type(screen.getByLabelText('Text'), 'hello')
    await userEvent.click(screen.getByRole('button', { name: 'Website' }))
    expect(screen.getByLabelText('Website address')).toHaveValue('a.eg')
    expect(payload()).toBe('https://a.eg')
  })

  it('text: the counter shows the length and input stops at 500', async () => {
    render(<Harness start="text" />)
    const box = screen.getByLabelText('Text') as HTMLTextAreaElement
    expect(box.maxLength).toBe(500)
    await userEvent.type(box, 'abc')
    expect(screen.getByText('3 of 500')).toBeInTheDocument()
  })
})
