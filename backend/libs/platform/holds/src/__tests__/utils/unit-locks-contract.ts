import type { UnitLocks } from '../../unit-locks.ts';

/** The locks under test, empty, and a way to let time pass for their expiry. */
export interface UnitLocksFixture {
  readonly locks: UnitLocks;
  readonly elapse: (ms: number) => Promise<void>;
}

/** Time to live the contract gives its locks: short, so a real server lets them expire in the test. */
export const CONTRACT_TTL_MS = 200;

/**
 * Behaviour every `UnitLocks` adapter shares.
 * @param name Name of the adapter.
 * @param create Creates empty locks.
 */
export function runUnitLocksContract(
  name: string,
  create: () => UnitLocksFixture | Promise<UnitLocksFixture>,
): void {
  describe(`UnitLocks contract: ${name}`, () => {
    const scope = 'tenant-a:show-1';
    let fixture: UnitLocksFixture;

    beforeEach(async () => {
      fixture = await create();
    });

    it('locks every unit for one holder and refuses them to another', async () => {
      await expect(
        fixture.locks.acquire(scope, ['A1', 'A2'], 'ana', CONTRACT_TTL_MS),
      ).resolves.toEqual([]);

      await expect(
        fixture.locks.acquire(scope, ['A2', 'A3'], 'bob', CONTRACT_TTL_MS),
      ).resolves.toEqual(['A2']);
      expect(await fixture.locks.holders(scope, ['A1', 'A2', 'A3'])).toEqual(
        new Map([
          ['A1', 'ana'],
          ['A2', 'ana'],
        ]),
      );
    });

    it('lets the same holder ask again and keeps scopes apart', async () => {
      await fixture.locks.acquire(scope, ['A1'], 'ana', CONTRACT_TTL_MS);

      await expect(
        fixture.locks.acquire(scope, ['A1', 'A2'], 'ana', CONTRACT_TTL_MS),
      ).resolves.toEqual([]);
      await expect(
        fixture.locks.acquire(
          'tenant-b:show-1',
          ['A1'],
          'bob',
          CONTRACT_TTL_MS,
        ),
      ).resolves.toEqual([]);
    });

    it('releases only the units of the holder', async () => {
      await fixture.locks.acquire(scope, ['A1'], 'ana', CONTRACT_TTL_MS);
      await fixture.locks.acquire(scope, ['B1'], 'bob', CONTRACT_TTL_MS);

      await fixture.locks.release(scope, ['A1', 'B1'], 'ana');

      expect(await fixture.locks.holders(scope, ['A1', 'B1'])).toEqual(
        new Map([['B1', 'bob']]),
      );
    });

    it('frees the units once the time to live passes', async () => {
      await fixture.locks.acquire(scope, ['A1'], 'ana', CONTRACT_TTL_MS);

      await fixture.elapse(CONTRACT_TTL_MS * 2);

      expect(await fixture.locks.holders(scope, ['A1'])).toEqual(new Map());
      await expect(
        fixture.locks.acquire(scope, ['A1'], 'bob', CONTRACT_TTL_MS),
      ).resolves.toEqual([]);
    });
  });
}
