import { fillDays, firstDay } from './stats-days';

describe('scan stats days', () => {
  const now = new Date('2026-11-29T23:59:00Z');

  it('returns 30 UTC days, oldest first, zero-filled', () => {
    const days = fillDays([{ d: '2026-11-29', count: '3' }, { d: '2026-10-31', count: 1 }, { d: '2026-10-30', count: 9 }], now);
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ date: '2026-10-31', count: 1 });
    expect(days[29]).toEqual({ date: '2026-11-29', count: 3 });
    expect(days[15]).toEqual({ date: '2026-11-15', count: 0 });
    expect(days.reduce((sum, d) => sum + d.count, 0)).toBe(4);
  });

  it('starts the window at midnight UTC 29 days ago', () => {
    expect(firstDay(now, 30).toISOString()).toBe('2026-10-31T00:00:00.000Z');
  });
});
