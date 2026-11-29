/**
 * Remembers when a (slug, IP) key last produced a counted scan, in memory only.
 * A repeat inside the window is dropped and does not extend the window.
 */
export class ScanDeduper {
  private readonly seen = new Map<string, number>();

  constructor(
    private readonly windowMs: number,
    private readonly maxEntries = 10_000,
  ) {}

  get size(): number {
    return this.seen.size;
  }

  shouldRecord(key: string, now: number): boolean {
    const last = this.seen.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    this.seen.delete(key);
    this.seen.set(key, now);
    if (this.seen.size > this.maxEntries) this.prune(now);
    return true;
  }

  private prune(now: number): void {
    for (const [key, at] of this.seen) {
      if (now - at >= this.windowMs) this.seen.delete(key);
    }
    // Still too many (a flood inside one window): forget the oldest first. Map keeps insertion order.
    for (const key of this.seen.keys()) {
      if (this.seen.size <= this.maxEntries) break;
      this.seen.delete(key);
    }
  }
}
