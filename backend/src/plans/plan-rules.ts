import type { Plan } from '../users/user.types';

export interface PlanSubject {
  plan: Plan;
  emailVerifiedAt: Date | null;
  disabledAt: Date | null;
}

export type DenyCode = 'EMAIL_NOT_VERIFIED' | 'PLAN_LOCKED' | 'QUOTA_REACHED' | 'ACCOUNT_DISABLED';
export type Decision = { ok: true } | { ok: false; code: DenyCode };

const OK: Decision = { ok: true };
const deny = (code: DenyCode): Decision => ({ ok: false, code });

export function hostedQuota(subject: PlanSubject, trialQuota: number): number | null {
  if (subject.plan === 'paid') return null;
  if (subject.plan === 'trial') return trialQuota;
  return 0;
}

export function canEdit(subject: PlanSubject): Decision {
  if (subject.disabledAt) return deny('ACCOUNT_DISABLED');
  if (subject.plan === 'expired') return deny('PLAN_LOCKED');
  return OK;
}

export function canCreateHosted(subject: PlanSubject, hostedCount: number, trialQuota: number): Decision {
  const edit = canEdit(subject);
  if (!edit.ok) return edit;
  if (!subject.emailVerifiedAt) return deny('EMAIL_NOT_VERIFIED');
  const quota = hostedQuota(subject, trialQuota);
  if (quota !== null && hostedCount >= quota) return deny('QUOTA_REACHED');
  return OK;
}

/**
 * Uploads are public files on our domain, so the address must be verified first.
 * Design assets (logos) stay available on every plan; page files only matter to someone who can edit pages.
 */
export function canUpload(subject: PlanSubject, designAsset: boolean): Decision {
  if (subject.disabledAt) return deny('ACCOUNT_DISABLED');
  if (!subject.emailVerifiedAt) return deny('EMAIL_NOT_VERIFIED');
  return designAsset ? OK : canEdit(subject);
}

export function canHideFooter(subject: PlanSubject): boolean {
  return subject.plan === 'paid' && !subject.disabledAt;
}
