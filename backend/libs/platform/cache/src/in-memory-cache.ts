import { type Clock } from '@platform/kernel';
import { CachePort } from './cache-port.ts';

/** Options of `InMemoryCache`. */
export interface InMemoryCacheOptions {
  /** Time source for expirations. In tests, `FixedClock` from `@platform/kernel/test-utils`. */
  readonly clock: Clock;
}

interface Entry {
  readonly value: string;
  /** Expiration instant in clock milliseconds, or `null` if it never expires. */
  readonly expiresAt: number | null;
}

/**
 * In-process `CachePort`, with TTL expiration. Useful for tests and
 * for single-instance deployments.
 */
export class InMemoryCache extends CachePort {
  private readonly entries = new Map<string, Entry>();
  private readonly clock: Clock;

  constructor(options: InMemoryCacheOptions) {
    super();
    this.clock = options.clock;
  }

  override async get(key: string): Promise<string | null> {
    return this.live(key)?.value ?? null;
  }

  override async set(
    key: string,
    value: string,
    ttlMs?: number,
  ): Promise<void> {
    this.entries.set(key, {
      value,
      expiresAt: ttlMs === undefined ? null : this.now() + ttlMs,
    });
  }

  override async setIfAbsent(key: string, value: string): Promise<boolean> {
    if (this.live(key) !== null) {
      return false;
    }
    this.entries.set(key, { value, expiresAt: null });
    return true;
  }

  override async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }

  /** Returns the entry if it has not expired; if it has, deletes it. */
  private live(key: string): Entry | null {
    const entry = this.entries.get(key);
    if (entry === undefined) {
      return null;
    }
    if (entry.expiresAt !== null && this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return null;
    }
    return entry;
  }

  private now(): number {
    return this.clock.now().getTime();
  }
}
