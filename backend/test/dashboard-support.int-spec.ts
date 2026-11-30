import { QrCode } from '../src/qr-codes/qr-code.entity';
import { account } from './utils/accounts';
import { pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('dashboard support', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('serves the public app settings without a session', async () => {
    const res = await ctx.http().get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ upgradeContact: 'https://wa.me/200000000000', trialHostedQuota: 10 });
  });

  it('previews unsaved, incomplete page data with the real template and stores nothing', async () => {
    const { agent } = await account(ctx, { plan: 'expired', verified: false });
    const res = await agent.post('/api/pages/preview').send({
      type: 'payment', locale: 'ar', theme: { accent: '#AA0000', mode: 'dark' },
      data: { businessName: '<script>alert(1)</script>', methods: [{ kind: 'wallet', provider: 'vodafone', number: '01000000000' }], branches: [{ name: 'x', mapsUrl: 'javascript:alert(1)' }] },
    });
    expect(res.status).toBe(200);
    expect(res.body.html).toContain('lang="ar" dir="rtl" data-mode="dark"');
    expect(res.body.html).toContain('--accent:#aa0000');
    expect(res.body.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.body.html).toContain('01000000000');
    expect(res.body.html).toContain('<base target="_blank">');
    expect(res.body.html).not.toContain('javascript:');
    expect(await QrCode.count()).toBe(0);
  });

  it('previews empty data, hides the footer only for paid owners, and refuses bad requests', async () => {
    const trial = await account(ctx);
    const paid = await account(ctx, { plan: 'paid' });
    const body = { type: 'vcard', locale: 'en', data: {}, hideFooter: true };
    expect((await trial.agent.post('/api/pages/preview').send(body)).body.html).toContain('Made with Scanvas');
    expect((await paid.agent.post('/api/pages/preview').send(body)).body.html).not.toContain('Made with Scanvas');
    expect((await trial.agent.post('/api/pages/preview').send({ ...body, type: 'wifi' })).status).toBe(400);
    expect((await ctx.http().post('/api/pages/preview').send(body)).status).toBe(401);
  });

  it('keeps WiFi names and passwords exactly as typed', async () => {
    const { agent } = await account(ctx);
    const res = await agent.post('/api/codes').send({ type: 'wifi', name: 'W', content: { ssid: ' Cafe ', password: ' pass word ', security: 'WPA' } });
    expect(res.status).toBe(201);
    expect(res.body.code.content).toMatchObject({ ssid: ' Cafe ', password: ' pass word ' });
  });

  it('refuses to delete a logo used by a code style or a saved style', async () => {
    const { agent } = await account(ctx);
    const a = (await uploadFile(agent, 'logo', pngBytes(), 'a.png')).body.upload;
    const b = (await uploadFile(agent, 'logo', pngBytes(), 'b.png')).body.upload;
    const code = (await agent.post('/api/codes').send({ type: 'text', name: 'T', content: { text: 'hi' }, style: { logo: a.url } })).body.code;
    const saved = (await agent.post('/api/styles').send({ name: 'Brand', style: { logo: b.url } })).body.style;
    for (const upload of [a, b]) {
      expect((await agent.delete(`/api/uploads/${upload.id}`)).body.error.code).toBe('UPLOAD_IN_USE');
    }
    await agent.delete(`/api/codes/${code.id}`);
    await agent.delete(`/api/styles/${saved.id}`);
    for (const upload of [a, b]) expect((await agent.delete(`/api/uploads/${upload.id}`)).status).toBe(204);
  });
});
