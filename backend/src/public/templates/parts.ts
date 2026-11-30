import { isSafeUrl, isUuid, UrlScheme } from '../../shared/content/checker';
import { html, SafeHtml } from '../../shared/html';
import { uploadUrl } from '../../uploads/upload-view';
import type { Translate } from '../i18n/messages';

export type Data = Record<string, unknown>;

export const empty: SafeHtml = html``;
export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const records = (value: unknown): Data[] =>
  list(value).filter((v): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v));
export const safeUrl = (value: unknown, schemes?: readonly UrlScheme[]): string | null => (isSafeUrl(value, schemes) ? value : null);
export const uuid = (value: unknown): string | null => (isUuid(value) ? value : null);

export function image(id: unknown, className: string, alt = '', lazy = false): SafeHtml {
  const upload = uuid(id);
  if (!upload) return empty;
  return lazy
    ? html`<img class="${className}" src="${uploadUrl(upload)}" alt="${alt}" loading="lazy">`
    : html`<img class="${className}" src="${uploadUrl(upload)}" alt="${alt}">`;
}

export function copyButton(value: string, t: Translate): SafeHtml {
  return html`<button type="button" class="chip" data-copy="${value}" data-copied="${t('page.copied')}">${t('page.copy')}</button>`;
}

export function actionLink(url: unknown, label: string, newTab = true): SafeHtml {
  const href = safeUrl(url);
  if (!href) return empty;
  return newTab
    ? html`<a class="chip" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`
    : html`<a class="chip" href="${href}">${label}</a>`;
}

export function infoRow(label: string, value: string, actions: SafeHtml[]): SafeHtml {
  return html`<div class="row"><div>${label ? html`<div class="label">${label}</div>` : empty}<div class="value" dir="auto">${value}</div></div>${
    actions.length ? html`<div class="actions">${actions}</div>` : empty
  }</div>`;
}

export function hero(opts: { image?: SafeHtml; title: string; subtitle?: string }): SafeHtml {
  return html`<header class="hero">${opts.image ?? empty}<h1 dir="auto">${opts.title}</h1>${
    opts.subtitle ? html`<p class="sub" dir="auto">${opts.subtitle}</p>` : empty
  }</header>`;
}

const NETWORK_LABELS: Record<string, string> = {
  facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', x: 'X', linkedin: 'LinkedIn',
  youtube: 'YouTube', snapchat: 'Snapchat', telegram: 'Telegram', whatsapp: 'WhatsApp',
};

export function socialLinks(items: unknown, t: Translate): SafeHtml {
  const links = records(items)
    .map((item) => ({ url: safeUrl(item.url), label: NETWORK_LABELS[text(item.network)] ?? t('page.website') }))
    .filter((link) => link.url);
  if (!links.length) return empty;
  return html`<section class="card"><h2>${t('page.followUs')}</h2><nav class="social">${links.map(
    (link) => html`<a class="chip" href="${link.url}" target="_blank" rel="noopener noreferrer">${link.label}</a>`,
  )}</nav></section>`;
}
