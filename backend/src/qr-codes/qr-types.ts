export const STATIC_TYPES = ['website', 'text', 'wifi', 'email', 'sms', 'whatsapp', 'location'] as const;
export const HOSTED_TYPES = ['website_dynamic', 'pdf', 'app_store', 'vcard', 'portfolio', 'payment'] as const;

export type StaticType = (typeof STATIC_TYPES)[number];
export type HostedType = (typeof HOSTED_TYPES)[number];
export type QrType = StaticType | HostedType;
export type QrKind = 'static' | 'hosted';

export const QR_TYPES: readonly QrType[] = [...STATIC_TYPES, ...HOSTED_TYPES];

export const isHostedType = (type: string): type is HostedType => (HOSTED_TYPES as readonly string[]).includes(type);
export const kindOf = (type: QrType): QrKind => (isHostedType(type) ? 'hosted' : 'static');
