import { ConfigService } from '@nestjs/config';
import { AppError } from '../shared/errors/app-error';
import { PlansService } from './plans.service';

const config = (values: Record<string, string>) => ({ get: (k: string, d?: string) => values[k] ?? d }) as unknown as ConfigService;

describe('PlansService', () => {
  const service = new PlansService(config({ TRIAL_DAYS: '14', TRIAL_HOSTED_QUOTA: '3' }));
  const user = { plan: 'trial', emailVerifiedAt: new Date(), disabledAt: null } as any;

  it('reads limits from config with defaults', () => {
    expect(service.trialHostedQuota).toBe(3);
    expect(new PlansService(config({})).trialHostedQuota).toBe(10);
    expect(new PlansService(config({})).trialDays).toBe(14);
  });

  it('computes trial end', () => {
    expect(service.trialEndFrom(new Date('2026-01-01T00:00:00Z')).toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });

  it('throws a 403 AppError carrying the decision code', () => {
    expect(() => service.assertCanCreateHosted(user, 3)).toThrow(AppError);
    try {
      service.assertCanCreateHosted(user, 3);
    } catch (e) {
      expect((e as AppError).code).toBe('QUOTA_REACHED');
      expect((e as AppError).getStatus()).toBe(403);
    }
    expect(() => service.assertCanEdit({ ...user, plan: 'expired' })).toThrow('Your trial ended');
  });
});
