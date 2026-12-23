import type { Clock } from '@platform/kernel';
import { UnitLocks } from './unit-locks.ts';

interface Lock {
  readonly holderId: string;
  readonly until: number;
}

/** `UnitLocks` in memory, timed by the `Clock`, for local runs with one instance and for tests. */
export class InMemoryUnitLocks extends UnitLocks {
  private readonly locks = new Map<string, Lock>();

  constructor(private readonly clock: Clock) {
    super();
  }

  override async acquire(
    scope: string,
    units: readonly string[],
    holderId: string,
    ttlMs: number,
  ): Promise<readonly string[]> {
    const live = await this.holders(scope, units);
    const held = units.filter((unit) => {
      const holder = live.get(unit);
      return holder !== undefined && holder !== holderId;
    });
    if (held.length > 0) {
      return held;
    }
    const until = this.clock.now().getTime() + ttlMs;
    for (const unit of units) {
      this.locks.set(InMemoryUnitLocks.keyOf(scope, unit), { holderId, until });
    }
    return [];
  }

  override async release(
    scope: string,
    units: readonly string[],
    holderId: string,
  ): Promise<void> {
    for (const unit of units) {
      const key = InMemoryUnitLocks.keyOf(scope, unit);
      if (this.locks.get(key)?.holderId === holderId) {
        this.locks.delete(key);
      }
    }
  }

  override async holders(
    scope: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const now = this.clock.now().getTime();
    return new Map(
      units.flatMap((unit) => {
        const lock = this.locks.get(InMemoryUnitLocks.keyOf(scope, unit));
        return lock !== undefined && lock.until > now
          ? [[unit, lock.holderId] as const]
          : [];
      }),
    );
  }

  private static keyOf(scope: string, unit: string): string {
    return `${scope}\u0000${unit}`;
  }
}
