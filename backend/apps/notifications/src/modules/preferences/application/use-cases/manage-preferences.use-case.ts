import { Injectable } from '@nestjs/common';
import type {
  ErasedPreferences,
  NotificationPreferences as PreferencesView,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { NotificationsDefaults } from '../../../../shared/constants/notifications-defaults.constants.js';
import { NotificationPreferences } from '../../domain/notification-preferences.js';
import { PreferencesRepository } from '../../domain/ports/preferences.repository.js';
import { PreferencesFacade } from '../preferences.facade.js';

/** Reads and saves the user's preferences in their shard. */
@Injectable()
export class ManagePreferencesUseCase extends PreferencesFacade {
  private static readonly DEFAULTS: PreferencesView = {
    enabled: [],
    quietStart: NotificationsDefaults.quietStart,
    quietEnd: NotificationsDefaults.quietEnd,
    timezone: NotificationsDefaults.timezone,
  };

  constructor(private readonly preferences: PreferencesRepository) {
    super();
  }

  override async get(user: UserRef): Promise<NotificationPreferences> {
    const saved = await this.preferences.forUser(user).find(user.userId);
    return (
      saved ?? NotificationPreferences.of(ManagePreferencesUseCase.DEFAULTS)
    );
  }

  /**
   * Saves the user's channels per type and quiet hours.
   * @param user Owner of the preferences.
   * @param view Preferences to save.
   * @throws InvalidQuietHoursError if the schedule is not valid; saves nothing.
   */
  async save(user: UserRef, view: PreferencesView): Promise<void> {
    const preferences = NotificationPreferences.of(view);
    await this.preferences.forUser(user).save(user, preferences);
  }

  override erase(user: UserRef): Promise<ErasedPreferences[]> {
    return this.preferences.forUser(user).erase(user.userId);
  }

  override restore(
    user: UserRef,
    preferences: readonly ErasedPreferences[],
  ): Promise<number> {
    return this.preferences.forUser(user).restore(user, preferences);
  }
}
