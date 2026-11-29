/** A phone number as people type it: digits, spaces, dashes and brackets, optional leading +. */
export const PHONE_RE = /^\+?[0-9][0-9 ()-]{2,30}$/;
/** International format without spaces (E.164 digits), as wa.me links need. */
export const INTL_PHONE_RE = /^\+?[1-9][0-9]{6,14}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
