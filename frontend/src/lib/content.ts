import { emptyContent, encode, normalisePhone, normaliseUrl, smsPhone } from '../qr/encode'
import type { AnyContent, ContentByType, QrType, WifiSecurity } from '../qr/types'
import type { Code } from './codes'

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const numberOrNothing = (v: string): number | string | undefined => {
  const s = v.trim()
  if (!s) return undefined
  // An unreadable number is sent as typed so the server points at the field.
  return Number.isFinite(Number(s)) ? Number(s) : s
}
const compact = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/** Form values → the shape the API stores (backend/src/qr-codes/content/static-content.ts). */
export function toApiContent(type: QrType, content: AnyContent): Record<string, unknown> {
  const c = content as unknown as Record<string, string> & { hidden: boolean }
  switch (type) {
    case 'website':
      return { url: normaliseUrl(c.url) }
    case 'text':
      return { text: c.text }
    case 'wifi':
      return compact({
        ssid: c.ssid,
        password: c.security === 'nopass' ? undefined : c.password,
        security: c.security === 'nopass' ? 'none' : c.security,
        hidden: c.hidden,
      })
    case 'email':
      return { to: c.to.trim(), subject: c.subject, body: c.body }
    case 'sms':
      return { phone: smsPhone(c.phone), message: c.message }
    case 'whatsapp':
      return { phone: normalisePhone(c.phone), message: c.message }
    case 'location':
      return c.mode === 'link'
        ? { mapsUrl: c.link.trim() }
        : compact({ lat: numberOrNothing(c.lat), lng: numberOrNothing(c.lng) })
  }
}

export function fromApiContent<T extends QrType>(type: T, api: Record<string, unknown>): ContentByType[T] {
  if (type === 'wifi') {
    const security: WifiSecurity = api.security === 'none' ? 'nopass' : api.security === 'WEP' ? 'WEP' : 'WPA'
    return { ssid: str(api.ssid), password: str(api.password), security, hidden: api.hidden === true } as ContentByType[T]
  }
  if (type === 'location') {
    const num = (v: unknown) => (typeof v === 'number' ? String(v) : '')
    const link = str(api.mapsUrl)
    return { mode: link ? 'link' : 'coords', lat: num(api.lat), lng: num(api.lng), link } as ContentByType[T]
  }
  const empty = emptyContent(type) as unknown as Record<string, string>
  return Object.fromEntries(Object.keys(empty).map((k) => [k, str(api[k])])) as unknown as ContentByType[T]
}

/** What the QR of a saved code encodes. */
export function codePayload(code: Code): string {
  if (code.kind === 'hosted') return code.url ?? ''
  const type = code.type as QrType
  return encode(type, fromApiContent(type, code.content))
}
