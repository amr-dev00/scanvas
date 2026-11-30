import { REPORT_REASONS } from '../reports/abuse-report.entity';
import type { ReportReason } from '../reports/abuse-report.entity';
import { isPlainObject } from '../shared/content/checker';

export const MAX_REPORT_DETAILS = 1000;

export interface ReportInput {
  reason: ReportReason;
  details: string | null;
}

export function parseReport(body: unknown): ReportInput | null {
  if (!isPlainObject(body)) return null;
  const reason = body.reason;
  if (typeof reason !== 'string' || !(REPORT_REASONS as readonly string[]).includes(reason)) return null;
  const details = typeof body.details === 'string' ? body.details.trim().slice(0, MAX_REPORT_DETAILS) : '';
  return { reason: reason as ReportReason, details: details || null };
}
