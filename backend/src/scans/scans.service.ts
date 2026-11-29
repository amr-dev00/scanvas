import { Injectable } from '@nestjs/common';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { DayCount, fillDays, firstDay, STATS_DAYS } from './stats-days';

export interface ScanStats {
  total: number;
  days: DayCount[];
}

@Injectable()
export class ScansService {
  constructor(private readonly sequelize: Sequelize) {}

  async countsFor(qrCodeIds: string[]): Promise<Map<string, number>> {
    if (!qrCodeIds.length) return new Map();
    const rows = await this.select<{ qr_code_id: string; count: number }>(
      'SELECT qr_code_id, COUNT(*)::int AS count FROM scans WHERE qr_code_id IN (:ids) GROUP BY qr_code_id',
      { ids: qrCodeIds },
    );
    return new Map(rows.map((r) => [r.qr_code_id, Number(r.count)]));
  }

  async stats(qrCodeId: string, now = new Date()): Promise<ScanStats> {
    const [days, totals] = await Promise.all([
      this.select<{ d: string; count: number }>(
        `SELECT to_char(scanned_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d, COUNT(*)::int AS count
           FROM scans WHERE qr_code_id = :id AND scanned_at >= :from GROUP BY d`,
        { id: qrCodeId, from: firstDay(now, STATS_DAYS) },
      ),
      this.select<{ total: number }>('SELECT COUNT(*)::int AS total FROM scans WHERE qr_code_id = :id', { id: qrCodeId }),
    ]);
    return { total: Number(totals[0]?.total ?? 0), days: fillDays(days, now) };
  }

  private select<T extends object>(sql: string, replacements: Record<string, unknown>): Promise<T[]> {
    return this.sequelize.query<T>(sql, { replacements, type: QueryTypes.SELECT });
  }
}
