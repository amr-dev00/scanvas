import { createTestApp, TestContext } from './utils/test-app';

describe('GET /api/health', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  afterAll(async () => { await ctx.close(); });

  it('reports ok when the database is reachable', async () => {
    const res = await ctx.http().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
