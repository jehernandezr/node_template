import { Injectable } from '@nestjs/common';
import { CustomerStatus } from '@contracts/identity';
import { DurationMs } from '@platform/kernel';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { And, Equal, IsNull, LessThan } from 'typeorm';
import {
  CustomerGuestRetention,
  type GuestRetention,
} from '../ports/customer-guest-retention.ts';
import { CustomerAccountEntity } from './entities/customer-account.entity.ts';

/**
 * Walks the shards and, in each one, erases the guests of each business with a retention that are older than it: the
 * email becomes `<id>@erased.invalid`, the name `-`, and `erased_at` records when. A claimed guest is no longer a
 * guest, and the rows a moved business left behind are skipped. A down shard is retried on the next run.
 */
@Injectable()
export class TypeOrmCustomerGuestRetention extends CustomerGuestRetention {
  private static readonly ERASED_EMAIL_DOMAIN = '@erased.invalid';
  private static readonly ERASED_NAME = '-';

  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  override async eraseUnclaimed(
    retentions: readonly GuestRetention[],
    now: Date,
  ): Promise<number> {
    const outcome = await this.maintenance.everyShard(async (manager) => {
      let erased = 0;
      for (const retention of retentions) {
        const result = await manager
          .createQueryBuilder()
          .update(CustomerAccountEntity)
          .set({
            email: () =>
              `"id"::text || '${TypeOrmCustomerGuestRetention.ERASED_EMAIL_DOMAIN}'`,
            displayName: TypeOrmCustomerGuestRetention.ERASED_NAME,
            erasedAt: now,
          })
          .where({
            tenantId: And(
              Equal(retention.tenantId),
              TenantWriteFence.unfencedTenant(),
            ),
            status: CustomerStatus.Guest,
            erasedAt: IsNull(),
            createdAt: LessThan(
              new Date(now.getTime() - retention.days * DurationMs.Day),
            ),
          })
          .execute();
        erased += result.affected ?? 0;
      }
      return erased;
    });
    return AcrossShards.total(outcome);
  }
}
