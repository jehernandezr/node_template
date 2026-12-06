import { Injectable } from '@nestjs/common';
import type {
  ErasedInboxNotification,
  NotificationType,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import { In, IsNull } from 'typeorm';
import { InboxRepository } from '../../domain/ports/inbox.repository.js';
import type { NotificationState } from '../../domain/notification.js';
import { NotificationEntity } from './entities/notification.entity.js';

/** `InboxRepository` over `notifications` in the user's shard. */
@Injectable()
export class TypeOrmInboxRepository
  extends UserShardRepository
  implements InboxRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async add(
    owner: UserRef,
    notification: NotificationState,
  ): Promise<NotificationState> {
    return this.write(async (manager) => {
      await manager
        .createQueryBuilder()
        .insert()
        .into(NotificationEntity)
        .values({
          id: notification.id,
          userId: notification.userId,
          homeTenantId: owner.homeTenantId,
          type: notification.type,
          title: notification.title,
          body: notification.body,
          locale: notification.locale,
          createdAt: notification.createdAt,
          readAt: null,
        })
        .orIgnore()
        .execute();
      const row = await manager.findOneByOrFail(NotificationEntity, {
        id: notification.id,
      });
      return TypeOrmInboxRepository.stateOf(row);
    });
  }

  async page(
    userId: string,
    beforeId: string | undefined,
    limit: number,
  ): Promise<readonly NotificationState[]> {
    const rows = await this.read((manager) => {
      const query = manager
        .createQueryBuilder(NotificationEntity, 'n')
        .where('n.userId = :userId', { userId })
        .orderBy('n.id', 'DESC')
        .take(limit);
      if (beforeId !== undefined) {
        query.andWhere('n.id < :beforeId', { beforeId });
      }
      return query.getMany();
    });
    return rows.map((row) => TypeOrmInboxRepository.stateOf(row));
  }

  unreadCount(userId: string): Promise<number> {
    return this.read((manager) =>
      manager.countBy(NotificationEntity, { userId, readAt: IsNull() }),
    );
  }

  async markRead(
    userId: string,
    notificationId: string,
    at: Date,
  ): Promise<boolean> {
    return this.write(async (manager) => {
      const exists = await manager.existsBy(NotificationEntity, {
        id: notificationId,
        userId,
      });
      if (exists) {
        await manager.update(
          NotificationEntity,
          { id: notificationId, userId, readAt: IsNull() },
          { readAt: at },
        );
      }
      return exists;
    });
  }

  async markAllRead(userId: string, at: Date): Promise<void> {
    await this.write((manager) =>
      manager.update(
        NotificationEntity,
        { userId, readAt: IsNull() },
        { readAt: at },
      ),
    );
  }

  async erase(userId: string): Promise<ErasedInboxNotification[]> {
    return this.write(async (manager) => {
      const rows = await manager.findBy(NotificationEntity, { userId });
      if (rows.length > 0) {
        await manager.delete(NotificationEntity, { userId });
      }
      return rows.map((row) => ({
        id: row.id,
        type: row.type as NotificationType,
        title: row.title,
        body: row.body,
        locale: row.locale,
        readAt: row.readAt === null ? null : row.readAt.toISOString(),
        createdAt: (row.createdAt ?? new Date(0)).toISOString(),
      }));
    });
  }

  async restore(
    user: UserRef,
    notifications: readonly ErasedInboxNotification[],
  ): Promise<number> {
    if (notifications.length === 0) {
      return 0;
    }
    return this.write(async (manager) => {
      const present = new Set(
        (
          await manager.findBy(NotificationEntity, {
            id: In(notifications.map((notification) => notification.id)),
          })
        ).map((row) => row.id),
      );
      const missing = notifications.filter(
        (notification) => !present.has(notification.id),
      );
      if (missing.length > 0) {
        await manager.insert(
          NotificationEntity,
          missing.map((notification) => ({
            id: notification.id,
            userId: user.userId,
            homeTenantId: user.homeTenantId,
            type: notification.type,
            title: notification.title,
            body: notification.body,
            locale: notification.locale,
            readAt:
              notification.readAt === null
                ? null
                : new Date(notification.readAt),
            createdAt: new Date(notification.createdAt),
            version: 1,
          })),
        );
      }
      return missing.length;
    });
  }

  private static stateOf(row: NotificationEntity): NotificationState {
    return {
      id: row.id,
      userId: row.userId,
      type: row.type as NotificationType,
      title: row.title,
      body: row.body,
      locale: row.locale,
      createdAt: row.createdAt ?? new Date(0),
      ...(row.readAt === null ? {} : { readAt: row.readAt }),
    };
  }
}
