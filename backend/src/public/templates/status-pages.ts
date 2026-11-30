import { REPORT_REASONS } from '../../reports/abuse-report.entity';
import type { ReportReason } from '../../reports/abuse-report.entity';
import { html } from '../../shared/html';
import type { Locale } from '../../users/user.types';
import { MessageKey, translator } from '../i18n/messages';
import { layout } from './layout';
import { empty } from './parts';

export type StatusKind = 'notFound' | 'inactive' | 'error';

const STATUS_KEYS: Record<StatusKind, [MessageKey, MessageKey]> = {
  notFound: ['status.notFound.title', 'status.notFound.body'],
  inactive: ['status.inactive.title', 'status.inactive.body'],
  error: ['status.error.title', 'status.error.body'],
};

const REASON_KEYS: Record<ReportReason, MessageKey> = {
  phishing: 'report.reason.phishing',
  scam: 'report.reason.scam',
  malware: 'report.reason.malware',
  illegal: 'report.reason.illegal',
  other: 'report.reason.other',
};

export function renderStatusPage(kind: StatusKind, locale: Locale, baseUrl: string): string {
  const t = translator(locale);
  const [title, body] = STATUS_KEYS[kind];
  return layout({
    locale, title: t(title), brand: true, baseUrl,
    body: html`<section class="status"><h1>${t(title)}</h1><p class="sub">${t(body)}</p></section>`,
  });
}

export interface ReportPageOptions {
  slug: string;
  locale: Locale;
  baseUrl: string;
  error?: boolean;
  details?: string;
}

export function renderReportForm(o: ReportPageOptions): string {
  const t = translator(o.locale);
  const reasons = REPORT_REASONS.map(
    (reason) => html`<label class="choice"><input type="radio" name="reason" value="${reason}" required> ${t(REASON_KEYS[reason])}</label>`,
  );
  return layout({
    locale: o.locale, title: t('report.title'), brand: true, baseUrl: o.baseUrl,
    body: html`<section class="card">
<h1>${t('report.title')}</h1>
<p class="sub">${t('report.intro')}</p>
${o.error ? html`<p class="error" role="alert">${t('report.invalid')}</p>` : empty}
<form method="post" action="/s/${o.slug}/report?lang=${o.locale}">
<fieldset><legend>${t('report.reason')}</legend>${reasons}</fieldset>
<label for="details">${t('report.details')}</label>
<textarea id="details" name="details" rows="4" maxlength="1000" dir="auto">${o.details ?? ''}</textarea>
<button class="btn" type="submit">${t('report.submit')}</button>
</form>
</section>`,
  });
}

export function renderReportThanks(o: { slug: string; locale: Locale; baseUrl: string }): string {
  const t = translator(o.locale);
  return layout({
    locale: o.locale, title: t('report.thanks.title'), brand: true, baseUrl: o.baseUrl,
    body: html`<section class="status"><h1>${t('report.thanks.title')}</h1><p class="sub">${t('report.thanks.body')}</p></section>`,
  });
}
