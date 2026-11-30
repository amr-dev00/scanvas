import { DEFAULT_THEME, HEX_COLOR_RE, Theme } from '../../pages/page.types';
import { html, raw, SafeHtml } from '../../shared/html';
import type { Locale } from '../../users/user.types';
import { translator } from '../i18n/messages';
import { STYLES } from './styles';

export interface LayoutOptions {
  locale: Locale;
  title: string;
  body: SafeHtml;
  theme?: Theme;
  /** Show "Made with Scanvas". */
  brand: boolean;
  /** Shown on hosted pages, not on status pages. */
  reportUrl?: string;
  baseUrl: string;
}

/** Black or white text, whichever reads better on the accent colour (WCAG relative luminance). */
export function onAccent(hex: string): '#ffffff' | '#111111' {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.179 ? '#111111' : '#ffffff';
}

export function layout(o: LayoutOptions): string {
  const t = translator(o.locale);
  // Re-checked here: the accent is written into CSS, so only a plain hex colour may pass.
  const accent = o.theme && HEX_COLOR_RE.test(o.theme.accent) ? o.theme.accent.toLowerCase() : DEFAULT_THEME.accent;
  const mode = o.theme?.mode === 'dark' ? 'dark' : 'light';
  const links: SafeHtml[] = [];
  if (o.brand) links.push(html`<a href="${o.baseUrl}/">${t('page.madeWith')}</a>`);
  if (o.reportUrl) links.push(html`<a href="${o.reportUrl}">${t('page.report')}</a>`);
  const footer = links.length ? html`<footer>${links.map((link, i) => (i ? html` · ${link}` : link))}</footer>` : '';
  return html`<!doctype html>
<html lang="${o.locale}" dir="${o.locale === 'ar' ? 'rtl' : 'ltr'}" data-mode="${mode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${o.title}</title>
<style>${raw(STYLES)}:root{--accent:${raw(accent)};--on-accent:${raw(onAccent(accent))}}</style>
<script src="/s-assets/page.js" defer></script>
</head>
<body>
<main>${o.body}</main>
${footer}
</body>
</html>
`.value;
}
