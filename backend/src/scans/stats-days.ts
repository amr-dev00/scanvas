export const STATS_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DayCount {
  date: string;
  count: number;
}

export const utcDay = (d: Date): string => d.toISOString().slice(0, 10);

/** Midnight UTC of the first day in a window of `days` days ending today. */
export function firstDay(now: Date, days: number): Date {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(today - (days - 1) * DAY_MS);
}

export function fillDays(rows: { d: string; count: number | string }[], now: Date, days = STATS_DAYS): DayCount[] {
  const counts = new Map(rows.map((r) => [r.d, Number(r.count)]));
  const start = firstDay(now, days).getTime();
  return Array.from({ length: days }, (_, i) => {
    const date = utcDay(new Date(start + i * DAY_MS));
    return { date, count: counts.get(date) ?? 0 };
  });
}
