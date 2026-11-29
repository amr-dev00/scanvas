import { User } from '../../src/users/user.entity';
import type { Locale, Plan } from '../../src/users/user.types';
import type { TestContext } from './test-app';

export type Agent = ReturnType<TestContext['http']>;

export interface Account {
  agent: Agent;
  user: User;
}

let counter = 0;

/** Signs up through the API (so the agent holds real session cookies), then sets plan and verification directly. */
export async function account(
  ctx: TestContext,
  opts: { email?: string; plan?: Plan; verified?: boolean; locale?: Locale } = {},
): Promise<Account> {
  const email = opts.email ?? `user${++counter}@example.com`;
  const agent = ctx.http();
  const res = await agent.post('/api/auth/signup').send({ email, password: 'longenough1', name: 'Test User', locale: opts.locale });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  const user = (await User.findOne({ where: { email } }))!;
  await user.update({
    plan: opts.plan ?? 'trial',
    emailVerifiedAt: opts.verified === false ? null : new Date(),
    trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });
  return { agent, user };
}
