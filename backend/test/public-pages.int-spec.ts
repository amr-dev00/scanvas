import { QueryTypes } from 'sequelize';
import { AbuseReport } from '../src/reports/abuse-report.entity';
import { Scan } from '../src/scans/scan.entity';
import { Account, account } from './utils/accounts';
import { binary, pdfBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CSP = "default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; script-src 'self'; style-src 'self' 'unsafe-inline'";

describe('hosted pages', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  async function hosted(
    type: string,
    data: Record<string, unknown>,
    opts: { owner?: Account; plan?: 'trial' | 'paid'; locale?: 'ar' | 'en'; hideFooter?: boolean } = {},
  ) {
    const owner = opts.owner ?? (await account(ctx, { plan: opts.plan, locale: opts.locale }));
    const res = await owner.agent.post('/api/codes').send({ type, name: 'Test', page: { data }, hideFooter: opts.hideFooter });
    if (res.status !== 201) throw new Error(`create failed: ${JSON.stringify(res.body)}`);
    return { owner, code: res.body.code as { id: string; slug: string } };
  }

  async function waitForScans(qrCodeId: string, count: number): Promise<Scan[]> {
    const deadline = Date.now() + 3000;
    for (;;) {
      const rows = await Scan.findAll({ where: { qrCodeId } });
      if (rows.length >= count) return rows;
      if (Date.now() > deadline) throw new Error(`expected ${count} scans, found ${rows.length}`);
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  const settle = () => new Promise((r) => setTimeout(r, 150));

  it('redirects a dynamic website and records the scan without the IP', async () => {
    const { code } = await hosted('website_dynamic', { url: 'https://example.com/menu' });
    const res = await ctx.http().get(`/s/${code.slug}`)
      .set('User-Agent', IPHONE).set('CF-IPCountry', 'eg').set('Referer', 'https://instagram.com/').set('X-Forwarded-For', '203.0.113.7');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('https://example.com/menu');
    expect(res.headers['cache-control']).toBe('no-store');

    const [scan] = await waitForScans(code.id, 1);
    expect(scan).toMatchObject({ device: 'ios', country: 'EG', referrer: 'https://instagram.com/' });
    const rows = await ctx.sequelize.query('SELECT * FROM scans', { type: QueryTypes.SELECT });
    expect(Object.keys(rows[0] as object).sort()).toEqual(['country', 'device', 'id', 'qr_code_id', 'referrer', 'scanned_at']);
    expect(JSON.stringify(rows)).not.toContain('203.0.113.7');
  });

  it('counts one scan per IP per code within 30 seconds', async () => {
    const { owner, code } = await hosted('website_dynamic', { url: 'https://example.com' });
    const other = (await hosted('website_dynamic', { url: 'https://example.org' }, { owner })).code;
    const visit = (slug: string, ip: string) => ctx.http().get(`/s/${slug}`).set('X-Forwarded-For', ip);
    await visit(code.slug, '198.51.100.1');
    await visit(code.slug, '198.51.100.1');
    await visit(code.slug, '198.51.100.2');
    await visit(other.slug, '198.51.100.1');
    await waitForScans(code.id, 2);
    await waitForScans(other.id, 1);
    await settle();
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(2);
  });

  it('serves a pdf page with the cache, CSP and privacy headers', async () => {
    const owner = await account(ctx);
    const fileId = (await uploadFile(owner.agent, 'pdf', pdfBytes(), 'menu.pdf')).body.upload.id;
    const { code } = await hosted('pdf', { fileId, title: 'Dinner menu' }, { owner });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.headers['cache-control']).toBe('public, max-age=60');
    expect(res.headers['content-security-policy']).toBe(CSP);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.text).toContain('Dinner menu');
    expect(res.text).toContain(`href="/s-assets/u/${fileId}"`);
    expect(res.text).toContain('<script src="/s-assets/page.js" defer></script>');
    await waitForScans(code.id, 1);
  });

  it('picks the language from ?lang, then Accept-Language, then the owner', async () => {
    const { code } = await hosted('vcard', { name: 'Ana' }, { locale: 'ar' });
    const page = (q = '', lang?: string) => {
      const req = ctx.http().get(`/s/${code.slug}${q}`);
      return lang ? req.set('Accept-Language', lang) : req;
    };
    expect((await page()).text).toContain('dir="rtl"');
    expect((await page('', 'en-US,en;q=0.9')).text).toContain('<html lang="en" dir="ltr"');
    expect((await page('?lang=ar', 'en-US')).text).toContain('حفظ جهة الاتصال');
    expect((await page('?lang=en')).text).toContain('Save contact');
  });

  it('sends phones to their app store and shows everyone else the page', async () => {
    const { code } = await hosted('app_store', {
      appName: 'Scanvas', iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=io.scanvas',
    });
    const ios = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', IPHONE);
    expect(ios.status).toBe(302);
    expect(ios.headers.location).toBe('https://apps.apple.com/app/id1');
    const android = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', ANDROID);
    expect(android.headers.location).toBe('https://play.google.com/store/apps/details?id=io.scanvas');
    const desktop = await ctx.http().get(`/s/${code.slug}`).set('User-Agent', DESKTOP);
    expect(desktop.status).toBe(200);
    expect(desktop.text).toContain('Download on the App Store');
    expect(desktop.text).toContain('Get it on Google Play');
    expect(desktop.headers.vary).toContain('User-Agent');

    const iosOnly = (await hosted('app_store', { appName: 'X', iosUrl: 'https://apps.apple.com/app/id2' })).code;
    expect((await ctx.http().get(`/s/${iosOnly.slug}`).set('User-Agent', ANDROID)).status).toBe(200);
  });

  it('serves the vCard download for business cards only', async () => {
    const { code } = await hosted('vcard', { name: 'Ana Ali', company: 'Studio', phones: ['+20 100 000 0000'] });
    const page = await ctx.http().get(`/s/${code.slug}`);
    expect(page.text).toContain(`href="/s/${code.slug}/contact.vcf"`);
    const card = await ctx.http().get(`/s/${code.slug}/contact.vcf`);
    expect(card.status).toBe(200);
    expect(card.headers['content-type']).toBe('text/vcard; charset=utf-8');
    expect(card.headers['content-disposition']).toBe('attachment; filename="contact.vcf"');
    expect(card.text.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
    expect(card.text).toContain('FN:Ana Ali\r\n');
    expect(card.text).toContain('TEL;TYPE=CELL:+20 100 000 0000\r\n');

    const other = (await hosted('website_dynamic', { url: 'https://example.com' })).code;
    expect((await ctx.http().get(`/s/${other.slug}/contact.vcf`)).status).toBe(404);
    expect((await ctx.http().get('/s/zzzzzzz/contact.vcf')).status).toBe(404);
  });

  // Review Focus 4
  it('shows 404 and 410 pages in both languages; odd slugs are 404 and capitals still work', async () => {
    const missing = await ctx.http().get('/s/zzzzzzz');
    expect(missing.status).toBe(404);
    expect(missing.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(missing.text).toContain('Page not found');
    const missingAr = await ctx.http().get('/s/zzzzzzz').set('Accept-Language', 'ar-EG,ar;q=0.9');
    expect(missingAr.text).toContain('dir="rtl"');
    expect(missingAr.text).toContain('الصفحة غير موجودة');
    for (const bad of ['ABC', 'x'.repeat(300), "a'b%22c", '..%2F..%2Fetc', 'abc1234']) {
      const res = await ctx.http().get(`/s/${bad}`);
      expect(res.status).toBe(404);
      expect(res.text).toContain('Page not found');
    }

    const { owner, code } = await hosted('website_dynamic', { url: 'https://example.com' });
    expect((await ctx.http().get(`/s/${code.slug.toUpperCase()}`)).status).toBe(302);
    await waitForScans(code.id, 1);

    await owner.agent.post(`/api/codes/${code.id}/toggle`).send({ active: false });
    const off = await ctx.http().get(`/s/${code.slug}`).set('X-Forwarded-For', '198.51.100.9');
    expect(off.status).toBe(410);
    expect(off.text).toContain('This code is inactive');
    expect((await ctx.http().get(`/s/${code.slug}?lang=ar`)).text).toContain('هذا الرمز غير مفعّل');
    await settle();
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(1);
  });

  it("takes a disabled account's pages offline", async () => {
    const { owner, code } = await hosted('vcard', { name: 'Ana' });
    await owner.user.update({ disabledAt: new Date() });
    expect((await ctx.http().get(`/s/${code.slug}`)).status).toBe(410);
  });

  // Review Focus 3
  it('keeps pages live after the trial ends', async () => {
    const { owner, code } = await hosted('vcard', { name: 'Ana' });
    await owner.user.update({ plan: 'expired' });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Ana');
    expect((await ctx.http().get(`/s/${code.slug}/contact.vcf`)).status).toBe(200);
  });

  it('shows Made with Scanvas unless a paid owner hid it', async () => {
    const trial = (await hosted('vcard', { name: 'Ana' }, { hideFooter: true })).code;
    const paidHidden = (await hosted('vcard', { name: 'Ana' }, { plan: 'paid', hideFooter: true })).code;
    const paidShown = (await hosted('vcard', { name: 'Ana' }, { plan: 'paid' })).code;
    const text = async (slug: string) => (await ctx.http().get(`/s/${slug}`)).text;
    expect(await text(trial.slug)).toContain('Made with Scanvas');
    expect(await text(paidHidden.slug)).not.toContain('Made with Scanvas');
    expect(await text(paidShown.slug)).toContain('Made with Scanvas');
    expect(await text(paidHidden.slug)).toContain('Report this page');
  });

  // Review Focus 1
  it('renders hostile content as plain text', async () => {
    const evil = '<script>alert(1)</script>"><img src=x onerror=alert(1)>';
    const { code } = await hosted('vcard', { name: evil, company: evil, note: evil });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.text).not.toContain('<script>alert');
    expect(res.text).not.toContain('<img src=x');
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('renders a payment page with copy buttons and a map', async () => {
    const { code } = await hosted('payment', {
      businessName: 'Taweena',
      methods: [{ kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' }],
      branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=1' }],
    });
    const res = await ctx.http().get(`/s/${code.slug}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('data-copy="taweena@instapay"');
    expect(res.text).toContain('href="https://ipn.eg/S/taweena"');
    expect(res.text).toContain('<iframe class="map" src="https://www.google.com/maps/embed?pb=1"');
  });

  it('takes an abuse report from the public form', async () => {
    const { code } = await hosted('vcard', { name: 'Ana' });
    const form = await ctx.http().get(`/s/${code.slug}/report`);
    expect(form.status).toBe(200);
    expect(form.headers['cache-control']).toBe('no-store');
    expect(form.text).toContain(`action="/s/${code.slug}/report?lang=en"`);

    const sent = await ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'scam', details: 'Fake bank details' });
    expect(sent.status).toBe(201);
    expect(sent.text).toContain('Thank you');
    const reports = await AbuseReport.findAll();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ qrCodeId: code.id, reason: 'scam', details: 'Fake bank details', status: 'open' });

    const bad = await ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'spam' });
    expect(bad.status).toBe(400);
    expect(bad.text).toContain('Please choose a reason.');
    expect(await AbuseReport.count()).toBe(1);
    expect((await ctx.http().post('/s/zzzzzzz/report').type('form').send({ reason: 'scam' })).status).toBe(404);
    expect((await ctx.http().get('/s/zzzzzzz/report')).status).toBe(404);
    expect(await Scan.count({ where: { qrCodeId: code.id } })).toBe(0);
  });

  it('serves the copy script', async () => {
    const js = await ctx.http().get('/s-assets/page.js').buffer(true).parse(binary);
    expect(js.status).toBe(200);
    expect(js.headers['content-type']).toBe('application/javascript; charset=utf-8');
    expect(js.headers['x-content-type-options']).toBe('nosniff');
    expect(js.body.toString()).toContain('data-copy');
  });
});
