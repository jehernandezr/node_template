/**
 * Port of the units taken for good, kept under a unique constraint (PostgreSQL) so a unit is never taken twice, even
 * when two holds race past an expired lock. The tenant is the one of the request context.
 */
export abstract class UnitClaims {
  /**
   * Takes every unit for the owner, or none.
   * @param resource The resource of the units.
   * @param units The units.
   * @param ownerRef The record that owns them, such as a booking id.
   * @returns The units another owner already has; empty when every unit was taken.
   */
  abstract claim(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<readonly string[]>;

  /**
   * Reads which units are taken and by whom.
   * @param resource The resource.
   * @param units The units to look at.
   * @returns Owner by unit, only for taken units.
   */
  abstract taken(
    resource: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>>;

  /**
   * Gives back the units of an owner, such as the seats of a cancelled booking; units of other owners stay taken.
   * @param resource The resource.
   * @param units The units.
   * @param ownerRef The owner that gives them back.
   */
  abstract free(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<void>;
}
