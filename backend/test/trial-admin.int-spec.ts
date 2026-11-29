import { ActivityEvent } from '../src/activity/activity-event.entity';
import { AdminBootstrapService } from '../src/admin/admin-bootstrap.service';
import { verifyPassword } from '../src/auth/password';
import { TrialExpiryService } from '../src/scheduler/trial-expiry.service';
import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('trial expiry and admin bootstrap', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('expires only trials whose end date has passed and records it', async () => {
    const users = ctx.app.get(UsersService);
    const now = new Date('2026-12-01T00:00:00Z');
    const due = await users.create({ email: 'due@x.com', name: 'D', trialEndsAt: new Date('2026-11-30T00:00:00Z') });
    await users.create({ email: 'future@x.com', name: 'F', trialEndsAt: new Date('2026-12-05T00:00:00Z') });
    await users.create({ email: 'unverified@x.com', name: 'U' });
    await users.create({ email: 'paid@x.com', name: 'P', plan: 'paid', trialEndsAt: new Date('2026-01-01T00:00:00Z') });

    const count = await ctx.app.get(TrialExpiryService).expireTrials(now);
    expect(count).toBe(1);
    const plans = Object.fromEntries((await User.findAll()).map((u) => [u.email, u.plan]));
    expect(plans).toEqual({ 'due@x.com': 'expired', 'future@x.com': 'trial', 'unverified@x.com': 'trial', 'paid@x.com': 'paid' });
    const events = await ActivityEvent.findAll({ where: { action: 'plan.trial_expired' } });
    expect(events.map((e) => e.userId)).toEqual([due.id]);
    expect(await ctx.app.get(TrialExpiryService).expireTrials(now)).toBe(0);
  });

  it('creates the first admin once and never resets its password', async () => {
    process.env.ADMIN_EMAIL = 'Boss@Scanvas.io';
    process.env.ADMIN_INITIAL_PASSWORD = 'initial-pass-1';
    const bootstrap = ctx.app.get(AdminBootstrapService);
    await bootstrap.ensureAdmin();
    const admin = await User.findOne({ where: { email: 'boss@scanvas.io' } });
    expect(admin).toMatchObject({ role: 'admin', plan: 'paid' });
    expect(admin!.emailVerifiedAt).not.toBeNull();

    admin!.passwordHash = null;
    await admin!.save();
    process.env.ADMIN_INITIAL_PASSWORD = 'different-pass-2';
    await bootstrap.ensureAdmin();
    expect(await User.count({ where: { email: 'boss@scanvas.io' } })).toBe(1);
    expect((await User.findOne({ where: { email: 'boss@scanvas.io' } }))!.passwordHash).toBeNull();
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_INITIAL_PASSWORD;
  });

  it('promotes an existing verified user with the admin email', async () => {
    await ctx.app.get(UsersService).create({ email: 'boss@scanvas.io', name: 'Boss', passwordHash: 'h', emailVerifiedAt: new Date() });
    process.env.ADMIN_EMAIL = 'boss@scanvas.io';
    await ctx.app.get(AdminBootstrapService).ensureAdmin();
    expect((await User.findOne({ where: { email: 'boss@scanvas.io' } }))!.role).toBe('admin');
    delete process.env.ADMIN_EMAIL;
  });

  // Final review I6: an attacker who pre-registered the admin address must not be promoted
  it('never promotes an unverified account', async () => {
    await ctx.app.get(UsersService).create({ email: 'boss@scanvas.io', name: 'Attacker', passwordHash: 'h' });
    process.env.ADMIN_EMAIL = 'boss@scanvas.io';
    await ctx.app.get(AdminBootstrapService).ensureAdmin();
    expect((await User.findOne({ where: { email: 'boss@scanvas.io' } }))!.role).toBe('user');
    delete process.env.ADMIN_EMAIL;
  });

  it('new admin password is usable', async () => {
    process.env.ADMIN_EMAIL = 'root@scanvas.io';
    process.env.ADMIN_INITIAL_PASSWORD = 'initial-pass-1';
    await ctx.app.get(AdminBootstrapService).ensureAdmin();
    const admin = await User.findOne({ where: { email: 'root@scanvas.io' } });
    await expect(verifyPassword(admin!.passwordHash!, 'initial-pass-1')).resolves.toBe(true);
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_INITIAL_PASSWORD;
  });
});
