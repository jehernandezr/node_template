import { Injectable } from '@nestjs/common';
import type {
  NotificationChannel,
  NotificationType,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { IdGenerator } from '@platform/kernel';
import { ManagerIntent, RepositoryKit } from '@platform/persistence';
import { NotificationPreferences } from '../../domain/notification-preferences.js';
import { PreferencesRepository } from '../../domain/ports/preferences.repository.js';
import { NotificationPreferencesEntity } from './entities/notification-preferences.entity.js';

/** `PreferencesRepository` over `notification_preferences` in the user's shard. */
@Injectable()
export class TypeOrmPreferencesRepository extends PreferencesRepository {
  constructor(
    private readonly kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  override async find(
    userId: string,
  ): Promise<NotificationPreferences | undefined> {
    const row = await this.kit.provider.run(
      { feature: this.kit.feature, intent: ManagerIntent.Read },
      (manager) => manager.findOneBy(NotificationPreferencesEntity, { userId }),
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
  override async save(
    owner: UserRef,
    preferences: NotificationPreferences,
  ): Promise<void> {
    const view = preferences.toView();
    await this.kit.provider.run(
      { feature: this.kit.feature, intent: ManagerIntent.Write },
      (manager) =>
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
            [
              'enabled',
              'quiet_start',
              'quiet_end',
              'timezone',
              'home_tenant_id',
            ],
            ['user_id'],
          )
          .execute(),
    );
  }

  override async erase(userId: string): Promise<number> {
    const result = await this.kit.provider.run(
      { feature: this.kit.feature, intent: ManagerIntent.Write },
      (manager) => manager.delete(NotificationPreferencesEntity, { userId }),
    );
    return result.affected ?? 0;
  }
}
