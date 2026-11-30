import { describe, expect, it } from 'vitest'
import { fromApiContent, toApiContent } from './content'
import { encode } from '../qr/encode'
import type { ContentByType, QrType } from '../qr/types'

const samples: ContentByType = {
  website: { url: 'yourshop.com/menu' },
  text: { text: 'مرحبا' },
  wifi: { ssid: ' Cafe ', password: ' pa;ss ', security: 'WPA', hidden: true },
  email: { to: 'a@b.co', subject: 'Hi', body: 'There' },
  sms: { phone: '+20 100 123 4567', message: 'Hi' },
  whatsapp: { phone: '00 20 100 123 4567', message: 'Hi' },
  location: { mode: 'coords', lat: '30.0444', lng: '31.2357', link: '' },
}

/** What the server does to saved content: JSON round trip, blank values dropped. */
const stored = (v: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(v)) as Record<string, unknown>).filter(([, x]) => x !== ''))

describe('saved content', () => {
  it.each(Object.keys(samples) as QrType[])('%s: the QR payload is the same after saving', (type) => {
    const back = fromApiContent(type, stored(toApiContent(type, samples[type])))
    expect(encode(type, back)).toBe(encode(type, samples[type]))
  })

  it('open WiFi is sent as "none" without a password, and read back as open', () => {
    const open = { ssid: 'Free', password: 'old', security: 'nopass', hidden: false } as const
    const api = toApiContent('wifi', open)
    expect(api).toEqual({ ssid: 'Free', security: 'none', hidden: false })
    expect(fromApiContent('wifi', api)).toEqual({ ssid: 'Free', password: '', security: 'nopass', hidden: false })
  })

  it('a maps link is sent as mapsUrl; empty coordinates are not sent as zero', () => {
    expect(toApiContent('location', { mode: 'link', lat: '1', lng: '2', link: ' https://maps.app.goo.gl/x ' })).toEqual({ mapsUrl: 'https://maps.app.goo.gl/x' })
    expect(toApiContent('location', { mode: 'coords', lat: '', lng: ' ', link: '' })).toEqual({})
  })

  it('missing or wrongly typed stored values become empty fields', () => {
    expect(fromApiContent('email', { to: 5 })).toEqual({ to: '', subject: '', body: '' })
  })
})
