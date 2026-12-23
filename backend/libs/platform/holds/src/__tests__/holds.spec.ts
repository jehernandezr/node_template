import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { HoldsErrorCode } from '../errors/holds-error-code.enum.ts';
import { Holds } from '../holds.ts';
import { InMemoryUnitClaims } from '../in-memory-unit-claims.ts';
import { InMemoryUnitLocks } from '../in-memory-unit-locks.ts';
import { UnitState } from '../unit-state.enum.ts';

const TENANT = 'tenant-a';
const TTL = 10 * DurationMs.Minute;
const SHOW = 'showtime-7';

const setup = () => {
  const clock = new FixedClock();
  const claims = new InMemoryUnitClaims();
  return {
    clock,
    claims,
    holds: new Holds(new InMemoryUnitLocks(clock), claims, clock),
  };
};
const request = (holderId: string, units: readonly string[]) => ({
  resource: SHOW,
  units,
  holderId,
  ttlMs: TTL,
});

describe('Holds', () => {
  it('holds seats until a time and refuses them to another buyer meanwhile', async () => {
    const { clock, holds } = setup();

    const hold = await holds.hold(TENANT, request('ana', ['A1', 'A2']));

    expect(hold.expiresAt).toEqual(new Date(clock.now().getTime() + TTL));
    await expect(
      holds.hold(TENANT, request('bob', ['A2'])),
    ).rejects.toMatchObject({ code: HoldsErrorCode.UnitHeld });
    await expect(
      holds.availability(TENANT, SHOW, ['A1', 'A3']),
    ).resolves.toEqual([
      { unit: 'A1', state: UnitState.Held, by: 'ana' },
      { unit: 'A3', state: UnitState.Free, by: null },
    ]);
  });

  it('frees an abandoned hold when it runs out', async () => {
    const { clock, holds } = setup();
    await holds.hold(TENANT, request('ana', ['A1']));

    clock.advance(TTL);

    await expect(
      holds.hold(TENANT, request('bob', ['A1'])),
    ).resolves.toMatchObject({ holderId: 'bob' });
  });

  it('takes the seats for the booking on confirmation and never sells them again', async () => {
    const { holds } = setup();
    await holds.hold(TENANT, request('ana', ['A1']));

    await holds.confirm(TENANT, {
      resource: SHOW,
      units: ['A1'],
      holderId: 'ana',
      ownerRef: 'booking-1',
    });

    await expect(holds.availability(TENANT, SHOW, ['A1'])).resolves.toEqual([
      { unit: 'A1', state: UnitState.Taken, by: 'booking-1' },
    ]);
    await expect(
      holds.hold(TENANT, request('bob', ['A1'])),
    ).rejects.toMatchObject({ code: HoldsErrorCode.UnitTaken });
  });

  it('refuses a confirmation after the hold ran out', async () => {
    const { clock, holds } = setup();
    await holds.hold(TENANT, request('ana', ['A1', 'A2']));
    clock.advance(TTL);

    await expect(
      holds.confirm(TENANT, {
        resource: SHOW,
        units: ['A1', 'A2'],
        holderId: 'ana',
        ownerRef: 'booking-1',
      }),
    ).rejects.toMatchObject({ code: HoldsErrorCode.HoldExpired });
  });

  it('lets the unique claim win when a hold ran out and another buyer confirmed first', async () => {
    const { claims, holds } = setup();
    await holds.hold(TENANT, request('ana', ['A1']));
    await claims.claim(SHOW, ['A1'], 'booking-other');

    await expect(
      holds.confirm(TENANT, {
        resource: SHOW,
        units: ['A1'],
        holderId: 'ana',
        ownerRef: 'booking-1',
      }),
    ).rejects.toMatchObject({ code: HoldsErrorCode.UnitTaken });
  });

  it('releases a hold early and gives back the seats of a cancelled booking', async () => {
    const { holds } = setup();
    await holds.hold(TENANT, request('ana', ['A1']));
    await holds.release(TENANT, SHOW, ['A1'], 'ana');
    await holds.hold(TENANT, request('bob', ['A1']));
    await holds.confirm(TENANT, {
      resource: SHOW,
      units: ['A1'],
      holderId: 'bob',
      ownerRef: 'booking-2',
    });

    await holds.free(SHOW, ['A1'], 'booking-2');

    await expect(holds.availability(TENANT, SHOW, ['A1'])).resolves.toEqual([
      { unit: 'A1', state: UnitState.Free, by: null },
    ]);
  });

  it('refuses holds that break the limits', async () => {
    const { holds } = setup();
    const tooMany = Array.from(
      { length: Holds.MAX_UNITS + 1 },
      (_, index) => `S${index}`,
    );

    for (const bad of [
      request('ana', []),
      request('ana', ['A1', 'A1']),
      request('ana', tooMany),
      { ...request('ana', ['A1']), ttlMs: 2 * DurationMs.Hour },
    ]) {
      await expect(holds.hold(TENANT, bad)).rejects.toMatchObject({
        code: HoldsErrorCode.InvalidHold,
      });
    }
  });
});
