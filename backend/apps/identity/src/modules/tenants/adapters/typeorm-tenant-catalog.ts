import { Injectable } from '@nestjs/common';
import type {
  TenantKind,
  TenantLifecycle,
  TenantListItem,
} from '@contracts/identity';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import {
  TenantCatalog,
  type TenantListing,
  type TenantListingFilter,
} from '../ports/tenant-catalog.ts';
import { TenantEntity } from './entities/tenant.entity.ts';

/**
 * `TenantCatalog` over `tenants` on every shard: each shard returns its first `limit` tenants by slug and the
 * merge keeps the first `limit` of all of them. It reads beside moves, so a move in progress never blocks the
 * list, and a tenant that already left a shard is read on the shard it moved to.
 */
@Injectable()
export class TypeOrmTenantCatalog extends TenantCatalog {
  /** Short enough for two waves of shards to fit in the timeout of `identity.tenants.list.v1`. */
  private static readonly SHARD_TIMEOUT_MS = 2_000;

  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  /** {@inheritDoc TenantCatalog.list} */
  override async list(filter: TenantListingFilter): Promise<TenantListing> {
    const outcome = await this.shards.run(
      (connection) =>
        this.maintenance.runBesideMoves(
          connection.dataSource.manager,
          (manager) => TypeOrmTenantCatalog.page(manager, filter),
        ),
      { shardTimeoutMs: TypeOrmTenantCatalog.SHARD_TIMEOUT_MS },
    );
    const tenants = outcome.results
      .flatMap((result) => result.value)
      .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
      .slice(0, filter.limit)
      .map((row) => TypeOrmTenantCatalog.toItem(row));
    return { tenants, partial: outcome.partial };
  }

  private static page(
    manager: EntityManager,
    filter: TenantListingFilter,
  ): Promise<TenantEntity[]> {
    const query = manager
      .createQueryBuilder(TenantEntity, 'tenant')
      .where(TenantWriteFence.unfenced('"tenant"."tenant_id"'));
    if (filter.status !== null) {
      query.andWhere('tenant.status = :status', { status: filter.status });
    }
    if (filter.search !== null) {
      query.andWhere(
        '(tenant.slug ILIKE :search OR tenant.name ILIKE :search)',
        {
          search: `%${TypeOrmTenantCatalog.escapeLike(filter.search)}%`,
        },
      );
    }
    if (filter.afterSlug !== null) {
      query.andWhere('tenant.slug > :after', { after: filter.afterSlug });
    }
    return query.orderBy('tenant.slug', 'ASC').limit(filter.limit).getMany();
  }

  private static escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, (character) => `\\${character}`);
  }

  private static toItem(row: TenantEntity): TenantListItem {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      region: row.region,
      kind: row.kind as TenantKind,
      status: row.status as TenantLifecycle,
      createdAt: (row.createdAt ?? new Date(0)).toISOString(),
    };
  }
}
