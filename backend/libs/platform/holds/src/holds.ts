import { type Clock, DurationMs } from '@platform/kernel';
import { HoldsError } from './errors/holds-error.ts';
import { UnitClaims } from './unit-claims.ts';
import { UnitLocks } from './unit-locks.ts';

/** Where a unit stands: free to hold, held by a buyer for a while, or taken for good. */
export enum UnitState {
  Free = 'free',
  Held = 'held',
  Taken = 'taken',
}

/** A buyer asks to hold some units of a resource, such as seats of a showtime, for a while. */
export interface HoldRequest {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly ttlMs: number;
}

/** Units held by a buyer until `expiresAt`. */
export interface Hold {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly expiresAt: Date;
}

/** A buyer confirms its hold for an owner record, such as the booking that paid for the seats. */
export interface HoldConfirmation {
  readonly resource: string;
  readonly units: readonly string[];
  readonly holderId: string;
  readonly ownerRef: string;
}

/** The state of one unit, with who holds or owns it. */
export interface UnitAvailability {
  readonly unit: string;
  readonly state: UnitState;
  readonly by: string | null;
}

/**
 * Holds scarce units, such as seats, stock or funds, for a while and then takes them for good. A hold is a lock that
 * expires on its own, so an abandoned checkout frees its units without a job; a confirmation writes the units under a
 * unique constraint, so a unit is never sold twice even if a hold ran out while its buyer paid. All units of a call
 * are held or taken together, or none.
 */
export class Holds {
  static readonly MAX_UNITS = 50;
  static readonly MAX_NAME = 100;

  constructor(
    private readonly locks: UnitLocks,
    private readonly claims: UnitClaims,
    private readonly clock: Clock,
  ) {}

  /**
   * Holds units for a buyer. Asking again for units the buyer already holds extends the hold.
   * @param tenantId Tenant of the resource.
   * @param request Resource, units, buyer and how long, between one second and one hour.
   * @returns The hold and when it ends.
   * @throws HoldsError `INVALID_HOLD`, `UNIT_TAKEN` when a unit is sold, `UNIT_HELD` when another buyer holds one.
   */
  async hold(tenantId: string, request: HoldRequest): Promise<Hold> {
    Holds.check(request.resource, request.units);
    if (request.ttlMs < DurationMs.Second || request.ttlMs > DurationMs.Hour) {
      throw HoldsError.invalidHold('the time must be between 1 s and 1 h');
    }
    const taken = await this.claims.taken(request.resource, request.units);
    if (taken.size > 0) {
      throw HoldsError.unitTaken(request.resource, [...taken.keys()]);
    }
    const held = await this.locks.acquire(
      Holds.scopeOf(tenantId, request.resource),
      request.units,
      request.holderId,
      request.ttlMs,
    );
    if (held.length > 0) {
      throw HoldsError.unitHeld(request.resource, held);
    }
    return {
      resource: request.resource,
      units: request.units,
      holderId: request.holderId,
      expiresAt: new Date(this.clock.now().getTime() + request.ttlMs),
    };
  }

  /**
   * Takes the held units for their owner and drops the locks.
   * @param tenantId Tenant of the resource; the request context must be the same tenant.
   * @param confirmation Resource, units, buyer and the owner record.
   * @throws HoldsError `HOLD_EXPIRED` when the buyer no longer holds every unit, `UNIT_TAKEN` when another owner took one
   *   first.
   */
  async confirm(
    tenantId: string,
    confirmation: HoldConfirmation,
  ): Promise<void> {
    Holds.check(confirmation.resource, confirmation.units);
    const scope = Holds.scopeOf(tenantId, confirmation.resource);
    const holders = await this.locks.holders(scope, confirmation.units);
    const lost = confirmation.units.filter(
      (unit) => holders.get(unit) !== confirmation.holderId,
    );
    if (lost.length > 0) {
      throw HoldsError.holdExpired(confirmation.resource, lost);
    }
    const taken = await this.claims.claim(
      confirmation.resource,
      confirmation.units,
      confirmation.ownerRef,
    );
    if (taken.length > 0) {
      throw HoldsError.unitTaken(confirmation.resource, taken);
    }
    await this.locks.release(scope, confirmation.units, confirmation.holderId);
  }

  /**
   * Lets go of a hold before it ends, such as when the buyer leaves the checkout.
   * @param tenantId Tenant of the resource.
   * @param resource The resource.
   * @param units The units.
   * @param holderId The buyer; units of other buyers stay held.
   */
  async release(
    tenantId: string,
    resource: string,
    units: readonly string[],
    holderId: string,
  ): Promise<void> {
    await this.locks.release(
      Holds.scopeOf(tenantId, resource),
      units,
      holderId,
    );
  }

  /**
   * Gives back units taken for an owner, such as the seats of a cancelled booking.
   * @param resource The resource; the tenant is the one of the request context.
   * @param units The units.
   * @param ownerRef The owner record.
   */
  async free(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<void> {
    await this.claims.free(resource, units, ownerRef);
  }

  /**
   * Tells the state of each unit, for a seat map or a stock view.
   * @param tenantId Tenant of the resource; the request context must be the same tenant.
   * @param resource The resource.
   * @param units The units to show.
   * @returns One entry per unit, in the order asked.
   */
  async availability(
    tenantId: string,
    resource: string,
    units: readonly string[],
  ): Promise<readonly UnitAvailability[]> {
    const [taken, holders] = await Promise.all([
      this.claims.taken(resource, units),
      this.locks.holders(Holds.scopeOf(tenantId, resource), units),
    ]);
    return units.map((unit) => {
      const owner = taken.get(unit);
      if (owner !== undefined) {
        return { unit, state: UnitState.Taken, by: owner };
      }
      const holder = holders.get(unit);
      return holder === undefined
        ? { unit, state: UnitState.Free, by: null }
        : { unit, state: UnitState.Held, by: holder };
    });
  }

  private static check(resource: string, units: readonly string[]): void {
    if (units.length === 0 || units.length > Holds.MAX_UNITS) {
      throw HoldsError.invalidHold(
        `between 1 and ${Holds.MAX_UNITS} units at once`,
      );
    }
    if (new Set(units).size !== units.length) {
      throw HoldsError.invalidHold('a unit appears twice');
    }
    if (
      [resource, ...units].some(
        (name) => name.length === 0 || name.length > Holds.MAX_NAME * 2,
      ) ||
      units.some((unit) => unit.length > Holds.MAX_NAME)
    ) {
      throw HoldsError.invalidHold(
        `names are 1 to ${Holds.MAX_NAME} characters, resources up to ${Holds.MAX_NAME * 2}`,
      );
    }
  }

  private static scopeOf(tenantId: string, resource: string): string {
    return `${tenantId}:${resource}`;
  }
}
