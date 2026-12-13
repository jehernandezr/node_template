import { Injectable } from '@nestjs/common';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { ShardsUnavailableError } from '../../../shared/errors/shards-unavailable.error.ts';
import { IsNull, Not } from 'typeorm';
import { MemberTombstones } from '../ports/member-tombstones.ts';
import { TenantMemberEntity } from './entities/tenant-member.entity.ts';

/**
 * `MemberTombstones` over the soft-deleted rows of `tenant_members`, one maintenance transaction per shard. Rows
 * of tenants that already moved to another shard are left to that shard.
 */
@Injectable()
export class TypeOrmMemberTombstones extends MemberTombstones {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  /** {@inheritDoc MemberTombstones.forget} */
  override async forget(userId: string): Promise<void> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, (manager) =>
        manager
          .createQueryBuilder()
          .delete()
          .from(TenantMemberEntity)
          .where({ userId, deletedAt: Not(IsNull()) })
          .andWhere(TenantWriteFence.unfenced('"tenant_members"."tenant_id"'))
          .execute(),
      ),
    );
    TenantMaintenanceSession.requireEveryShard(outcome);
    if (outcome.partial) {
      throw new ShardsUnavailableError(
        'Member tombstone erasure',
        outcome.failures.map((failure) => failure.shard),
      );
    }
  }
}
