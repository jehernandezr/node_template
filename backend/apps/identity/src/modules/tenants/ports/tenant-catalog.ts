import type { TenantLifecycle, TenantListItem } from '@contracts/identity';

/** Filters of a pass over the tenants of every shard. */
export interface TenantListingFilter {
  readonly status: TenantLifecycle | null;
  readonly search: string | null;
  readonly afterSlug: string | null;
  readonly limit: number;
}

/** Tenants found on the shards, ordered by slug, and whether a shard was left out. */
export interface TenantListing {
  readonly tenants: readonly TenantListItem[];
  readonly partial: boolean;
}

/** The tenants of every shard of the region, for the backoffice. */
export abstract class TenantCatalog {
  /**
   * The first tenants by slug that match the filter, across every shard.
   * @param filter Lifecycle, text, slug to start after and how many to return at most.
   * @returns Up to `limit` tenants ordered by slug, partial when a shard did not answer.
   */
  abstract list(filter: TenantListingFilter): Promise<TenantListing>;
}
