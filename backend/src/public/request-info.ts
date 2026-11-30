import type { Device } from '../scans/scan.entity';
import { HTTPS_ONLY, isSafeUrl } from '../shared/content/checker';
import { LOCALES } from '../users/user.types';
import type { Locale } from '../users/user.types';

// Crawlers and link-preview fetchers (WhatsApp, Facebook) are not people scanning a code.
const BOT_RE = /googlebot|bingbot|crawler|spider|\bbot\b|curl\/|wget\/|python-requests|okhttp|facebookexternalhit|whatsapp/i;

export function deviceFromUa(ua: string | undefined): Device {
  if (!ua) return 'other';
  if (BOT_RE.test(ua)) return 'other';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows NT|Macintosh|X11|CrOS/i.test(ua)) return 'desktop';
  return 'other';
}

/** Cloudflare's CF-IPCountry; XX (unknown) and T1 (Tor) are not countries. */
export function countryFrom(header: string | undefined): string | null {
  const value = (header ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(value) && value !== 'XX' ? value : null;
}

export const MAX_REFERRER = 500;

export function referrerFrom(header: string | undefined): string | null {
  const value = (header ?? '').trim();
  return value ? value.slice(0, MAX_REFERRER) : null;
}

const isLocale = (value: string): value is Locale => (LOCALES as string[]).includes(value);

export function pickLocale(query: unknown, acceptLanguage: string | undefined, fallback: Locale): Locale {
  if (typeof query === 'string' && isLocale(query.toLowerCase())) return query.toLowerCase() as Locale;
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.trim().toLowerCase().split('-')[0], q: q ? parseFloat(q.slice(2)) : 1, index };
    })
    .filter((entry) => entry.lang && !Number.isNaN(entry.q) && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  const hit = ranked.find((entry) => isLocale(entry.lang));
  return hit ? (hit.lang as Locale) : fallback;
}

/** iPhones go to the App Store and Android phones to Google Play; everyone else sees the page. */
export function appStoreRedirect(data: Record<string, unknown>, device: Device): string | null {
  const url = device === 'ios' ? data.iosUrl : device === 'android' ? data.androidUrl : undefined;
  return isSafeUrl(url, HTTPS_ONLY) ? url : null;
}
