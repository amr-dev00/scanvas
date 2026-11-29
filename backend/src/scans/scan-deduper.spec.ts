import { ScanDeduper } from './scan-deduper';

describe('ScanDeduper', () => {
  it('lets the first scan through and drops repeats from the same slug and IP for 30 seconds', () => {
    const d = new ScanDeduper(30_000);
    expect(d.shouldRecord('abc|1.1.1.1', 0)).toBe(true);
    expect(d.shouldRecord('abc|1.1.1.1', 29_999)).toBe(false);
    expect(d.shouldRecord('abc|2.2.2.2', 10)).toBe(true);
    expect(d.shouldRecord('xyz|1.1.1.1', 10)).toBe(true);
    expect(d.shouldRecord('abc|1.1.1.1', 30_000)).toBe(true);
  });

  it('does not extend the window on a dropped repeat', () => {
    const d = new ScanDeduper(30_000);
    d.shouldRecord('k', 0);
    expect(d.shouldRecord('k', 20_000)).toBe(false);
    expect(d.shouldRecord('k', 30_000)).toBe(true);
  });

  it('stays bounded under a flood of new visitors', () => {
    const d = new ScanDeduper(30_000, 100);
    for (let i = 0; i < 1000; i++) d.shouldRecord(`k${i}`, i);
    expect(d.size).toBeLessThanOrEqual(100);
    expect(d.shouldRecord('k999', 1000)).toBe(false);
  });
});
