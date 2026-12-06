import { Injectable } from '@nestjs/common';
import type {
  ErasedPreferences,
  NotificationChannel,
  NotificationType,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { IdGenerator } from '@platform/kernel';
import { RepositoryKit, UserShardRepository } from '@platform/persistence';
import { NotificationPreferences } from '../../domain/notification-preferences.js';
import { PreferencesRepository } from '../../domain/ports/preferences.repository.js';
import { NotificationPreferencesEntity } from './entities/notification-preferences.entity.js';

/** `PreferencesRepository` over `notification_preferences` in the user's shard. */
@Injectable()
export class TypeOrmPreferencesRepository
  extends UserShardRepository
  implements PreferencesRepository
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async find(userId: string): Promise<NotificationPreferences | undefined> {
    const row = await this.read((manager) =>
      manager.findOneBy(NotificationPreferencesEntity, { userId }),
    );
    return row === null
      ? undefined
      : NotificationPreferences.of({
          enabled: row.enabled.map((entry) => ({
            type: entry.type as NotificationType,
            channels: entry.channels as NotificationChannel[],
          })),
          quietStart: row.quietStart,
          quietEnd: row.quietEnd,
          timezone: row.timezone,
        });
  }

  /** Replaces the whole row: saving the same preferences twice leaves a single identical row. */
  async save(
    owner: UserRef,
    preferences: NotificationPreferences,
  ): Promise<void> {
    const view = preferences.toView();
    await this.write((manager) =>
      manager
        .createQueryBuilder()
        .insert()
        .into(NotificationPreferencesEntity)
        .values({
          id: this.ids.next().toString(),
          userId: owner.userId,
          homeTenantId: owner.homeTenantId,
          enabled: view.enabled,
          quietStart: view.quietStart,
          quietEnd: view.quietEnd,
          timezone: view.timezone,
        })
        .orUpdate(
          ['enabled', 'quiet_start', 'quiet_end', 'timezone', 'home_tenant_id'],
          ['user_id'],
        )
        .execute(),
    );
  }

  async erase(userId: string): Promise<ErasedPreferences[]> {
    return this.write(async (manager) => {
      const rows = await manager.findBy(NotificationPreferencesEntity, {
        userId,
      });
      if (rows.length > 0) {
        await manager.delete(NotificationPreferencesEntity, { userId });
      }
      return rows.map((row) => ({
        id: row.id,
        enabled: row.enabled.map((entry) => ({
          type: entry.type as NotificationType,
          channels: entry.channels as NotificationChannel[],
        })),
        quietStart: row.quietStart,
        quietEnd: row.quietEnd,
        timezone: row.timezone,
      }));
    });
  }

  async restore(
    user: UserRef,
    preferences: readonly ErasedPreferences[],
  ): Promise<number> {
    if (preferences.length === 0) {
      return 0;
    }
    return this.write(async (manager) => {
      const present = await manager.countBy(NotificationPreferencesEntity, {
        userId: user.userId,
      });
      if (present > 0) {
        return 0;
      }
      await manager.insert(
        NotificationPreferencesEntity,
        preferences.map((row) => ({
          ...row,
          userId: user.userId,
          homeTenantId: user.homeTenantId,
          version: 1,
        })),
      );
      return preferences.length;
    });
  }
}
