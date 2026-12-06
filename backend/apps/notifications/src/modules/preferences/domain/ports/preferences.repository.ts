import type { ErasedPreferences } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { NotificationPreferences } from '../notification-preferences.js';

/** Preferences of one user, routed to the shard of that user with `forUser`. */
export abstract class PreferencesRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): PreferencesRepository;

  /**
   * Reads the preferences of a user.
   * @param userId Owner of the preferences.
   * @returns The preferences, or `undefined` when never saved.
   */
  abstract find(userId: string): Promise<NotificationPreferences | undefined>;

  /**
   * Saves the preferences of a user.
   * The row stores the home tenant of `owner` so it moves with it.
   * @param owner Owner of the preferences.
   * @param preferences Preferences to save.
   */
  abstract save(
    owner: UserRef,
    preferences: NotificationPreferences,
  ): Promise<void>;

  /**
   * Deletes the preferences of a user.
   * @param userId User to erase.
   * @returns The deleted rows, for the restore.
   */
  abstract erase(userId: string): Promise<ErasedPreferences[]>;

  /**
   * Puts back the preferences an erase deleted; a row that already exists is kept.
   * @param user Owner of the preferences.
   * @param preferences Rows to put back.
   * @returns How many were inserted.
   */
  abstract restore(
    user: UserRef,
    preferences: readonly ErasedPreferences[],
  ): Promise<number>;
}
