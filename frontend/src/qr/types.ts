export const QR_TYPES = ['website', 'text', 'wifi', 'email', 'sms', 'whatsapp', 'location'] as const
export type QrType = (typeof QR_TYPES)[number]

export interface WebsiteContent {
  url: string
}
export interface TextContent {
  text: string
}
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass'
export interface WifiContent {
  ssid: string
  password: string
  security: WifiSecurity
  hidden: boolean
}
export interface EmailContent {
  to: string
  subject: string
  body: string
}
export interface SmsContent {
  phone: string
  message: string
}
export interface WhatsappContent {
  phone: string
  message: string
}
export interface LocationContent {
  mode: 'coords' | 'link'
  lat: string
  lng: string
  link: string
}

export interface ContentByType {
  website: WebsiteContent
  text: TextContent
  wifi: WifiContent
  email: EmailContent
  sms: SmsContent
  whatsapp: WhatsappContent
  location: LocationContent
}

export type AnyContent = ContentByType[QrType]

export const TEXT_MAX = 500
