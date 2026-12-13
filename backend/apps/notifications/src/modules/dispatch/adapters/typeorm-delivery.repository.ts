import { Injectable } from '@nestjs/common';
import {
  AdvisoryLock,
  EntityQueries,
  RepositoryKit,
  UserShardRepository,
} from '@platform/persistence';
import type { Delivery } from '../domain/delivery.ts';
import { DeliveryRepository } from '../ports/delivery.repository.ts';
import { DeliveryRowMapper } from './delivery-row.mapper.ts';
import { DeliveryEntity } from './entities/delivery.entity.ts';

/** `DeliveryRepository` over `notification_deliveries` in the user's shard. */
@Injectable()
export class TypeOrmDeliveryRepository
  extends UserShardRepository
  implements DeliveryRepository
{
  private static readonly ERROR_MAX = 500;
  private static readonly NOTIFICATION_LOCK_SPACE = 0x4e44;
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /** An upsert by id, so two writes of the same delivery do not collide on the key. */
  async save(delivery: Delivery): Promise<void> {
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        DeliveryEntity,
        TypeOrmDeliveryRepository.rowOf(delivery),
        {
          conflict: ['id'],
          overwrite: [
            'status',
            'attempts',
            'nextAttemptAt',
            'title',
            'body',
            'locale',
            'providerId',
            'error',
          ],
        },
      ),
    );
  }

  /** Inserts unless a delivery is already stored under its id, which is left as it is. */
  async add(delivery: Delivery): Promise<boolean> {
    return this.write((manager) =>
      EntityQueries.insertIfAbsent(
        manager,
        DeliveryEntity,
        TypeOrmDeliveryRepository.rowOf(delivery),
      ),
    );
  }

  /** A transaction-level advisory lock keyed on the notification id. */
  async lockNotification(notificationId: string): Promise<void> {
    await this.write((manager) =>
      EntityQueries.lock(
        manager,
        AdvisoryLock.inSpace(
          TypeOrmDeliveryRepository.NOTIFICATION_LOCK_SPACE,
          notificationId,
        ),
        { transaction: true },
      ),
    );
  }

  async ofNotification(notificationId: string): Promise<readonly Delivery[]> {
    const rows = await this.read((manager) =>
      manager.findBy(DeliveryEntity, { notificationId }),
    );
    return rows.map((row) => DeliveryRowMapper.toDomain(row));
  }

  async erase(userId: string): Promise<number> {
    const result = await this.write((manager) =>
      manager.delete(DeliveryEntity, { userId }),
    );
    return result.affected ?? 0;
  }

  private static rowOf(delivery: Delivery): DeliveryEntity {
    return {
      id: delivery.id,
      notificationId: delivery.notificationId,
      userId: delivery.userId,
      homeTenantId: delivery.homeTenantId,
      channel: delivery.channel,
      status: delivery.status,
      attempts: delivery.attempts,
      nextAttemptAt: delivery.nextAttemptAt,
      title: delivery.title,
      body: delivery.body,
      locale: delivery.locale,
      providerId: delivery.providerId ?? null,
      error:
        delivery.error?.slice(0, TypeOrmDeliveryRepository.ERROR_MAX) ?? null,
    };
  }
}
