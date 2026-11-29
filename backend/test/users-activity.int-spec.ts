import { ActivityEvent } from '../src/activity/activity-event.entity';
import { ActivityService } from '../src/activity/activity.service';
import { toPublicUser } from '../src/users/public-user';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('UsersService and ActivityService', () => {
  let ctx: TestContext;
  let users: UsersService;
  let activity: ActivityService;

  beforeAll(async () => {
    ctx = await createTestApp();
    users = ctx.app.get(UsersService);
    activity = ctx.app.get(ActivityService);
  });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('creates a user with trial defaults and finds it by email in any case', async () => {
    const user = await users.create({ email: ' Ana@Example.COM ', name: 'Ana', passwordHash: 'h' });
    expect(user.email).toBe('ana@example.com');
    expect(user.plan).toBe('trial');
    expect(user.role).toBe('user');
    expect(user.locale).toBe('en');
    expect(user.trialEndsAt ?? null).toBeNull();
    expect((await users.findByEmail('ANA@example.com'))?.id).toBe(user.id);
  });

  it('exposes only safe fields publicly', async () => {
    const user = await users.create({ email: 'b@x.com', name: 'B', passwordHash: 'secret-hash' });
    const pub = toPublicUser(user);
    expect(pub).toEqual({
      id: user.id, email: 'b@x.com', name: 'B', locale: 'en', role: 'user', plan: 'trial',
      trialEndsAt: null, emailVerified: false,
    });
    expect(JSON.stringify(pub)).not.toContain('secret-hash');
  });

  it('records activity events and swallows recording errors', async () => {
    const user = await users.create({ email: 'c@x.com', name: 'C', passwordHash: 'h' });
    await activity.record({ userId: user.id, action: 'signup', meta: { via: 'email' } });
    const rows = await ActivityEvent.findAll({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].action).toBe('signup');
    expect(rows[0].meta).toEqual({ via: 'email' });

    await expect(activity.record({ userId: 'not-a-uuid', action: 'login' })).resolves.toBeUndefined();
  });
});
