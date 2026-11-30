import { MAPS_EMBED_PREFIX } from '../../pages/page-data';
import type { Theme } from '../../pages/page.types';
import type { HostedType } from '../../qr-codes/qr-types';
import { HTTPS_ONLY, WEB_SCHEMES } from '../../shared/content/checker';
import { html, SafeHtml } from '../../shared/html';
import { uploadUrl } from '../../uploads/upload-view';
import type { Locale } from '../../users/user.types';
import { MessageKey, Translate, translator } from '../i18n/messages';
import { layout } from './layout';
import { actionLink, copyButton, Data, empty, hero, image, infoRow, list, records, safeUrl, socialLinks, text, uuid } from './parts';

export interface HostedPageContext {
  type: HostedType;
  slug: string;
  data: Data;
  theme: Theme;
  locale: Locale;
  brand: boolean;
  baseUrl: string;
}

interface Rendered {
  title: string;
  body: SafeHtml;
}

type Render = (data: Data, ctx: HostedPageContext, t: Translate) => Rendered;

// Normally answered with a redirect; this page only shows if the stored link is unusable.
const websiteDynamic: Render = (d, _ctx, t) => {
  const url = safeUrl(d.url, WEB_SCHEMES);
  return { title: url ?? 'Scanvas', body: url ? html`<a class="btn" href="${url}">${t('page.open')}</a>` : empty };
};

const pdf: Render = (d, _ctx, t) => {
  const fileId = uuid(d.fileId);
  return {
    title: text(d.title),
    body: html`${image(d.coverId, 'cover')}
${hero({ title: text(d.title), subtitle: text(d.description) })}
${fileId ? html`<a class="btn" href="${uploadUrl(fileId)}">${t('page.openPdf')}</a>` : empty}`,
  };
};

const appStore: Render = (d, _ctx, t) => {
  const ios = safeUrl(d.iosUrl, HTTPS_ONLY);
  const android = safeUrl(d.androidUrl, HTTPS_ONLY);
  return {
    title: text(d.appName),
    body: html`${hero({ image: image(d.iconId, 'logo'), title: text(d.appName), subtitle: text(d.description) })}
<div class="stack">${ios ? html`<a class="btn" href="${ios}">${t('page.appStore')}</a>` : empty}${
      android ? html`<a class="btn" href="${android}">${t('page.googlePlay')}</a>` : empty
    }</div>`,
  };
};

const telHref = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

const vcard: Render = (d, ctx, t) => {
  const subtitle = [text(d.jobTitle), text(d.company)].filter(Boolean).join(' · ');
  const website = safeUrl(d.website, WEB_SCHEMES);
  const address = text(d.address);
  const note = text(d.note);
  const rows: SafeHtml[] = [
    ...list(d.phones).map(text).filter(Boolean).map((p) => infoRow(t('page.call'), p, [actionLink(telHref(p), t('page.call'), false), copyButton(p, t)])),
    ...list(d.emails).map(text).filter(Boolean).map((e) => infoRow(t('page.email'), e, [actionLink(`mailto:${e}`, t('page.email'), false), copyButton(e, t)])),
    ...(website ? [infoRow(t('page.website'), website, [actionLink(website, t('page.open'))])] : []),
    ...(address ? [infoRow(t('page.address'), address, [copyButton(address, t)])] : []),
  ];
  return {
    title: text(d.name),
    body: html`${hero({ image: image(d.photoId, 'avatar'), title: text(d.name), subtitle })}
<a class="btn" href="/s/${ctx.slug}/contact.vcf">${t('page.saveContact')}</a>
${rows.length ? html`<section class="card">${rows}</section>` : empty}
${note ? html`<section class="card"><p class="note" dir="auto">${note}</p></section>` : empty}
${socialLinks(d.social, t)}`,
  };
};

const portfolio: Render = (d, _ctx, t) => {
  const links = records(d.links)
    .map((l) => ({ url: safeUrl(l.url), label: text(l.label) }))
    .filter((l) => l.url && l.label);
  const gallery = list(d.gallery).map(uuid).filter((id): id is string => id !== null);
  const bio = text(d.bio);
  return {
    title: text(d.name),
    body: html`${hero({ image: image(d.photoId, 'avatar'), title: text(d.name), subtitle: text(d.headline) })}
${bio ? html`<section class="card"><p class="note" dir="auto">${bio}</p></section>` : empty}
${links.length ? html`<nav class="stack">${links.map((l) => html`<a class="btn ghost" href="${l.url}" target="_blank" rel="noopener noreferrer" dir="auto">${l.label}</a>`)}</nav>` : empty}
${gallery.length ? html`<section class="card"><h2>${t('page.gallery')}</h2><div class="gallery">${gallery.map((id) => image(id, 'shot', '', true))}</div></section>` : empty}
${socialLinks(d.social, t)}`,
  };
};

const WALLET_LABELS: Record<string, MessageKey> = {
  vodafone: 'wallet.vodafone', orange: 'wallet.orange', etisalat: 'wallet.etisalat', we: 'wallet.we',
};

const method = (title: string, rows: SafeHtml[]): SafeHtml => html`<div class="method"><h3>${title}</h3>${rows}</div>`;

function paymentMethod(m: Data, t: Translate): SafeHtml | null {
  switch (m.kind) {
    case 'instapay': {
      const address = text(m.address);
      return method(t('method.instapay'), [infoRow('', address, [actionLink(m.link, t('page.open')), copyButton(address, t)])]);
    }
    case 'wallet': {
      const number = text(m.number);
      const label = WALLET_LABELS[text(m.provider)];
      return method(label ? t(label) : t('method.wallet'), [infoRow('', number, [copyButton(number, t)])]);
    }
    case 'bank': {
      const accountName = text(m.accountName);
      const accountNumber = text(m.accountNumber);
      return method(t('method.bank'), [
        infoRow(t('bank.name'), text(m.bankName), []),
        infoRow(t('bank.accountName'), accountName, [copyButton(accountName, t)]),
        infoRow(t('bank.accountNumber'), accountNumber, [copyButton(accountNumber, t)]),
      ]);
    }
    case 'cash': {
      const note = text(m.note);
      return method(t('method.cash'), note ? [html`<p class="note" dir="auto">${note}</p>`] : []);
    }
    default:
      return null;
  }
}

function branch(b: Data, t: Translate): SafeHtml {
  const name = text(b.name);
  const embed = safeUrl(b.embedUrl, HTTPS_ONLY);
  const map = embed && embed.startsWith(MAPS_EMBED_PREFIX)
    ? html`<iframe class="map" src="${embed}" title="${name}" loading="lazy" allowfullscreen></iframe>`
    : empty;
  return html`<div class="branch"><h3 dir="auto">${name}</h3>
${map}
<div class="actions">${actionLink(b.mapsUrl, t('page.directions'))}${actionLink(b.reviewUrl, t('page.review'))}</div></div>`;
}

const payment: Render = (d, _ctx, t) => {
  const methods = records(d.methods).map((m) => paymentMethod(m, t)).filter((m): m is SafeHtml => m !== null);
  const branches = records(d.branches).map((b) => branch(b, t));
  const footerNote = text(d.footerNote);
  return {
    title: text(d.businessName),
    body: html`${hero({ image: image(d.logoId, 'logo'), title: text(d.businessName), subtitle: text(d.description) })}
${methods.length ? html`<section class="card"><h2>${t('page.paymentMethods')}</h2>${methods}</section>` : empty}
${branches.length ? html`<section class="card"><h2>${t('page.branches')}</h2>${branches}</section>` : empty}
${socialLinks(d.social, t)}
${footerNote ? html`<p class="footnote" dir="auto">${footerNote}</p>` : empty}`,
  };
};

const RENDERERS: Record<HostedType, Render> = {
  website_dynamic: websiteDynamic,
  pdf,
  app_store: appStore,
  vcard,
  portfolio,
  payment,
};

export function renderHostedPage(ctx: HostedPageContext): string {
  const t = translator(ctx.locale);
  const { title, body } = RENDERERS[ctx.type](ctx.data, ctx, t);
  return layout({
    locale: ctx.locale,
    title: title || 'Scanvas',
    body,
    theme: ctx.theme,
    brand: ctx.brand,
    reportUrl: `/s/${ctx.slug}/report?lang=${ctx.locale}`,
    baseUrl: ctx.baseUrl,
  });
}
