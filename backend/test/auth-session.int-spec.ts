import { User } from '../src/users/user.entity';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const signup = { email: 'ana@example.com', password: 'longenough1', name: 'Ana' };

function cookieNames(res: { headers: Record<string, any> }): string[] {
  return ((res.headers['set-cookie'] as string[]) ?? []).map((c) => c.split('=')[0]);
}

describe('auth sessions', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(async () => { await resetDb(ctx.sequelize); ctx.mail.sent = []; });
  afterAll(() => ctx.close());

  it('signup creates a trial user, sets both cookies, sends a verification mail', async () => {
    const agent = ctx.http();
    const res = await agent.post('/api/auth/signup').send(signup);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ana@example.com', plan: 'trial', emailVerified: false, trialEndsAt: null });
    expect(cookieNames(res)).toEqual(expect.arrayContaining(['sv_at', 'sv_rt']));
    expect((await ctx.mail.waitFor('ana@example.com')).subject).toBe('Confirm your Scanvas email');
    const me = await agent.get('/api/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ana@example.com');
  });

  it('cookies are httpOnly and the refresh cookie is scoped to /api/auth', async () => {
    const res = await ctx.http().post('/api/auth/signup').send(signup);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const rt = cookies.find((c) => c.startsWith('sv_rt='))!;
    expect(rt).toMatch(/HttpOnly/i);
    expect(rt).toMatch(/Path=\/api\/auth/);
    expect(rt).toMatch(/SameSite=Lax/i);
  });

  // Review Focus 1
  it('treats email case and spaces as the same account', async () => {
    await ctx.http().post('/api/auth/signup').send({ ...signup, email: ' Ana@Example.COM ' });
    const dup = await ctx.http().post('/api/auth/signup').send({ ...signup, email: 'ANA@example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    const login = await ctx.http().post('/api/auth/login').send({ email: 'ana@EXAMPLE.com ', password: signup.password });
    expect(login.status).toBe(200);
  });

  it('login rejects a wrong password with a generic error', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const bad = await ctx.http().post('/api/auth/login').send({ email: signup.email, password: 'wrong-password' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await ctx.http().post('/api/auth/login').send({ email: 'nobody@x.com', password: 'whatever12' });
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('private routes need a session', async () => {
    const res = await ctx.http().get('/api/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('refresh rotates the session and logout ends it', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(cookieNames(refreshed)).toEqual(expect.arrayContaining(['sv_at', 'sv_rt']));
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    expect((await agent.get('/api/me')).status).toBe(401);
  });

  // Review Focus 2
  it('a disabled account is refused even with a valid access cookie and cannot refresh', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    await User.update({ disabledAt: new Date() }, { where: { email: signup.email } });
    const me = await agent.get('/api/me');
    expect(me.status).toBe(403);
    expect(me.body.error.code).toBe('ACCOUNT_DISABLED');
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    const login = await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password });
    expect(login.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  // Review Focus 5
  it('rejects malformed or oversized input with VALIDATION_FAILED', async () => {
    const res = await ctx.http().post('/api/auth/signup').send({ email: 'not-an-email', password: 'x'.repeat(129) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password']);
    const login = await ctx.http().post('/api/auth/login').send({ email: 'a@x.com', password: 'x'.repeat(5000) });
    expect(login.status).toBe(400);
  });

  it('PATCH /api/me updates name and locale only', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const res = await agent.patch('/api/me').send({ name: '  Ana M ', locale: 'ar', plan: 'paid', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Ana M', locale: 'ar', plan: 'trial', role: 'user' });
    const bad = await agent.patch('/api/me').send({ locale: 'fr' });
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('records signup and login activity', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password });
    const [rows] = await ctx.sequelize.query('SELECT action FROM activity_events ORDER BY created_at');
    expect((rows as { action: string }[]).map((r) => r.action)).toEqual(['signup', 'login']);
  });
});
