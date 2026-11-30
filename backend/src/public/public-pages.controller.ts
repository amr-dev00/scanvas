import { Body, Controller, Get, Logger, Param, Post, Req, Res } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { DEFAULT_THEME } from '../pages/page.types';
import type { HostedType } from '../qr-codes/qr-types';
import { QrCode } from '../qr-codes/qr-code.entity';
import { ScanRecorder } from '../scans/scan-recorder.service';
import { isSafeUrl, WEB_SCHEMES } from '../shared/content/checker';
import type { Locale } from '../users/user.types';
import { NO_STORE, PAGE_CACHE, pageHeaders } from './page-headers';
import { PublicPagesService } from './public-pages.service';
import { parseReport } from './report-input';
import { appStoreRedirect, countryFrom, deviceFromUa, pickLocale, referrerFrom } from './request-info';
import { renderHostedPage } from './templates/hosted-pages';
import { renderReportForm, renderReportThanks, renderStatusPage, StatusKind } from './templates/status-pages';
import { buildVcard, vcardFromPage } from './vcard';

/**
 * Hosted pages behind printed QR codes. Never rate-limited: many phones share one carrier NAT address,
 * and scan counts are protected by de-duplication instead.
 */
@Public()
@SkipThrottle({ default: true, ip: true })
@Controller('s')
export class PublicPagesController {
  private readonly logger = new Logger('PublicPages');

  constructor(
    private readonly pages: PublicPagesService,
    private readonly recorder: ScanRecorder,
  ) {}

  @Get(':slug')
  async show(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const locale = this.locale(req, code);
      if (!this.pages.isLive(code)) return this.status(res, 410, 'inactive', locale);

      const device = deviceFromUa(req.get('user-agent'));
      this.recorder.record({
        qrCodeId: code.id,
        slug: code.slug!,
        ip: req.ip,
        device,
        country: countryFrom(req.get('cf-ipcountry')),
        referrer: referrerFrom(req.get('referer')),
      });

      const data = code.page?.data ?? {};
      const target =
        code.type === 'website_dynamic' ? (isSafeUrl(data.url, WEB_SCHEMES) ? data.url : null)
        : code.type === 'app_store' ? appStoreRedirect(data, device)
        : null;
      if (target) {
        res.set({ 'Cache-Control': NO_STORE, 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Content-Type-Options': 'nosniff' });
        return res.redirect(302, target);
      }

      const page = renderHostedPage({
        type: code.type as HostedType,
        slug: code.slug!,
        data,
        theme: code.page?.theme ?? DEFAULT_THEME,
        locale,
        brand: this.pages.showBrand(code),
        baseUrl: this.pages.baseUrl,
      });
      const vary = code.type === 'app_store' ? 'Accept-Language, User-Agent' : 'Accept-Language';
      res.status(200).set(pageHeaders(PAGE_CACHE, vary)).send(page);
    });
  }

  @Get(':slug/contact.vcf')
  async contact(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code || code.type !== 'vcard') return this.status(res, 404, 'notFound', this.locale(req, code));
      if (!this.pages.isLive(code)) return this.status(res, 410, 'inactive', this.locale(req, code));
      res
        .status(200)
        .set({
          'Content-Type': 'text/vcard; charset=utf-8',
          'Content-Disposition': 'attachment; filename="contact.vcf"',
          'Cache-Control': PAGE_CACHE,
          'X-Content-Type-Options': 'nosniff',
        })
        .send(buildVcard(vcardFromPage(code.page?.data ?? {})));
    });
  }

  @Get(':slug/report')
  async reportForm(@Param('slug') slug: string, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const html = renderReportForm({ slug: code.slug!, locale: this.locale(req, code), baseUrl: this.pages.baseUrl });
      res.status(200).set(pageHeaders(NO_STORE)).send(html);
    });
  }

  @SkipThrottle({ default: false, ip: false })
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post(':slug/report')
  async report(@Param('slug') slug: string, @Body() body: Record<string, unknown>, @Req() req: Request, @Res() res: Response): Promise<void> {
    await this.guard(req, res, async () => {
      const code = await this.pages.findBySlug(slug);
      if (!code) return this.status(res, 404, 'notFound', this.locale(req));
      const locale = this.locale(req, code);
      const input = parseReport(body);
      if (!input) {
        const details = typeof body?.details === 'string' ? body.details.slice(0, 1000) : '';
        const html = renderReportForm({ slug: code.slug!, locale, baseUrl: this.pages.baseUrl, error: true, details });
        return void res.status(400).set(pageHeaders(NO_STORE)).send(html);
      }
      await this.pages.createReport(code, input);
      res.status(201).set(pageHeaders(NO_STORE)).send(renderReportThanks({ slug: code.slug!, locale, baseUrl: this.pages.baseUrl }));
    });
  }

  /** ?lang, then Accept-Language, then the owner's language (English when there is no code). */
  private locale(req: Request, code?: QrCode | null): Locale {
    return pickLocale(req.query.lang, req.get('accept-language'), code?.owner?.locale ?? 'en');
  }

  private status(res: Response, httpStatus: number, kind: StatusKind, locale: Locale): void {
    const cache = httpStatus >= 500 ? NO_STORE : PAGE_CACHE;
    res.status(httpStatus).set(pageHeaders(cache)).send(renderStatusPage(kind, locale, this.pages.baseUrl));
  }

  /** Visitors get the error page, never the JSON API error. */
  private async guard(req: Request, res: Response, work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
    } catch (err) {
      this.logger.error(`Hosted page failed for ${req.path}`, (err as Error)?.stack);
      if (!res.headersSent) this.status(res, 500, 'error', this.locale(req));
    }
  }
}
