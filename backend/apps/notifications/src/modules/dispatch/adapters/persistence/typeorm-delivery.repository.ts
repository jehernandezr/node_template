import { Injectable } from '@nestjs/common';
import type {
  ErasedDelivery,
  NotificationChannel,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import { In } from 'typeorm';
import type { Delivery } from '../../domain/delivery.js';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';
import { DeliveryRowMapper } from './delivery-row.mapper.js';
import { DeliveryEntity } from './entities/delivery.entity.js';

/** `DeliveryRepository` over `notification_deliveries` in the user's shard. */
@Injectable()
export class TypeOrmDeliveryRepository
  extends UserShardRepository
  implements DeliveryRepository
{
  private static readonly ERROR_MAX = 500;
  private static readonly NOTIFICATION_LOCK_SPACE = 0x4e44;
  private static readonly COLUMNS =
    '"id", "notification_id", "user_id", "home_tenant_id", "channel", "status", "attempts", "next_attempt_at", "title", "body", "locale", "provider_id", "error", "version"';
  private static readonly VALUES =
    '$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 1';

  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * A single `INSERT ... ON CONFLICT` so that two writes of the same delivery do not collide on the key; the
   * conflict bumps `version` and `updated_at` by hand because TypeORM's upsert does not.
   */
  async save(delivery: Delivery): Promise<void> {
    await this.write((manager) =>
      manager.query(
        `INSERT INTO "notification_deliveries" (${TypeOrmDeliveryRepository.COLUMNS}) VALUES (${TypeOrmDeliveryRepository.VALUES}) ON CONFLICT ("id") DO UPDATE SET "status" = EXCLUDED."status", "attempts" = EXCLUDED."attempts", "next_attempt_at" = EXCLUDED."next_attempt_at", "title" = EXCLUDED."title", "body" = EXCLUDED."body", "locale" = EXCLUDED."locale", "provider_id" = EXCLUDED."provider_id", "error" = EXCLUDED."error", "version" = "notification_deliveries"."version" + 1, "updated_at" = now()`,
        TypeOrmDeliveryRepository.parametersOf(delivery),
      ),
    );
  }

  /** A single `INSERT ... ON CONFLICT DO NOTHING`: a delivery already stored under its id is left as it is. */
  async add(delivery: Delivery): Promise<boolean> {
    const rows = await this.write(
      (manager) =>
        manager.query(
          `INSERT INTO "notification_deliveries" (${TypeOrmDeliveryRepository.COLUMNS}) VALUES (${TypeOrmDeliveryRepository.VALUES}) ON CONFLICT DO NOTHING RETURNING "id"`,
          TypeOrmDeliveryRepository.parametersOf(delivery),
        ) as Promise<readonly unknown[]>,
    );
    return rows.length > 0;
  }

  /** A transaction-level advisory lock keyed on the notification id. */
  async lockNotification(notificationId: string): Promise<void> {
    await this.write((manager) =>
      manager.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [
        TypeOrmDeliveryRepository.NOTIFICATION_LOCK_SPACE,
        notificationId,
      ]),
    );
  }

  async ofNotification(notificationId: string): Promise<readonly Delivery[]> {
    const rows = await this.read((manager) =>
      manager.findBy(DeliveryEntity, { notificationId }),
    );
    return rows.map((row) => DeliveryRowMapper.toDomain(row));
  }

  async erase(userId: string): Promise<ErasedDelivery[]> {
    return this.write(async (manager) => {
      const rows = await manager.findBy(DeliveryEntity, { userId });
      if (rows.length > 0) {
        await manager.delete(DeliveryEntity, { userId });
      }
      return rows.map((row) => ({
        id: row.id,
        notificationId: row.notificationId,
        channel: row.channel as NotificationChannel,
        status: row.status,
        attempts: row.attempts,
        title: row.title,
        body: row.body,
        locale: row.locale,
        nextAttemptAt: row.nextAttemptAt.toISOString(),
        providerId: row.providerId,
        error: row.error,
      }));
    });
  }

  async restore(
    user: UserRef,
    deliveries: readonly ErasedDelivery[],
  ): Promise<number> {
    if (deliveries.length === 0) {
      return 0;
    }
    return this.write(async (manager) => {
      const present = new Set(
        (
          await manager.findBy(DeliveryEntity, {
            id: In(deliveries.map((delivery) => delivery.id)),
          })
        ).map((row) => row.id),
      );
      const missing = deliveries.filter(
        (delivery) => !present.has(delivery.id),
      );
      if (missing.length > 0) {
        await manager.insert(
          DeliveryEntity,
          missing.map((delivery) => ({
            ...delivery,
            userId: user.userId,
            homeTenantId: user.homeTenantId,
            nextAttemptAt: new Date(delivery.nextAttemptAt),
            version: 1,
          })),
        );
      }
      return missing.length;
    });
  }

  private static parametersOf(delivery: Delivery): unknown[] {
    return [
      delivery.id,
      delivery.notificationId,
      delivery.userId,
      delivery.homeTenantId,
      delivery.channel,
      delivery.status,
      delivery.attempts,
      delivery.nextAttemptAt,
      delivery.title,
      delivery.body,
      delivery.locale,
      delivery.providerId ?? null,
      delivery.error?.slice(0, TypeOrmDeliveryRepository.ERROR_MAX) ?? null,
    ];
  }
}
