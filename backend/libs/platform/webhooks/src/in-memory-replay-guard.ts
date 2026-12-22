import type { Clock } from '@platform/kernel';
import { ReplayGuard } from './replay-guard.ts';

/** `ReplayGuard` in the process memory, for tests and a single process. */
export class InMemoryReplayGuard extends ReplayGuard {
  private readonly seen = new Map<string, number>();

  constructor(private readonly clock: Clock) {
    super();
  }

  override claim(key: string, ttlMs: number): Promise<boolean> {
    const now = this.clock.now().getTime();
    for (const [stored, expiresAt] of this.seen) {
      if (expiresAt <= now) this.seen.delete(stored);
    }
    if (this.seen.has(key)) return Promise.resolve(false);
    this.seen.set(key, now + ttlMs);
    return Promise.resolve(true);
  }
}
