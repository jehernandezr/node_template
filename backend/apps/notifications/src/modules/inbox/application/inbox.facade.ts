import type {
  AppNotification,
  ErasedInboxNotification,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { NotificationState } from '../domain/notification.js';

/** What other modules ask of the inbox. */
export abstract class InboxFacade {
  /**
   * Adds the notification in the open transaction; repeating it does not duplicate it.
   * @param user Owner of the inbox.
   * @param notification Notification to add.
   * @returns The stored notification.
   */
  abstract add(
    user: UserRef,
    notification: NotificationState,
  ): Promise<AppNotification>;

  /**
   * Counts the unread notifications of a user.
   * @param user Owner of the inbox.
   * @returns The unread count.
   */
  abstract unreadCount(user: UserRef): Promise<number>;

  /**
   * Deletes the inbox of a user.
   * @param user User to erase.
   * @returns The deleted notifications, for the restore.
   */
  abstract erase(user: UserRef): Promise<ErasedInboxNotification[]>;

  /**
   * Puts back the notifications an erase deleted.
   * @param user Owner of the inbox.
   * @param notifications Notifications to put back.
   * @returns How many were inserted.
   */
  abstract restore(
    user: UserRef,
    notifications: readonly ErasedInboxNotification[],
  ): Promise<number>;
}
