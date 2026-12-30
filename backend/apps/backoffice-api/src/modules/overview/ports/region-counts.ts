import type { TenantCount } from '@contracts/identity';

/** The counts other services keep for the backoffice overview. */
export abstract class RegionCounts {
  /**
   * How many tenants the region has, for the overview card.
   * @returns How many there are, partial when a shard did not answer.
   */
  abstract tenants(): Promise<TenantCount>;

  /**
   * Counts the unfinished sagas that wait for a person.
   * @returns How many of the listed unfinished sagas require an intervention.
   */
  abstract sagasNeedingIntervention(): Promise<number>;
}
