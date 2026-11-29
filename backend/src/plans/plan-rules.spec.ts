import { canCreateHosted, canEdit, canHideFooter, hostedQuota, PlanSubject } from './plan-rules';

const verified = new Date('2026-01-01');
const s = (plan: PlanSubject['plan'], extra: Partial<PlanSubject> = {}): PlanSubject => ({
  plan, emailVerifiedAt: verified, disabledAt: null, ...extra,
});

describe('plan rules (spec §2 table)', () => {
  it('quota: trial = configured, paid = unlimited, expired = 0', () => {
    expect(hostedQuota(s('trial'), 10)).toBe(10);
    expect(hostedQuota(s('paid'), 10)).toBeNull();
    expect(hostedQuota(s('expired'), 10)).toBe(0);
  });

  it('create hosted: trial under quota ok, at quota QUOTA_REACHED', () => {
    expect(canCreateHosted(s('trial'), 9, 10)).toEqual({ ok: true });
    expect(canCreateHosted(s('trial'), 10, 10)).toEqual({ ok: false, code: 'QUOTA_REACHED' });
  });

  it('create hosted: paid unlimited, expired locked', () => {
    expect(canCreateHosted(s('paid'), 5000, 10)).toEqual({ ok: true });
    expect(canCreateHosted(s('expired'), 0, 10)).toEqual({ ok: false, code: 'PLAN_LOCKED' });
  });

  it('create hosted: unverified email blocked, disabled blocked first', () => {
    expect(canCreateHosted(s('trial', { emailVerifiedAt: null }), 0, 10)).toEqual({ ok: false, code: 'EMAIL_NOT_VERIFIED' });
    expect(canCreateHosted(s('paid', { disabledAt: new Date() }), 0, 10)).toEqual({ ok: false, code: 'ACCOUNT_DISABLED' });
  });

  it('edit: trial and paid ok, expired locked, disabled refused', () => {
    expect(canEdit(s('trial'))).toEqual({ ok: true });
    expect(canEdit(s('paid'))).toEqual({ ok: true });
    expect(canEdit(s('expired'))).toEqual({ ok: false, code: 'PLAN_LOCKED' });
    expect(canEdit(s('paid', { disabledAt: new Date() }))).toEqual({ ok: false, code: 'ACCOUNT_DISABLED' });
  });

  it('footer can be hidden on paid only', () => {
    expect(canHideFooter(s('paid'))).toBe(true);
    expect(canHideFooter(s('trial'))).toBe(false);
    expect(canHideFooter(s('expired'))).toBe(false);
  });
});
