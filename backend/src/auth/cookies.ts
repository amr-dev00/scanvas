import type { CookieOptions, Response } from 'express';

export const ACCESS_COOKIE = 'sv_at';
export const REFRESH_COOKIE = 'sv_rt';
const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const base = (secure: boolean): CookieOptions => ({ httpOnly: true, secure, sameSite: 'lax' });

export function setAuthCookies(res: Response, access: string, refresh: string, secure: boolean): void {
  res.cookie(ACCESS_COOKIE, access, { ...base(secure), path: '/', maxAge: ACCESS_MAX_AGE });
  res.cookie(REFRESH_COOKIE, refresh, { ...base(secure), path: '/api/auth', maxAge: REFRESH_MAX_AGE });
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_COOKIE, { ...base(secure), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base(secure), path: '/api/auth' });
}
