import type { UnitClaims } from '../../unit-claims.ts';

/**
 * Behaviour every `UnitClaims` adapter shares, for one tenant.
 * @param name Name of the adapter.
 * @param create Creates empty claims.
 */
export function runUnitClaimsContract(
  name: string,
  create: () => UnitClaims | Promise<UnitClaims>,
): void {
  describe(`UnitClaims contract: ${name}`, () => {
    let claims: UnitClaims;

    beforeEach(async () => {
      claims = await create();
    });

    it('takes every unit for one owner and none when one is taken', async () => {
      await expect(
        claims.claim('show-1', ['A1', 'A2'], 'booking-1'),
      ).resolves.toEqual([]);

      await expect(
        claims.claim('show-1', ['A2', 'A3'], 'booking-2'),
      ).resolves.toEqual(['A2']);
      expect(await claims.taken('show-1', ['A1', 'A2', 'A3'])).toEqual(
        new Map([
          ['A1', 'booking-1'],
          ['A2', 'booking-1'],
        ]),
      );
    });

    it('keeps resources apart', async () => {
      await claims.claim('show-1', ['A1'], 'booking-1');

      await expect(
        claims.claim('show-2', ['A1'], 'booking-2'),
      ).resolves.toEqual([]);
    });

    it('frees only the units of the owner', async () => {
      await claims.claim('show-1', ['A1'], 'booking-1');
      await claims.claim('show-1', ['B1'], 'booking-2');

      await claims.free('show-1', ['A1', 'B1'], 'booking-1');

      expect(await claims.taken('show-1', ['A1', 'B1'])).toEqual(
        new Map([['B1', 'booking-2']]),
      );
      await expect(
        claims.claim('show-1', ['A1'], 'booking-3'),
      ).resolves.toEqual([]);
    });
  });
}
