import { appStoreRedirect, countryFrom, deviceFromUa, pickLocale, referrerFrom } from './request-info';

describe('deviceFromUa', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 'ios'],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'ios'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Linux; Android 13; Cubot X50) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', 'desktop'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15', 'desktop'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0', 'desktop'],
    ['Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 (compatible; Googlebot/2.1)', 'other'],
    ['WhatsApp/2.23.20.0 A', 'other'],
    ['facebookexternalhit/1.1', 'other'],
    ['curl/8.4.0', 'other'],
  ])('%s', (ua, device) => expect(deviceFromUa(ua)).toBe(device));

  it('treats a missing user agent as other', () => {
    expect(deviceFromUa(undefined)).toBe('other');
  });
});

describe('countryFrom and referrerFrom', () => {
  it('keeps two-letter Cloudflare countries only', () => {
    expect(countryFrom('eg')).toBe('EG');
    expect(countryFrom(' SA ')).toBe('SA');
    expect(countryFrom('XX')).toBeNull();
    expect(countryFrom('T1')).toBeNull();
    expect(countryFrom('EGY')).toBeNull();
    expect(countryFrom(undefined)).toBeNull();
  });

  it('caps the referrer at 500 characters', () => {
    expect(referrerFrom('https://instagram.com/')).toBe('https://instagram.com/');
    expect(referrerFrom(`https://x.com/${'a'.repeat(600)}`)).toHaveLength(500);
    expect(referrerFrom('')).toBeNull();
    expect(referrerFrom(undefined)).toBeNull();
  });
});

describe('pickLocale', () => {
  it('prefers ?lang, then Accept-Language by quality, then the fallback', () => {
    expect(pickLocale('ar', 'en-US,en;q=0.9', 'en')).toBe('ar');
    expect(pickLocale('AR', undefined, 'en')).toBe('ar');
    expect(pickLocale('fr', 'ar-EG,ar;q=0.9', 'en')).toBe('ar');
    expect(pickLocale(undefined, 'fr-FR,ar;q=0.8,en;q=0.9', 'ar')).toBe('en');
    expect(pickLocale(undefined, 'en;q=0, ar;q=0.1', 'en')).toBe('ar');
    expect(pickLocale(undefined, '*', 'ar')).toBe('ar');
    expect(pickLocale(['ar', 'en'], 'fr', 'en')).toBe('en');
    expect(pickLocale(undefined, undefined, 'ar')).toBe('ar');
  });
});

describe('appStoreRedirect', () => {
  const data = { iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=x' };

  it('sends phones to their own store and everyone else to the page', () => {
    expect(appStoreRedirect(data, 'ios')).toBe(data.iosUrl);
    expect(appStoreRedirect(data, 'android')).toBe(data.androidUrl);
    expect(appStoreRedirect(data, 'desktop')).toBeNull();
    expect(appStoreRedirect(data, 'other')).toBeNull();
  });

  it('shows the page when the phone has no link or the link is unsafe', () => {
    expect(appStoreRedirect({ androidUrl: data.androidUrl }, 'ios')).toBeNull();
    expect(appStoreRedirect({ iosUrl: 'javascript:alert(1)' }, 'ios')).toBeNull();
  });
});
