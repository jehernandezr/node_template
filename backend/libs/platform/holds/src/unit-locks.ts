/**
 * Port of the short-lived locks on units, kept where they expire on their own (Valkey), so an abandoned hold frees its
 * units without a job. A scope groups the units of one resource of one tenant.
 */
export abstract class UnitLocks {
  /**
   * Locks every unit for the holder, or none: a unit another holder has makes the whole call fail. Units the same holder
   * already has get the new time to live, so asking again extends the hold.
   * @param scope Tenant and resource of the units.
   * @param units The units.
   * @param holderId Who holds them.
   * @param ttlMs How long the lock lasts.
   * @returns The units another holder has; empty when every unit was locked.
   */
  abstract acquire(
    scope: string,
    units: readonly string[],
    holderId: string,
    ttlMs: number,
  ): Promise<readonly string[]>;

  /**
   * Unlocks the units the holder has; units of other holders stay locked.
   * @param scope Tenant and resource of the units.
   * @param units The units.
   * @param holderId Who releases them.
   */
  abstract release(
    scope: string,
    units: readonly string[],
    holderId: string,
  ): Promise<void>;

  /**
   * Reads who holds each locked unit now.
   * @param scope Tenant and resource of the units.
   * @param units The units to look at.
   * @returns Holder by unit, only for units with a live lock.
   */
  abstract holders(
    scope: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>>;
}
