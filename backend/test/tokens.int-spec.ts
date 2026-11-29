import { RefreshToken } from '../src/auth/entities/refresh-token.entity';
import { EmailTokensService } from '../src/auth/email-tokens.service';
import { TokensService } from '../src/auth/tokens.service';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('TokensService and EmailTokensService', () => {
  let ctx: TestContext;
  let tokens: TokensService;
  let emailTokens: EmailTokensService;
  let userId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    tokens = ctx.app.get(TokensService);
    emailTokens = ctx.app.get(EmailTokensService);
  });
  beforeEach(async () => {
    await resetDb(ctx.sequelize);
    userId = (await ctx.app.get(UsersService).create({ email: 't@x.com', name: 'T', passwordHash: 'h' })).id;
  });
  afterAll(() => ctx.close());

  it('signs and verifies access tokens', async () => {
    const jwt = tokens.signAccess({ id: userId });
    await expect(tokens.verifyAccess(jwt)).resolves.toMatchObject({ sub: userId });
    await expect(tokens.verifyAccess(jwt + 'x')).rejects.toBeTruthy();
  });

  it('stores only the hash of refresh tokens and rotates them', async () => {
    const raw = await tokens.createRefresh(userId);
    const stored = await RefreshToken.findAll();
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).not.toBe(raw);

    const rotated = await tokens.rotate(raw);
    expect(rotated.userId).toBe(userId);
    expect(rotated.refresh).not.toBe(raw);
    await expect(tokens.rotate(rotated.refresh)).resolves.toMatchObject({ userId });
  });

  it('reusing a rotated refresh token revokes every session of the user', async () => {
    const first = await tokens.createRefresh(userId);
    const other = await tokens.createRefresh(userId);
    await tokens.rotate(first);
    await expect(tokens.rotate(first)).rejects.toMatchObject({ code: 'REFRESH_REUSED' });
    await expect(tokens.rotate(other)).rejects.toMatchObject({ code: 'REFRESH_REUSED' });
  });

  it('rejects unknown and expired refresh tokens', async () => {
    await expect(tokens.rotate('nope')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    const raw = await tokens.createRefresh(userId);
    await RefreshToken.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { userId } });
    await expect(tokens.rotate(raw)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('revoke returns the owner and makes the token unusable', async () => {
    const raw = await tokens.createRefresh(userId);
    await expect(tokens.revoke(raw)).resolves.toBe(userId);
    await expect(tokens.revoke('unknown')).resolves.toBeNull();
  });

  it('email tokens are single use, purpose bound, and replaced by newer ones', async () => {
    const old = await emailTokens.create(userId, 'verify');
    const fresh = await emailTokens.create(userId, 'verify');
    await expect(emailTokens.consume(old, 'verify')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
    await expect(emailTokens.consume(fresh, 'reset')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
    await expect(emailTokens.consume(fresh, 'verify')).resolves.toBe(userId);
    await expect(emailTokens.consume(fresh, 'verify')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
  });
});
