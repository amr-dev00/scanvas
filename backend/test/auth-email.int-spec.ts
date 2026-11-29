import { User } from '../src/users/user.entity';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const signup = { email: 'ana@example.com', password: 'longenough1', name: 'Ana' };
const DAY = 24 * 60 * 60 * 1000;

describe('email verification and password reset', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(async () => { await resetDb(ctx.sequelize); ctx.mail.sent = []; });
  afterAll(() => ctx.close());

  it('verifying starts the 14-day trial', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const token = ctx.mail.tokenFrom(await ctx.mail.waitFor(signup.email, 'Confirm your Scanvas email'));
    const before = Date.now();
    const res = await ctx.http().post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.user.emailVerified).toBe(true);
    const ends = new Date(res.body.user.trialEndsAt).getTime();
    expect(ends).toBeGreaterThanOrEqual(before + 14 * DAY - 1000);
    expect(ends).toBeLessThanOrEqual(Date.now() + 14 * DAY + 1000);
  });

  // Review Focus 3
  it('a second click on the same link fails cleanly and does not move the trial', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const token = ctx.mail.tokenFrom(await ctx.mail.waitFor(signup.email, 'Confirm your Scanvas email'));
    const first = await ctx.http().post('/api/auth/verify-email').send({ token });
    const second = await ctx.http().post('/api/auth/verify-email').send({ token });
    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('INVALID_TOKEN');
    const user = await User.findOne({ where: { email: signup.email } });
    expect(user!.emailVerifiedAt).not.toBeNull();
    expect(user!.trialEndsAt!.toISOString()).toBe(first.body.user.trialEndsAt);
  });

  it('resend sends a new link that replaces the old one', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const old = ctx.mail.tokenFrom(await ctx.mail.waitFor(signup.email, 'Confirm your Scanvas email'));
    expect((await agent.post('/api/auth/resend-verification')).status).toBe(204);
    const fresh = ctx.mail.tokenFrom(ctx.mail.lastTo(signup.email));
    expect(ctx.mail.sent.filter((m) => m.to === signup.email)).toHaveLength(2);
    expect(fresh).not.toBe(old);
    expect((await ctx.http().post('/api/auth/verify-email').send({ token: old })).status).toBe(400);
    expect((await ctx.http().post('/api/auth/verify-email').send({ token: fresh })).status).toBe(200);
  });

  it('password reset changes the password and ends existing sessions', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'ANA@example.com' })).status).toBe(204);
    const mail = await ctx.mail.waitFor(signup.email, 'Reset your Scanvas password');
    expect(mail.subject).toBe('Reset your Scanvas password');
    const token = ctx.mail.tokenFrom(mail);

    const reset = await ctx.http().post('/api/auth/reset-password').send({ token, password: 'brand-new-pass' });
    expect(reset.status).toBe(204);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    expect((await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password })).status).toBe(401);
    expect((await ctx.http().post('/api/auth/login').send({ email: signup.email, password: 'brand-new-pass' })).status).toBe(200);
    expect((await ctx.http().post('/api/auth/reset-password').send({ token, password: 'another-pass1' })).body.error.code).toBe('INVALID_TOKEN');
  });

  // Review Focus 4
  it('forgot-password answers the same for unknown emails and sends nothing', async () => {
    const res = await ctx.http().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(ctx.mail.sent).toHaveLength(0);
  });

  // Final review I1: response time must not reveal whether the email has an account
  it('forgot-password and signup do not wait for the mail server', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    await ctx.mail.waitFor(signup.email);
    ctx.mail.sent = [];
    ctx.mail.delayMs = 1500;
    try {
      let started = Date.now();
      expect((await ctx.http().post('/api/auth/forgot-password').send({ email: signup.email })).status).toBe(204);
      expect(Date.now() - started).toBeLessThan(800);
      started = Date.now();
      expect((await ctx.http().post('/api/auth/signup').send({ ...signup, email: 'slow@x.com' })).status).toBe(201);
      expect(Date.now() - started).toBeLessThan(800);
      await new Promise((r) => setTimeout(r, 1700));
      expect(ctx.mail.lastTo(signup.email)?.subject).toBe('Reset your Scanvas password');
      expect(ctx.mail.lastTo('slow@x.com')?.subject).toBe('Confirm your Scanvas email');
    } finally {
      ctx.mail.delayMs = 0;
    }
  });

  it('reset-password validates the new password', async () => {
    const res = await ctx.http().post('/api/auth/reset-password').send({ token: 'x'.repeat(43), password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toBeDefined();
  });
});
