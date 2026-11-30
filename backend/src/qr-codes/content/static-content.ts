import { Checker, compact, Scope, Validated, WEB_SCHEMES } from '../../shared/content/checker';
import { EMAIL_RE, INTL_PHONE_RE, PHONE_RE } from '../../shared/content/patterns';
import type { StaticType } from '../qr-types';

export const WIFI_SECURITY = ['WPA', 'WEP', 'none'] as const;
export const TEXT_MAX = 500;

type Reader = (s: Scope) => Record<string, unknown>;

const READERS: Record<StaticType, Reader> = {
  website: (s) => ({ url: s.url('url', { required: true, schemes: WEB_SCHEMES }) }),

  text: (s) => ({ text: s.str('text', { required: true, max: TEXT_MAX }) }),

  wifi: (s) => {
    const ssid = s.str('ssid', { required: true, max: 32, trim: false });
    const security = s.oneOf('security', WIFI_SECURITY, true);
    const needsPassword = security === 'WPA' || security === 'WEP';
    return {
      ssid,
      password: security === 'none' ? undefined : s.str('password', { required: needsPassword, max: 63, trim: false }),
      security,
      hidden: s.bool('hidden') ?? false,
    };
  },

  email: (s) => ({
    to: s.str('to', { required: true, max: 320, pattern: EMAIL_RE }),
    subject: s.str('subject', { max: 200 }),
    body: s.str('body', { max: 2000 }),
  }),

  sms: (s) => ({
    phone: s.str('phone', { required: true, max: 32, pattern: PHONE_RE }),
    message: s.str('message', { max: TEXT_MAX }),
  }),

  whatsapp: (s) => ({
    phone: s.str('phone', { required: true, max: 16, pattern: INTL_PHONE_RE }),
    message: s.str('message', { max: TEXT_MAX }),
  }),

  location: (s) => {
    const needsCoordinates = !s.has('mapsUrl');
    return {
      lat: s.num('lat', { min: -90, max: 90, required: needsCoordinates }),
      lng: s.num('lng', { min: -180, max: 180, required: needsCoordinates }),
      mapsUrl: s.url('mapsUrl', { schemes: WEB_SCHEMES }),
    };
  },
};

export function validateStaticContent(type: StaticType, input: unknown): Validated {
  const checker = new Checker();
  const scope = checker.scope(input, 'content');
  return checker.result(scope ? compact(READERS[type](scope)) : {});
}
