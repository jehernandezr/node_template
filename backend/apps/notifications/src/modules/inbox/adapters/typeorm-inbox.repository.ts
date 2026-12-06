import { Injectable } from '@nestjs/common';
import type { NotificationType } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import { IsNull } from 'typeorm';
import { InboxRepository } from '../ports/inbox.repository.ts';
import type { NotificationState } from '../domain/notification.ts';
import { NotificationEntity } from './entities/notification.entity.ts';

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

  async remove(userId: string, notificationId: string): Promise<boolean> {
    const result = await this.write((manager) =>
      manager.delete(NotificationEntity, { id: notificationId, userId }),
    );
    return (result.affected ?? 0) > 0;
  }

  async erase(userId: string): Promise<number> {
    const result = await this.write((manager) =>
      manager.delete(NotificationEntity, { userId }),
    );
    return result.affected ?? 0;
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
