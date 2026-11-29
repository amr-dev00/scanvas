import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('rate limits', () => {
  let ctx: TestContext;
  // A fresh app per test so rate-limit counters (kept in memory) never leak between tests.
  beforeAll(() => { process.env.THROTTLE_DISABLED = 'false'; });
  beforeEach(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.sequelize);
  });
  afterEach(() => ctx.close());
  afterAll(() => { process.env.THROTTLE_DISABLED = 'true'; });

  it('allows 10 logins per minute per IP, then 429', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await ctx.http().post('/api/auth/login').send({ email: 'a@x.com', password: 'whatever12' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('limits forgot-password per email, not per IP', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'one@x.com' })).status).toBe(204);
    }
    const blocked = await ctx.http().post('/api/auth/forgot-password').send({ email: 'ONE@x.com' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'two@x.com' })).status).toBe(204);
  });

  // Final review I4: one IP must not spray unlimited addresses
  it('also limits forgot-password to 20 per hour per IP across emails', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) {
      statuses.push((await ctx.http().post('/api/auth/forgot-password').send({ email: `spray${i}@x.com` })).status);
    }
    expect(statuses.slice(0, 20).every((s) => s === 204)).toBe(true);
    expect(statuses[20]).toBe(429);
  });

  // Final review I3: resend must not become a mail cannon
  it('limits resend-verification to 3 per hour', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send({ email: 'r@x.com', password: 'longenough1', name: 'R' });
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) statuses.push((await agent.post('/api/auth/resend-verification')).status);
    expect(statuses).toEqual([204, 204, 204, 429]);
  });
});
