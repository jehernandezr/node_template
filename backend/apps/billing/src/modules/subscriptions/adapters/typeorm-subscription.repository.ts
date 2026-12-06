import { Injectable } from '@nestjs/common';
import { RepositoryKit, TenantIsolatedRepository } from '@platform/persistence';
import { SubscriptionRepository } from '../ports/subscription.repository.ts';
import type { Subscription } from '../domain/subscription.ts';
import { SubscriptionEntity } from './entities/subscription.entity.ts';
import { SubscriptionMapper } from './subscription.mapper.ts';

/** `SubscriptionRepository` over `subscriptions` of the tenant shard. */
@Injectable()
export class TypeOrmSubscriptionRepository
  extends TenantIsolatedRepository
  implements SubscriptionRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async find(): Promise<Subscription | undefined> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(SubscriptionEntity, { tenantId }),
    );
    return row === null ? undefined : SubscriptionMapper.toDomain(row);
  }

  async lock(): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager
        .createQueryBuilder(SubscriptionEntity, 'subscription')
        .setLock('pessimistic_write')
        .where('subscription.tenantId = :tenantId', { tenantId })
        .getOne(),
    );
  }

  insert(subscription: Subscription): Promise<void> {
    return this.insertOwned(
      SubscriptionEntity,
      SubscriptionMapper.toRow(subscription),
    );
  }

  update(subscription: Subscription): Promise<void> {
    return this.updateOwned(
      SubscriptionEntity,
      SubscriptionMapper.toRow(subscription),
    );
  }

  async remove(): Promise<boolean> {
    const tenantId = this.tenantId();
    const result = await this.write((manager) =>
      manager.delete(SubscriptionEntity, { tenantId }),
    );
    return (result.affected ?? 0) > 0;
  }
}
