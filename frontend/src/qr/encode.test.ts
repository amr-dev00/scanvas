import { describe, expect, it } from 'vitest'
import {
  emptyContent,
  encode,
  encodeEmail,
  encodeLocation,
  encodeSms,
  encodeWhatsapp,
  encodeWifi,
  escapeWifi,
  locationProblem,
  normalisePhone,
  normaliseUrl,
} from './encode'
import { QR_TYPES } from './types'

describe('website', () => {
  it('adds https:// when no scheme is typed and trims', () => {
    expect(normaliseUrl('  yourshop.com/menu ')).toBe('https://yourshop.com/menu')
    expect(normaliseUrl('http://a.eg')).toBe('http://a.eg')
    expect(normaliseUrl('HTTPS://A.EG')).toBe('HTTPS://A.EG')
    expect(normaliseUrl('   ')).toBe('')
  })
})

describe('text', () => {
  it('passes text through and caps it at 500 characters', () => {
    expect(encode('text', { text: 'مرحبا' })).toBe('مرحبا')
    expect(encode('text', { text: 'x'.repeat(600) })).toHaveLength(500)
  })
})

describe('wifi', () => {
  it('escapes backslash, semicolon, comma, colon and double quote', () => {
    expect(escapeWifi('a\\b;c,d:e"f')).toBe('a\\\\b\\;c\\,d\\:e\\"f')
  })

  it('builds a WPA payload with escaped name and password', () => {
    expect(encodeWifi({ ssid: 'Café;Guest', password: 'pa:ss"word\\', security: 'WPA', hidden: false })).toBe(
      'WIFI:T:WPA;S:Café\\;Guest;P:pa\\:ss\\"word\\\\;;',
    )
  })

  it('marks hidden networks and leaves the password out of open networks', () => {
    expect(encodeWifi({ ssid: 'Shop', password: 'ignored', security: 'nopass', hidden: true })).toBe(
      'WIFI:T:nopass;S:Shop;H:true;;',
    )
  })

  it('returns empty when there is no network name', () => {
    expect(encodeWifi({ ssid: '  ', password: 'x', security: 'WPA', hidden: false })).toBe('')
  })
})

describe('email', () => {
  it('builds mailto with percent-encoded subject and body', () => {
    expect(encodeEmail({ to: ' orders@shop.eg ', subject: 'Order & delivery', body: 'Hi there\nLine 2' })).toBe(
      'mailto:orders@shop.eg?subject=Order%20%26%20delivery&body=Hi%20there%0ALine%202',
    )
  })

  it('encodes Arabic and omits empty parts', () => {
    expect(encodeEmail({ to: 'a@b.eg', subject: '', body: 'شكرا' })).toBe('mailto:a@b.eg?body=%D8%B4%D9%83%D8%B1%D8%A7')
    expect(encodeEmail({ to: 'a@b.eg', subject: '', body: '' })).toBe('mailto:a@b.eg')
    expect(encodeEmail({ to: '', subject: 'x', body: 'y' })).toBe('')
  })
})

describe('phones', () => {
  it('normalises international numbers to digits', () => {
    expect(normalisePhone('+20 100-123 4567')).toBe('201001234567')
    expect(normalisePhone('0020 (100) 1234567')).toBe('201001234567')
    expect(normalisePhone('٠١٠٠')).toBe('0100')
    expect(normalisePhone('abc')).toBe('')
  })

  it('builds SMSTO with the number and message', () => {
    expect(encodeSms({ phone: '+20 100 123 4567', message: 'Table 4: ready' })).toBe('SMSTO:+201001234567:Table 4: ready')
    expect(encodeSms({ phone: '0100 123', message: '' })).toBe('SMSTO:0100123:')
    expect(encodeSms({ phone: '', message: 'x' })).toBe('')
  })

  it('builds wa.me links with an encoded message', () => {
    expect(encodeWhatsapp({ phone: '+20 100 123 4567', message: 'عايز أطلب' })).toBe(
      'https://wa.me/201001234567?text=%D8%B9%D8%A7%D9%8A%D8%B2%20%D8%A3%D8%B7%D9%84%D8%A8',
    )
    expect(encodeWhatsapp({ phone: '00201001234567', message: '' })).toBe('https://wa.me/201001234567')
    expect(encodeWhatsapp({ phone: '+', message: 'x' })).toBe('')
  })
})

describe('location', () => {
  it('encodes coordinates as geo:', () => {
    expect(encodeLocation({ mode: 'coords', lat: ' 30.0444 ', lng: '31.2357', link: '' })).toBe('geo:30.0444,31.2357')
  })

  it('rejects out-of-range or non-numeric coordinates', () => {
    const bad = { mode: 'coords' as const, lat: '91', lng: '31', link: '' }
    expect(encodeLocation(bad)).toBe('')
    expect(locationProblem(bad)).toBe('f.locInvalid')
    expect(encodeLocation({ mode: 'coords', lat: 'abc', lng: '31', link: '' })).toBe('')
    expect(locationProblem({ mode: 'coords', lat: '', lng: '', link: '' })).toBeNull()
  })

  it('passes through Google Maps links only', () => {
    expect(encodeLocation({ mode: 'link', lat: '', lng: '', link: ' https://maps.app.goo.gl/abc123 ' })).toBe(
      'https://maps.app.goo.gl/abc123',
    )
    expect(encodeLocation({ mode: 'link', lat: '', lng: '', link: 'https://www.google.com/maps/place/x' })).toBe(
      'https://www.google.com/maps/place/x',
    )
    const evil = { mode: 'link' as const, lat: '', lng: '', link: 'https://evil.example/maps' }
    expect(encodeLocation(evil)).toBe('')
    expect(locationProblem(evil)).toBe('f.mapsInvalid')
  })
})

describe('encode', () => {
  it('every type starts empty and encodes to an empty string', () => {
    for (const type of QR_TYPES) expect(encode(type, emptyContent(type))).toBe('')
  })
})
