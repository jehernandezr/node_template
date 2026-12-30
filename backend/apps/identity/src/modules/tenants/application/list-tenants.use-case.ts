import { Injectable } from '@nestjs/common';
import type {
  ListTenantsInput,
  TenantCount,
  TenantListPage,
} from '@contracts/identity';
import { Pagination } from '@contracts/platform';
import type { UseCase } from '@platform/kernel';
import { TenantCatalog } from '../ports/tenant-catalog.ts';

/**
 * Pages and counts the tenants of the region, ordered by slug, for the backoffice. The cursor is the slug of the last tenant
 * of the page: slugs are unique across the platform and fit in the cursor alphabet, so they need no encoding.
 */
@Injectable()
export class ListTenantsUseCase implements UseCase<
  ListTenantsInput,
  TenantListPage
> {
  constructor(private readonly catalog: TenantCatalog) {}

  /**
   * Reads one page of tenants.
   * @param input Lifecycle, text, cursor and page size.
   * @returns The page, partial when a shard did not answer.
   */
  async execute(input: ListTenantsInput): Promise<TenantListPage> {
    const limit = input.limit ?? Pagination.defaultLimit;
    const listing = await this.catalog.list({
      status: input.status ?? null,
      search: input.search ?? null,
      afterSlug: input.after ?? null,
      limit: limit + 1,
    });
    const items = listing.tenants.slice(0, limit);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        listing.tenants.length > limit && last !== undefined ? last.slug : null,
      partial: listing.partial,
    };
  }

  /**
   * Counts the tenants of the region.
   * @returns How many there are, partial when a shard did not answer.
   */
  count(): Promise<TenantCount> {
    return this.catalog.count();
  }
}
