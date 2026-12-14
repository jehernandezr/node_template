import { Injectable } from '@nestjs/common';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, LessThanOrEqual } from 'typeorm';
import { DeliveryStatus, type Delivery } from '../domain/delivery.ts';
import { FailedDeliveries } from '../ports/failed-deliveries.ts';
import { DeliveryRowMapper } from './delivery-row.mapper.ts';
import { DeliveryEntity } from './entities/delivery.entity.ts';

/**
 * Pending or failed deliveries of each shard whose next attempt is due, excluding those of tenants already
 * moved to another shard: their new shard retries those.
 */
@Injectable()
export class TypeOrmFailedDeliveries extends FailedDeliveries {
  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  override async due(now: Date, limit: number): Promise<readonly Delivery[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(DeliveryEntity, {
        where: {
          status: In([DeliveryStatus.Pending, DeliveryStatus.Failed]),
          nextAttemptAt: LessThanOrEqual(now),
          homeTenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { nextAttemptAt: 'ASC' },
        take: limit,
      }),
    );
    return AcrossShards.rows(outcome).map((row) =>
      DeliveryRowMapper.toDomain(row),
    );
  }
}
