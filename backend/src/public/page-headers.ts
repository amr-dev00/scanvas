export const PAGE_CSP =
  "default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'";
export const PAGE_CACHE = 'public, max-age=60';
export const NO_STORE = 'no-store';

export function pageHeaders(cacheControl: string, vary = 'Accept-Language'): Record<string, string> {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cacheControl,
    'Content-Security-Policy': PAGE_CSP,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    Vary: vary,
  };
}
