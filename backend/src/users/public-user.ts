import { User } from './user.entity';
import type { Locale, Plan, Role } from './user.types';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  locale: Locale;
  role: Role;
  plan: Plan;
  trialEndsAt: string | null;
  emailVerified: boolean;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    locale: user.locale,
    role: user.role,
    plan: user.plan,
    trialEndsAt: user.trialEndsAt ? user.trialEndsAt.toISOString() : null,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}
