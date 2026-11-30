import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../shared/errors/app-error';
import type { UploadKind } from '../uploads/upload.types';
import { canCreateHosted, canEdit, canHideFooter, canUpload, Decision, DenyCode, PlanSubject } from './plan-rules';

const MESSAGES: Record<DenyCode, string> = {
  EMAIL_NOT_VERIFIED: 'Please verify your email first',
  PLAN_LOCKED: 'Your trial ended. Contact us to upgrade',
  QUOTA_REACHED: 'You reached the number of hosted codes on your plan',
  ACCOUNT_DISABLED: 'This account is disabled',
};

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class PlansService {
  readonly trialHostedQuota: number;
  readonly trialDays: number;

  constructor(config: ConfigService) {
    this.trialHostedQuota = parseInt(config.get('TRIAL_HOSTED_QUOTA', '10'), 10);
    this.trialDays = parseInt(config.get('TRIAL_DAYS', '14'), 10);
  }

  trialEndFrom(start: Date): Date {
    return new Date(start.getTime() + this.trialDays * DAY_MS);
  }

  assertCanCreateHosted(user: PlanSubject, hostedCount: number): void {
    this.assert(canCreateHosted(user, hostedCount, this.trialHostedQuota));
  }

  assertCanEdit(user: PlanSubject): void {
    this.assert(canEdit(user));
  }

  assertCanUpload(user: PlanSubject, kind: UploadKind): void {
    this.assert(canUpload(user, kind === 'logo'));
  }

  canHideFooter(user: PlanSubject): boolean {
    return canHideFooter(user);
  }

  private assert(decision: Decision): void {
    if (!decision.ok) throw new AppError(decision.code, 403, MESSAGES[decision.code]);
  }
}
