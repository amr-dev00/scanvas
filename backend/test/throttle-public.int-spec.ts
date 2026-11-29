import { account } from './utils/accounts';
import { pngBytes, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('upload and public page rate limits', () => {
  let ctx: TestContext;
  // A fresh app per test so in-memory rate-limit counters never leak between tests.
  beforeAll(() => { process.env.THROTTLE_DISABLED = 'false'; });
  beforeEach(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.sequelize);
  });
  afterEach(() => ctx.close());
  afterAll(() => { process.env.THROTTLE_DISABLED = 'true'; });

  const createCode = async (type: string, data: Record<string, unknown>) => {
    const { agent } = await account(ctx);
    return (await agent.post('/api/codes').send({ type, name: 'x', page: { data } })).body.code as { slug: string };
  };

  it('allows 30 uploads an hour, then 429', async () => {
    const { agent } = await account(ctx);
    for (let i = 0; i < 30; i++) expect((await uploadFile(agent, 'image', pngBytes(), 'a.png')).status).toBe(201);
    const blocked = await uploadFile(agent, 'image', pngBytes(), 'a.png');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  // Review Focus 5
  it('never rate-limits hosted pages, even for one busy carrier NAT address', async () => {
    const code = await createCode('vcard', { name: 'Ana' });
    const statuses = new Set<number>();
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get(`/s/${code.slug}`)).status);
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get(`/s/${code.slug}/contact.vcf`)).status);
    for (let i = 0; i < 130; i++) statuses.add((await ctx.http().get('/s-assets/page.js')).status);
    expect([...statuses]).toEqual([200]);
  });

  it('allows 5 abuse reports an hour per IP, then 429', async () => {
    const code = await createCode('vcard', { name: 'Ana' });
    const report = () => ctx.http().post(`/s/${code.slug}/report`).type('form').send({ reason: 'scam' });
    for (let i = 0; i < 5; i++) expect((await report()).status).toBe(201);
    expect((await report()).status).toBe(429);
  });
});
