import { ActivityEvent } from '../src/activity/activity-event.entity';
import { QrCode } from '../src/qr-codes/qr-code.entity';
import { SLUG_RE } from '../src/qr-codes/slug';
import { Scan } from '../src/scans/scan.entity';
import { account } from './utils/accounts';
import { pdfBytes, pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const website = { type: 'website', name: 'Site', content: { url: 'https://example.com' } };
const dynamic = { type: 'website_dynamic', name: 'Menu link', page: { data: { url: 'https://example.com/menu' } } };
const DAY = 24 * 60 * 60 * 1000;

describe('codes API', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('saves a static code without a slug on every plan, verified or not', async () => {
    for (const opts of [{ plan: 'trial' }, { plan: 'paid' }, { plan: 'expired' }, { verified: false }] as const) {
      const { agent } = await account(ctx, opts);
      const res = await agent.post('/api/codes').send(website);
      expect(res.status).toBe(201);
      expect(res.body.code).toMatchObject({
        kind: 'static', type: 'website', name: 'Site', slug: null, url: null,
        content: { url: 'https://example.com' }, page: null, scanCount: 0, isActive: true, hideFooter: false,
      });
    }
  });

  it('creates a hosted code with a 7-character slug, its page and the default theme', async () => {
    const { agent, user } = await account(ctx);
    const res = await agent.post('/api/codes').send(dynamic);
    expect(res.status).toBe(201);
    const code = res.body.code;
    expect(code.slug).toMatch(SLUG_RE);
    expect(code.url).toBe(`http://localhost:3000/s/${code.slug}`);
    expect(code.content).toEqual({});
    expect(code.page).toEqual({ data: { url: 'https://example.com/menu' }, theme: { accent: '#2563eb', mode: 'light' } });
    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'qr.create' } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ targetType: 'qr_code', targetId: code.id, meta: { type: 'website_dynamic', kind: 'hosted' } });
  });

  it('returns field errors for bad content, page data, theme, style and type, and saves nothing', async () => {
    const { agent } = await account(ctx);
    const bad = await agent.post('/api/codes').send({ ...website, content: { url: 'javascript:alert(1)' }, style: 'big' });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toEqual({
      code: 'VALIDATION_FAILED', message: 'Invalid input', fields: { 'content.url': 'invalid_url', style: 'invalid' },
    });

    const payment = await agent.post('/api/codes').send({
      type: 'payment', name: 'Pay',
      page: {
        data: { businessName: 'T', methods: [{ kind: 'cash' }], branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/embed' }] },
        theme: { accent: 'red' },
      },
    });
    expect(payment.body.error.fields).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url', 'page.theme.accent': 'invalid' });

    const type = await agent.post('/api/codes').send({ type: 'event', name: 'x' });
    expect(type.status).toBe(400);
    expect(Object.keys(type.body.error.fields)).toEqual(['type']);

    const missing = await agent.post('/api/codes').send({ type: 'pdf', name: 'x' });
    expect(missing.body.error.fields).toEqual({ 'page.data': 'required' });

    const notObject = await agent.post('/api/codes').send({ type: 'pdf', name: 'x', page: 'nope' });
    expect(notObject.body.error.fields).toEqual({ page: 'invalid', 'page.data': 'required' });

    expect(await QrCode.count()).toBe(0);
  });

  it('enforces the trial quota of hosted codes and email verification', async () => {
    const { agent } = await account(ctx);
    for (let i = 0; i < 10; i++) expect((await agent.post('/api/codes').send(dynamic)).status).toBe(201);
    const over = await agent.post('/api/codes').send(dynamic);
    expect(over.status).toBe(403);
    expect(over.body.error.code).toBe('QUOTA_REACHED');
    expect((await agent.post('/api/codes').send(website)).status).toBe(201);

    const unverified = await account(ctx, { verified: false });
    const blocked = await unverified.agent.post('/api/codes').send(dynamic);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  // Review Focus 3
  it('an expired plan locks hosted edits but still allows toggling, deleting and static codes', async () => {
    const { agent, user } = await account(ctx);
    const hosted = (await agent.post('/api/codes').send(dynamic)).body.code;
    const saved = (await agent.post('/api/codes').send(website)).body.code;
    await user.update({ plan: 'expired' });

    const edit = await agent.patch(`/api/codes/${hosted.id}`).send({ name: 'New name' });
    expect(edit.status).toBe(403);
    expect(edit.body.error.code).toBe('PLAN_LOCKED');
    expect((await agent.post('/api/codes').send(dynamic)).body.error.code).toBe('PLAN_LOCKED');

    const staticEdit = await agent.patch(`/api/codes/${saved.id}`).send({ content: { url: 'https://new.example' } });
    expect(staticEdit.status).toBe(200);
    expect(staticEdit.body.code.content).toEqual({ url: 'https://new.example' });
    expect((await agent.post('/api/codes').send(website)).status).toBe(201);

    const off = await agent.post(`/api/codes/${hosted.id}/toggle`).send({ active: false });
    expect(off.status).toBe(200);
    expect(off.body.code.isActive).toBe(false);
    expect((await agent.get(`/api/codes/${hosted.id}/stats`)).status).toBe(200);
    expect((await agent.delete(`/api/codes/${hosted.id}`)).status).toBe(204);
    expect(await QrCode.count({ where: { id: hosted.id } })).toBe(0);
  });

  // Review Focus 4
  it("hides other users' codes and treats malformed ids as not found", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const code = (await a.agent.post('/api/codes').send(dynamic)).body.code;
    const responses = await Promise.all([
      b.agent.get(`/api/codes/${code.id}`),
      b.agent.patch(`/api/codes/${code.id}`).send({ name: 'mine now' }),
      b.agent.delete(`/api/codes/${code.id}`),
      b.agent.post(`/api/codes/${code.id}/toggle`).send({ active: false }),
      b.agent.post(`/api/codes/${code.id}/downloaded`).send({}),
      b.agent.get(`/api/codes/${code.id}/stats`),
      a.agent.get('/api/codes/not-a-uuid'),
      a.agent.get(`/api/codes/${encodeURIComponent(`${code.id}'; DROP TABLE qr_codes;--`)}`),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect((await b.agent.get('/api/codes')).body.codes).toEqual([]);
    const mine = await a.agent.get(`/api/codes/${code.id}`);
    expect(mine.body.code).toMatchObject({ name: 'Menu link', isActive: true });
  });

  // Review Focus 2
  it("rejects page data that points at another user's upload or the wrong kind of file", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const theirPdf = (await uploadFile(b.agent, 'pdf', pdfBytes(), 'b.pdf')).body.upload.id;
    const myImage = (await uploadFile(a.agent, 'image', pngBytes(), 'a.png')).body.upload.id;
    const myPdf = (await uploadFile(a.agent, 'pdf', pdfBytes(), 'a.pdf')).body.upload.id;
    const pdfCode = (data: Record<string, unknown>) => a.agent.post('/api/codes').send({ type: 'pdf', name: 'Menu', page: { data: { title: 'Menu', ...data } } });

    expect((await pdfCode({ fileId: theirPdf })).body.error.fields).toEqual({ 'page.data.fileId': 'unknown_upload' });
    expect((await pdfCode({ fileId: myImage })).body.error.fields).toEqual({ 'page.data.fileId': 'unknown_upload' });
    expect((await pdfCode({ fileId: myPdf, coverId: theirPdf })).body.error.fields).toEqual({ 'page.data.coverId': 'unknown_upload' });
    const created = await pdfCode({ fileId: myPdf, coverId: myImage });
    expect(created.status).toBe(201);
    expect(created.body.code.page.data).toEqual({ fileId: myPdf, title: 'Menu', coverId: myImage });
  });

  it('updates name, style, footer, page data and theme, keeps the slug and records activity', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    const res = await agent.patch(`/api/codes/${code.id}`).send({
      name: ' Renamed ', hideFooter: true, style: { dots: 'rounded' },
      page: { data: { url: 'https://example.com/new' }, theme: { accent: '#FF5500', mode: 'dark' } },
    });
    expect(res.status).toBe(200);
    expect(res.body.code).toMatchObject({
      name: 'Renamed', slug: code.slug, hideFooter: true, style: { dots: 'rounded' },
      page: { data: { url: 'https://example.com/new' }, theme: { accent: '#ff5500', mode: 'dark' } },
    });

    const themeOnly = await agent.patch(`/api/codes/${code.id}`).send({ page: { theme: { mode: 'light' } } });
    expect(themeOnly.body.code.page).toEqual({ data: { url: 'https://example.com/new' }, theme: { accent: '#2563eb', mode: 'light' } });

    const bad = await agent.patch(`/api/codes/${code.id}`).send({ page: { data: { url: 'ftp://x.example' } } });
    expect(bad.status).toBe(400);
    expect(bad.body.error.fields).toEqual({ 'page.data.url': 'invalid_url' });

    const events = await ActivityEvent.findAll({ where: { userId: user.id } });
    const update = events.find((e) => e.action === 'qr.update');
    expect(update!.meta).toEqual({ fields: ['name', 'style', 'hideFooter'] });
    expect(events.filter((e) => e.action === 'page.update')).toHaveLength(2);
  });

  it('lists codes newest first with scan counts, and filters by type', async () => {
    const { agent } = await account(ctx);
    const first = (await agent.post('/api/codes').send(dynamic)).body.code;
    const second = (await agent.post('/api/codes').send(website)).body.code;
    await Scan.bulkCreate([{ qrCodeId: first.id, device: 'ios' }, { qrCodeId: first.id, device: 'android' }] as any[]);

    const list = (await agent.get('/api/codes')).body.codes;
    expect(list.map((c: { id: string }) => c.id)).toEqual([second.id, first.id]);
    expect(list.map((c: { scanCount: number }) => c.scanCount)).toEqual([0, 2]);
    expect(list[1].page.data).toEqual({ url: 'https://example.com/menu' });
    const filtered = (await agent.get('/api/codes?type=website')).body.codes;
    expect(filtered.map((c: { id: string }) => c.id)).toEqual([second.id]);
    expect((await agent.get('/api/codes?type=event')).status).toBe(400);
    expect((await agent.get(`/api/codes/${first.id}`)).body.code.scanCount).toBe(2);
  });

  it('toggles, records downloads and returns 30 days of scan stats', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({ active: false })).body.code.isActive).toBe(false);
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({ active: true })).body.code.isActive).toBe(true);
    expect((await agent.post(`/api/codes/${code.id}/toggle`).send({})).status).toBe(400);
    expect((await agent.post(`/api/codes/${code.id}/downloaded`).send({ format: 'svg' })).status).toBe(204);
    expect((await agent.post(`/api/codes/${code.id}/downloaded`).send({ format: 'exe' })).status).toBe(400);

    const now = Date.now();
    await Scan.bulkCreate([
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now) },
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now - 2 * DAY) },
      { qrCodeId: code.id, device: 'ios', scannedAt: new Date(now - 40 * DAY) },
    ] as any[]);
    const stats = (await agent.get(`/api/codes/${code.id}/stats`)).body.stats;
    expect(stats.total).toBe(3);
    expect(stats.days).toHaveLength(30);
    expect(stats.days[29]).toEqual({ date: new Date(now).toISOString().slice(0, 10), count: 1 });
    expect(stats.days.reduce((sum: number, d: { count: number }) => sum + d.count, 0)).toBe(2);

    const events = await ActivityEvent.findAll({ where: { userId: user.id }, order: [['createdAt', 'ASC']] });
    expect(events.filter((e) => e.action === 'qr.toggle').map((e) => e.meta)).toEqual([{ active: false }, { active: true }]);
    expect(events.find((e) => e.action === 'qr.download')!.meta).toEqual({ format: 'svg' });
  });

  it('deletes a code with its page and scans and records qr.delete', async () => {
    const { agent, user } = await account(ctx);
    const code = (await agent.post('/api/codes').send(dynamic)).body.code;
    await Scan.create({ qrCodeId: code.id, device: 'other' } as any);
    expect((await agent.delete(`/api/codes/${code.id}`)).status).toBe(204);
    expect(await Scan.count()).toBe(0);
    expect((await agent.get(`/api/codes/${code.id}`)).status).toBe(404);
    const deleted = await ActivityEvent.findOne({ where: { userId: user.id, action: 'qr.delete' } });
    expect(deleted!.meta).toEqual({ type: 'website_dynamic' });
  });

  // Independent review: parallel creates all counted before any of them inserted
  it('holds the trial quota when creates arrive at the same time', async () => {
    const { agent, user } = await account(ctx);
    const results = await Promise.all(Array.from({ length: 25 }, () => agent.post('/api/codes').send(dynamic)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.body.error?.code === 'QUOTA_REACHED')).toHaveLength(15);
    expect(await QrCode.count({ where: { userId: user.id, kind: 'hosted' } })).toBe(10);
  });
});
