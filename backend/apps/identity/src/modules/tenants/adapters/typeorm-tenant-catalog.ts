import { Injectable } from '@nestjs/common';
import type {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantCount,
  TenantKind,
  TenantLifecycle,
  TenantListItem,
} from '@contracts/identity';
import {
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import {
  And,
  ILike,
  IsNull,
  MoreThan,
  Not,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import {
  TenantCatalog,
  type GuestRetention,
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

  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  /** {@inheritDoc TenantCatalog.list} */
  override async list(filter: TenantListingFilter): Promise<TenantListing> {
    const outcome = await this.maintenance.everyShardBesideMoves(
      (manager) => TypeOrmTenantCatalog.page(manager, filter),
      { shardTimeoutMs: TypeOrmTenantCatalog.SHARD_TIMEOUT_MS },
    );
    const tenants = outcome.results
      .flatMap((result) => result.value)
      .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
      .slice(0, filter.limit)
      .map((row) => TypeOrmTenantCatalog.toItem(row));
    return { tenants, partial: outcome.partial };
  }

  /** {@inheritDoc TenantCatalog.count} */
  override async count(): Promise<TenantCount> {
    const outcome = await this.maintenance.everyShardBesideMoves(
      (manager) =>
        manager.count(TenantEntity, {
          where: { tenantId: TenantWriteFence.unfencedTenant() },
        }),
      { shardTimeoutMs: TypeOrmTenantCatalog.SHARD_TIMEOUT_MS },
    );
    return {
      tenants: outcome.results.reduce((sum, result) => sum + result.value, 0),
      partial: outcome.partial,
    };
  }

  override async guestRetentions(): Promise<readonly GuestRetention[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(TenantEntity, {
        where: {
          tenantId: TenantWriteFence.unfencedTenant(),
          customerGuestRetentionDays: Not(IsNull()),
        },
      }),
    );
    return outcome.results
      .flatMap((result) => result.value)
      .map((row) => ({
        tenantId: row.id,
        days: row.customerGuestRetentionDays ?? 0,
      }));
  }

  private static page(
    manager: EntityManager,
    filter: TenantListingFilter,
  ): Promise<TenantEntity[]> {
    const after = filter.afterSlug === null ? null : MoreThan(filter.afterSlug);
    const matching = (
      extra: FindOptionsWhere<TenantEntity>,
    ): FindOptionsWhere<TenantEntity> => ({
      tenantId: TenantWriteFence.unfencedTenant(),
      ...(filter.status === null ? {} : { status: filter.status }),
      ...(after === null ? {} : { slug: after }),
      ...extra,
    });
    const pattern =
      filter.search === null
        ? null
        : `%${TypeOrmTenantCatalog.escapeLike(filter.search)}%`;
    return manager.find(TenantEntity, {
      where:
        pattern === null
          ? matching({})
          : [
              matching({
                slug:
                  after === null ? ILike(pattern) : And(ILike(pattern), after),
              }),
              matching({ name: ILike(pattern) }),
            ],
      order: { slug: 'ASC' },
      take: filter.limit,
    });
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
      customerSignUp: row.customerSignUp as CustomerSignUpMode,
      customerGuests: row.customerGuests as CustomerGuestMode,
      customerGuestRetentionDays: row.customerGuestRetentionDays,
      createdAt: (row.createdAt ?? new Date(0)).toISOString(),
    };
  }
}
