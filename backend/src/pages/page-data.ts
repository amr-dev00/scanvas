import { Checker, compact, HTTPS_ONLY, Scope, Validated, WEB_SCHEMES } from '../shared/content/checker';
import { EMAIL_RE, PHONE_RE } from '../shared/content/patterns';
import type { HostedType } from '../qr-codes/qr-types';

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube', 'snapchat', 'telegram', 'whatsapp', 'website'] as const;
export const WALLET_PROVIDERS = ['vodafone', 'orange', 'etisalat', 'we'] as const;
export const PAYMENT_KINDS = ['instapay', 'wallet', 'bank', 'cash'] as const;
export const MAPS_EMBED_PREFIX = 'https://www.google.com/maps/embed';
export const PAGE_LIMITS = { gallery: 12, links: 20, social: 12, phones: 5, emails: 5, methods: 20, branches: 20 } as const;

type Reader = (s: Scope) => Record<string, unknown>;

function social(s: Scope) {
  return s.each('social', { max: PAGE_LIMITS.social }, (item) =>
    compact({ network: item.oneOf('network', SOCIAL_NETWORKS, true), url: item.url('url', { required: true }) }),
  );
}

function paymentMethod(s: Scope): Record<string, unknown> | null {
  const kind = s.oneOf('kind', PAYMENT_KINDS, true);
  switch (kind) {
    case 'instapay':
      return compact({ kind, address: s.str('address', { required: true, max: 120 }), link: s.url('link', { schemes: HTTPS_ONLY }) });
    case 'wallet':
      return compact({
        kind,
        provider: s.oneOf('provider', WALLET_PROVIDERS, true),
        number: s.str('number', { required: true, max: 32, pattern: PHONE_RE }),
      });
    case 'bank':
      return compact({
        kind,
        bankName: s.str('bankName', { required: true, max: 120 }),
        accountName: s.str('accountName', { required: true, max: 120 }),
        accountNumber: s.str('accountNumber', { required: true, max: 64 }),
      });
    case 'cash':
      return compact({ kind, note: s.str('note', { max: 300 }) });
    default:
      return null;
  }
}

function branch(s: Scope): Record<string, unknown> {
  return compact({
    name: s.str('name', { required: true, max: 120 }),
    mapsUrl: s.url('mapsUrl', { required: true, schemes: WEB_SCHEMES }),
    embedUrl: s.url('embedUrl', { schemes: HTTPS_ONLY, prefix: MAPS_EMBED_PREFIX }),
    reviewUrl: s.url('reviewUrl', { schemes: WEB_SCHEMES }),
  });
}

const READERS: Record<HostedType, Reader> = {
  website_dynamic: (s) => ({ url: s.url('url', { required: true, schemes: WEB_SCHEMES }) }),

  pdf: (s) => ({
    fileId: s.upload('fileId', 'pdf', true),
    title: s.str('title', { required: true, max: 120 }),
    description: s.str('description', { max: 1000 }),
    coverId: s.upload('coverId', 'image'),
  }),

  app_store: (s) => {
    if (!s.has('iosUrl') && !s.has('androidUrl')) s.fail('iosUrl', 'required');
    return {
      appName: s.str('appName', { required: true, max: 80 }),
      description: s.str('description', { max: 500 }),
      iconId: s.upload('iconId', 'image'),
      iosUrl: s.url('iosUrl', { schemes: HTTPS_ONLY }),
      androidUrl: s.url('androidUrl', { schemes: HTTPS_ONLY }),
    };
  },

  vcard: (s) => ({
    photoId: s.upload('photoId', 'image'),
    name: s.str('name', { required: true, max: 120 }),
    jobTitle: s.str('jobTitle', { max: 120 }),
    company: s.str('company', { max: 120 }),
    phones: s.strList('phones', { max: PAGE_LIMITS.phones, item: { max: 32, pattern: PHONE_RE } }),
    emails: s.strList('emails', { max: PAGE_LIMITS.emails, item: { max: 320, pattern: EMAIL_RE } }),
    website: s.url('website', { schemes: WEB_SCHEMES }),
    address: s.str('address', { max: 300 }),
    note: s.str('note', { max: 500 }),
    social: social(s),
  }),

  portfolio: (s) => ({
    photoId: s.upload('photoId', 'image'),
    name: s.str('name', { required: true, max: 120 }),
    headline: s.str('headline', { max: 160 }),
    bio: s.str('bio', { max: 2000 }),
    links: s.each('links', { max: PAGE_LIMITS.links }, (item) =>
      compact({ label: item.str('label', { required: true, max: 60 }), url: item.url('url', { required: true }) }),
    ),
    gallery: s.uploadList('gallery', 'image', PAGE_LIMITS.gallery),
    social: social(s),
  }),

  payment: (s) => ({
    businessName: s.str('businessName', { required: true, max: 120 }),
    logoId: s.upload('logoId', 'image'),
    description: s.str('description', { max: 300 }),
    methods: s.each('methods', { max: PAGE_LIMITS.methods, required: true }, paymentMethod),
    branches: s.each('branches', { max: PAGE_LIMITS.branches }, branch),
    social: social(s),
    footerNote: s.str('footerNote', { max: 300 }),
  }),
};

export function validatePageData(type: HostedType, input: unknown): Validated {
  const checker = new Checker();
  const scope = checker.scope(input, 'page.data');
  return checker.result(scope ? compact(READERS[type](scope)) : {});
}
