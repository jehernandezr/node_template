import type { TenantPlacementStatus } from '../enums/tenant-placement-status.enum.ts';

/**
 * Where a tenant lives according to the service that placed it: its region and the shard groups it chose. Each service
 * translates each group to its own logical shard.
 */
export interface TenantDirectoryEntry {
  tenantId: string;
  region: string;
  /** Shard groups, in the directory order of whoever placed it. */
  groups: string[];
  /** `true` when the tenant is the exclusive owner of its shards. */
  dedicated: boolean;
}

/** The tenant whose row is removed from a service's directory. */
export interface TenantDirectoryRef {
  tenantId: string;
}

/** Acknowledgment of placing or removing a tenant in a service's directory. */
export interface TenantDirectoryAck {
  tenantId: string;
}

/** A logical shard of a tenant and the physical instance that hosts it. */
export interface TenantShardPlacement {
  logicalShard: string;
  /** `null` when the catalog of the service has no instance for the shard. */
  instance: string | null;
}

/** Where a service routes a tenant: its region, status, ownership, version and shards. */
export interface TenantDirectoryPlacement {
  region: string;
  status: TenantPlacementStatus;
  /** `true` when the tenant is the exclusive owner of its shards. */
  dedicated: boolean;
  /** Increases with each placement change. */
  version: number;
  shards: TenantShardPlacement[];
}

/** What a service's shard directory holds for a tenant. */
export interface TenantDirectoryDescription {
  tenantId: string;
  /** `null` when the service does not hold the tenant. */
  placement: TenantDirectoryPlacement | null;
}
