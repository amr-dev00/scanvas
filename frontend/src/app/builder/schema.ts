import type { HostedType } from '../../lib/codes'
import type { MessageKey } from '../../i18n/i18n'

export type FieldSpec =
  | { kind: 'text' | 'textarea' | 'url' | 'tel'; name: string; label: MessageKey; max: number; required?: boolean; hint?: MessageKey }
  | { kind: 'upload'; name: string; label: MessageKey; accept: 'pdf' | 'image'; required?: boolean }
  | { kind: 'gallery'; name: string; label: MessageKey; max: number }
  | { kind: 'strings'; name: string; label: MessageKey; add: MessageKey; input: 'tel' | 'email'; max: number; itemMax: number }
  | { kind: 'select'; name: string; label: MessageKey; options: readonly string[]; optionPrefix: string }
  | { kind: 'group'; name: string; label: MessageKey; add: MessageKey; max: number; item: FieldSpec[] }
  | { kind: 'methods'; name: 'methods'; label: MessageKey; add: MessageKey; max: number }

type Extra = { required?: boolean; hint?: MessageKey }
const text = (name: string, label: MessageKey, max: number, extra: Extra = {}): FieldSpec => ({ kind: 'text', name, label, max, ...extra })
const area = (name: string, label: MessageKey, max: number): FieldSpec => ({ kind: 'textarea', name, label, max })
const url = (name: string, label: MessageKey, extra: Extra = {}): FieldSpec => ({ kind: 'url', name, label, max: 2048, ...extra })
const image = (name: string, label: MessageKey): FieldSpec => ({ kind: 'upload', name, label, accept: 'image' })

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube', 'snapchat', 'telegram', 'whatsapp', 'website'] as const
export const WALLET_PROVIDERS = ['vodafone', 'orange', 'etisalat', 'we'] as const
export const METHOD_KINDS = ['instapay', 'wallet', 'bank', 'cash'] as const
export type MethodKind = (typeof METHOD_KINDS)[number]

export const METHOD_FIELDS: Record<MethodKind, FieldSpec[]> = {
  instapay: [text('address', 'pb.instapayAddress', 120, { required: true }), url('link', 'pb.instapayLink')],
  wallet: [
    { kind: 'select', name: 'provider', label: 'pb.walletProvider', options: WALLET_PROVIDERS, optionPrefix: 'wallet' },
    { kind: 'tel', name: 'number', label: 'pb.walletNumber', max: 32, required: true },
  ],
  bank: [
    text('bankName', 'pb.bankName', 120, { required: true }),
    text('accountName', 'pb.accountName', 120, { required: true }),
    text('accountNumber', 'pb.accountNumber', 64, { required: true }),
  ],
  cash: [area('note', 'pb.cashNote', 300)],
}

const social: FieldSpec = {
  kind: 'group', name: 'social', label: 'pb.social', add: 'pb.addSocial', max: 12,
  item: [
    { kind: 'select', name: 'network', label: 'pb.network', options: SOCIAL_NETWORKS, optionPrefix: 'network' },
    url('url', 'pb.link', { required: true }),
  ],
}

export const SCHEMAS: Record<HostedType, FieldSpec[]> = {
  website_dynamic: [url('url', 'pb.destination', { required: true, hint: 'pb.destinationHint' })],
  pdf: [
    { kind: 'upload', name: 'fileId', label: 'pb.pdfFile', accept: 'pdf', required: true },
    text('title', 'pb.title', 120, { required: true }), area('description', 'pb.description', 1000), image('coverId', 'pb.cover'),
  ],
  app_store: [
    text('appName', 'pb.appName', 80, { required: true }), area('description', 'pb.description', 500), image('iconId', 'pb.icon'),
    url('iosUrl', 'pb.iosUrl', { hint: 'pb.storeHint' }), url('androidUrl', 'pb.androidUrl'),
  ],
  vcard: [
    image('photoId', 'pb.photo'), text('name', 'pb.fullName', 120, { required: true }),
    text('jobTitle', 'pb.jobTitle', 120), text('company', 'pb.company', 120),
    { kind: 'strings', name: 'phones', label: 'pb.phones', add: 'pb.addPhone', input: 'tel', max: 5, itemMax: 32 },
    { kind: 'strings', name: 'emails', label: 'pb.emails', add: 'pb.addEmail', input: 'email', max: 5, itemMax: 320 },
    url('website', 'pb.website'), text('address', 'pb.address', 300), area('note', 'pb.note', 500), social,
  ],
  portfolio: [
    image('photoId', 'pb.photo'), text('name', 'pb.fullName', 120, { required: true }),
    text('headline', 'pb.headline', 160), area('bio', 'pb.bio', 2000),
    { kind: 'group', name: 'links', label: 'pb.links', add: 'pb.addLink', max: 20,
      item: [text('label', 'pb.linkLabel', 60, { required: true }), url('url', 'pb.link', { required: true })] },
    { kind: 'gallery', name: 'gallery', label: 'pb.gallery', max: 12 }, social,
  ],
  payment: [
    text('businessName', 'pb.businessName', 120, { required: true }), image('logoId', 'pb.logo'), area('description', 'pb.description', 300),
    { kind: 'methods', name: 'methods', label: 'pb.methods', add: 'pb.addMethod', max: 20 },
    { kind: 'group', name: 'branches', label: 'pb.branches', add: 'pb.addBranch', max: 20,
      item: [text('name', 'pb.branchName', 120, { required: true }), url('mapsUrl', 'pb.mapsUrl', { required: true }),
        url('embedUrl', 'pb.embedUrl', { hint: 'pb.embedHint' }), url('reviewUrl', 'pb.reviewUrl')] },
    social, area('footerNote', 'pb.footerNote', 300),
  ],
}
