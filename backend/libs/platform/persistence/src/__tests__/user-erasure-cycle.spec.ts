import type { UserRef } from '@contracts/platform';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { LogLevel } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { UserErasureCycle } from '../user-erasure-cycle.ts';
import { InMemoryUserErasures } from './utils/doubles/in-memory-user-erasures.ts';

const ana: UserRef = { userId: 'user-ana', homeTenantId: 'tenant-a' };
const bob: UserRef = { userId: 'user-bob', homeTenantId: 'tenant-b' };

describe('UserErasureCycle', () => {
  let erasures: InMemoryUserErasures;
  let clock: FixedClock;
  let logger: RecordingLogger;
  let cycle: UserErasureCycle;

  beforeEach(() => {
    erasures = new InMemoryUserErasures();
    clock = new FixedClock();
    logger = new RecordingLogger();
    cycle = new UserErasureCycle(erasures, clock, logger);
  });

  it('marks the user and keeps the first instant when the erase repeats', async () => {
    const erasedAt = clock.now().toISOString();
    const first = await cycle.erase(ana);
    clock.advance(DurationMs.Day);
    const again = await cycle.erase(ana);

    expect(first).toEqual({ userId: ana.userId, erasedAt });
    expect(again).toEqual(first);
    expect(await erasures.isErased(ana)).toBe(true);
  });

  it('restores an erased user once', async () => {
    await cycle.erase(ana);

    await expect(cycle.restore(ana.userId)).resolves.toEqual({
      userId: ana.userId,
      restored: true,
    });
    await expect(cycle.restore(ana.userId)).resolves.toEqual({
      userId: ana.userId,
      restored: false,
    });
  });

  it('purges and unmarks only the users erased before the grace period', async () => {
    await cycle.erase(ana);
    clock.advance(2 * DurationMs.Day);
    await cycle.erase(bob);
    const purged: string[] = [];

    await expect(
      cycle.purge(DurationMs.Day, async (user) => {
        purged.push(user.userId);
      }),
    ).resolves.toBe(1);
    expect(purged).toEqual([ana.userId]);
    expect(await erasures.isErased(ana)).toBe(false);
    expect(await erasures.isErased(bob)).toBe(true);
  });

  it('keeps the mark of a user whose purge fails and purges the rest', async () => {
    await cycle.erase(ana);
    await cycle.erase(bob);
    clock.advance(2 * DurationMs.Day);

    await expect(
      cycle.purge(DurationMs.Day, async (user) => {
        if (user.userId === ana.userId) {
          throw new Error('the shard does not respond');
        }
      }),
    ).resolves.toBe(1);
    expect(await erasures.isErased(ana)).toBe(true);
    expect(await erasures.isErased(bob)).toBe(false);
    expect(logger.at(LogLevel.Warn)).toEqual([
      expect.objectContaining({
        fields: expect.objectContaining({ userId: ana.userId }),
      }),
    ]);
  });
});
