import type { TenantPlacement } from '../model/tenant-placement.js';

/**
 * Source of truth for tenant placements and for the instances of the
 * logical shards (the catalog). Read side: `ShardRouter` queries it on
 * every cache miss. The Postgres implementation belongs to
 * `@platform/adapters-postgres`; `InMemoryDirectoryStore`, from `@platform/sharding/test-utils`, covers tests. A miss
 * means the row does not exist: an adapter that reads a replica checks its primary before answering `undefined`.
 */
export abstract class DirectoryStore {
  /**
   * Placement of a tenant in lowercase, or `undefined` if the tenant does not exist.
   * @param tenantId Tenant to read.
   * @returns The placement, or `undefined`.
   */
  abstract getPlacement(tenantId: string): Promise<TenantPlacement | undefined>;

  /**
   * Physical instance of a logical shard, or `undefined` if the shard does not exist.
   * @param logicalShard Logical shard.
   * @returns The instance, or `undefined`.
   */
  abstract getInstance(logicalShard: string): Promise<string | undefined>;
}
