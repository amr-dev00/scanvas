import { randomUUID } from 'crypto';
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { SavedStyle } from '../src/styles/saved-style.entity';
import { account } from './utils/accounts';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('saved styles', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('saves, lists and deletes my styles, on any plan, and records style.save', async () => {
    const { agent, user } = await account(ctx, { plan: 'expired' });
    const first = await agent.post('/api/styles').send({ name: ' Brand ', style: { dots: 'rounded', fg: '#111111' } });
    expect(first.status).toBe(201);
    expect(first.body.style).toMatchObject({ name: 'Brand', style: { dots: 'rounded', fg: '#111111' } });
    const second = (await agent.post('/api/styles').send({ name: 'Dark', style: {} })).body.style;

    const list = (await agent.get('/api/styles')).body.styles;
    expect(list.map((s: { id: string }) => s.id)).toEqual([second.id, first.body.style.id]);

    expect((await agent.delete(`/api/styles/${second.id}`)).status).toBe(204);
    expect((await agent.get('/api/styles')).body.styles).toHaveLength(1);
    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'style.save' } });
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.meta.name).sort()).toEqual(['Brand', 'Dark']);
  });

  it('rejects a style that is missing, not an object, or over 8 KB, and a missing name', async () => {
    const { agent } = await account(ctx);
    expect((await agent.post('/api/styles').send({ name: 'x' })).body.error.fields).toEqual({ style: 'invalid' });
    expect((await agent.post('/api/styles').send({ name: 'x', style: [1, 2] })).body.error.fields).toEqual({ style: 'invalid' });
    const big = await agent.post('/api/styles').send({ name: 'x', style: { a: 'x'.repeat(9000) } });
    expect(big.status).toBe(400);
    expect(big.body.error.fields).toEqual({ style: 'too_large' });
    const noName = await agent.post('/api/styles').send({ name: '  ', style: {} });
    expect(Object.keys(noName.body.error.fields)).toEqual(['name']);
    expect(await SavedStyle.count()).toBe(0);
  });

  it("cannot see or delete another user's style", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const style = (await a.agent.post('/api/styles').send({ name: 'Mine', style: {} })).body.style;
    expect((await b.agent.get('/api/styles')).body.styles).toEqual([]);
    for (const id of [style.id, randomUUID(), 'not-a-uuid']) {
      const res = await b.agent.delete(`/api/styles/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect(await SavedStyle.count()).toBe(1);
  });

  it('caps saved styles at 50 per user', async () => {
    const { agent, user } = await account(ctx);
    await SavedStyle.bulkCreate(Array.from({ length: 50 }, (_, i) => ({ userId: user.id, name: `S${i}`, style: {} })) as any[]);
    const res = await agent.post('/api/styles').send({ name: 'One more', style: {} });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LIMIT_REACHED');
  });

  it('needs a session', async () => {
    expect((await ctx.http().get('/api/styles')).status).toBe(401);
  });

  // Independent review: parallel saves went past the limit
  it('holds the saved style limit when saves arrive at the same time', async () => {
    const { agent, user } = await account(ctx);
    await SavedStyle.bulkCreate(Array.from({ length: 48 }, (_, i) => ({ userId: user.id, name: `s${i}`, style: {} })) as any);
    const results = await Promise.all(Array.from({ length: 10 }, () => agent.post('/api/styles').send({ name: 'x', style: {} })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect(results.filter((r) => r.body.error?.code === 'LIMIT_REACHED')).toHaveLength(8);
    expect(await SavedStyle.count({ where: { userId: user.id } })).toBe(50);
  });
});
