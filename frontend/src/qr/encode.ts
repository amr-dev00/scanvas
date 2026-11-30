import { TEXT_MAX } from './types'
import type {
  ContentByType,
  EmailContent,
  LocationContent,
  QrType,
  SmsContent,
  WhatsappContent,
  WifiContent,
} from './types'

/** Pure encoders: content form values → the string stored in the QR code. Empty string = nothing to encode yet. */

export function emptyContent<T extends QrType>(type: T): ContentByType[T] {
  const empty: ContentByType = {
    website: { url: '' },
    text: { text: '' },
    wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
    email: { to: '', subject: '', body: '' },
    sms: { phone: '', message: '' },
    whatsapp: { phone: '', message: '' },
    location: { mode: 'coords', lat: '', lng: '', link: '' },
  }
  return empty[type]
}

export function normaliseUrl(raw: string): string {
  const url = raw.trim()
  if (!url) return ''
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`
}

export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1')
}

export function encodeWifi(c: WifiContent): string {
  if (!c.ssid.trim()) return ''
  const password = c.security === 'nopass' ? '' : `P:${escapeWifi(c.password)};`
  const hidden = c.hidden ? 'H:true;' : ''
  return `WIFI:T:${c.security};S:${escapeWifi(c.ssid)};${password}${hidden};`
}

export function encodeEmail(c: EmailContent): string {
  const to = c.to.trim()
  if (!to) return ''
  const params: string[] = []
  if (c.subject) params.push(`subject=${encodeURIComponent(c.subject)}`)
  if (c.body) params.push(`body=${encodeURIComponent(c.body)}`)
  const address = encodeURIComponent(to).replace(/%40/g, '@')
  return `mailto:${address}${params.length ? `?${params.join('&')}` : ''}`
}

const ARABIC_INDIC = /[٠-٩۰-۹]/g

function westernDigits(s: string): string {
  return s.replace(ARABIC_INDIC, (d) => String((d.charCodeAt(0) & 0xf) % 10))
}

/** Digits only; a leading 00 or + (international prefix) is dropped. Arabic-Indic digits are converted. */
export function normalisePhone(raw: string): string {
  const s = westernDigits(raw.trim())
  const digits = s.replace(/\D/g, '')
  return digits.startsWith('00') ? digits.slice(2) : digits
}

/** The SMS number as dialled: western digits, keeping a leading + for international numbers. */
export function smsPhone(raw: string): string {
  const s = westernDigits(raw.trim())
  const digits = normalisePhone(raw)
  if (!digits) return ''
  return `${s.startsWith('+') || s.replace(/\D/g, '').startsWith('00') ? '+' : ''}${digits}`
}

export function encodeSms(c: SmsContent): string {
  const phone = smsPhone(c.phone)
  return phone ? `SMSTO:${phone}:${c.message}` : ''
}

export function encodeWhatsapp(c: WhatsappContent): string {
  const n = normalisePhone(c.phone)
  if (!n) return ''
  return `https://wa.me/${n}${c.message ? `?text=${encodeURIComponent(c.message)}` : ''}`
}

const MAPS_HOSTS = new Set(['maps.app.goo.gl', 'maps.google.com', 'www.google.com', 'google.com', 'goo.gl'])

function mapsLink(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== 'https:' || !MAPS_HOSTS.has(u.hostname)) return null
    if ((u.hostname === 'www.google.com' || u.hostname === 'google.com') && !u.pathname.startsWith('/maps')) return null
    if (u.hostname === 'goo.gl' && !u.pathname.startsWith('/maps')) return null
    return u.href === raw.trim() ? u.href : raw.trim()
  } catch {
    return null
  }
}

function coords(c: LocationContent): [number, number] | null {
  const lat = c.lat.trim()
  const lng = c.lng.trim()
  if (!/^-?\d+(\.\d+)?$/.test(lat) || !/^-?\d+(\.\d+)?$/.test(lng)) return null
  const a = Number(lat)
  const b = Number(lng)
  if (a < -90 || a > 90 || b < -180 || b > 180) return null
  return [a, b]
}

/** The message key to show under the location fields, or null when there is nothing wrong (or nothing typed). */
export function locationProblem(c: LocationContent): 'f.locInvalid' | 'f.mapsInvalid' | null {
  if (c.mode === 'link') return c.link.trim() && !mapsLink(c.link) ? 'f.mapsInvalid' : null
  if (!c.lat.trim() && !c.lng.trim()) return null
  if (!c.lat.trim() || !c.lng.trim()) return null
  return coords(c) ? null : 'f.locInvalid'
}

export function encodeLocation(c: LocationContent): string {
  if (c.mode === 'link') return mapsLink(c.link) ?? ''
  const p = coords(c)
  return p ? `geo:${p[0]},${p[1]}` : ''
}

export function encode<T extends QrType>(type: T, content: ContentByType[T]): string {
  switch (type) {
    case 'website':
      return normaliseUrl((content as ContentByType['website']).url)
    case 'text':
      return (content as ContentByType['text']).text.slice(0, TEXT_MAX)
    case 'wifi':
      return encodeWifi(content as WifiContent)
    case 'email':
      return encodeEmail(content as EmailContent)
    case 'sms':
      return encodeSms(content as SmsContent)
    case 'whatsapp':
      return encodeWhatsapp(content as WhatsappContent)
    case 'location':
      return encodeLocation(content as LocationContent)
    default:
      return ''
  }
}
