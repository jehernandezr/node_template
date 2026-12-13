import { Injectable } from '@nestjs/common';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
  type TenantParent,
} from '@platform/persistence';
import { LessThan } from 'typeorm';
import { PasswordResetRetention } from '../ports/password-reset-retention.ts';
import { PasswordResetEntity } from './entities/password-reset.entity.ts';

/**
 * Walks the shards and deletes the expired recoveries in each one, except those of users whose home tenant
 * was already moved to another shard. A down shard is retried on the next run.
 */
@Injectable()
export class TypeOrmPasswordResetRetention extends PasswordResetRetention {
  private static readonly USERS: TenantParent = {
    table: 'users',
    key: 'id',
    tenant: 'home_tenant_id',
  };

  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  override async purgeExpiredBefore(cutoff: Date): Promise<number> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, async (manager) => {
        const result = await manager.delete(PasswordResetEntity, {
          expiresAt: LessThan(cutoff),
          userId: TenantWriteFence.unfencedVia(
            TypeOrmPasswordResetRetention.USERS,
          ),
        });
        return result.affected ?? 0;
      }),
    );
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }
}
