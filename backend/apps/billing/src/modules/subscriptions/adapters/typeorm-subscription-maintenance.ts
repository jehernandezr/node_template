import { Injectable } from '@nestjs/common';
import { SubscriptionStatus } from '@contracts/billing';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, LessThan, type EntityManager } from 'typeorm';
import { SubscriptionMaintenance } from '../ports/subscription-maintenance.ts';
import { SubscriptionEntity } from './entities/subscription.entity.ts';

/**
 * `subscriptions` queries across all shards, in cross-tenant maintenance transactions, excluding tenants
 * that have already moved to another shard.
 */
@Injectable()
export class TypeOrmSubscriptionMaintenance extends SubscriptionMaintenance {
  private static readonly OPEN = [
    SubscriptionStatus.Trialing,
    SubscriptionStatus.Active,
    SubscriptionStatus.PastDue,
  ];

  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  override dueForClosing(today: string): Promise<readonly string[]> {
    return this.tenantsWhere((manager) =>
      manager.find(SubscriptionEntity, {
        select: { id: true, tenantId: true },
        where: {
          status: In(TypeOrmSubscriptionMaintenance.OPEN),
          periodEnd: LessThan(today),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
      }),
    );
  }

  override pastDueBefore(cutoff: Date): Promise<readonly string[]> {
    return this.tenantsWhere((manager) =>
      manager.find(SubscriptionEntity, {
        select: { id: true, tenantId: true },
        where: {
          status: SubscriptionStatus.PastDue,
          pastDueSince: LessThan(cutoff),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
      }),
    );
  }

  private async tenantsWhere(
    query: (manager: EntityManager) => Promise<SubscriptionEntity[]>,
  ): Promise<readonly string[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, query),
    );
    return outcome.results.flatMap((result) =>
      result.value.map((row) => row.tenantId),
    );
  }
}
