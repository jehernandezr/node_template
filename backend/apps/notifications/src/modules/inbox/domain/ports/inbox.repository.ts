import type { ErasedInboxNotification } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { NotificationState } from '../notification.js';

/** The inbox of one user, routed to the shard of that user with `forUser`. */
export abstract class InboxRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): InboxRepository;

  /**
   * Adds the notification if its id was not present; returns the one stored with that id. The row stores the home
   * tenant of `owner` so it moves with it.
   * @param owner Owner of the inbox.
   * @param notification Notification to add.
   * @returns The stored notification.
   */
  abstract add(
    owner: UserRef,
    notification: NotificationState,
  ): Promise<NotificationState>;

  /**
   * From newest to oldest, after `beforeId`.
   * @param userId Owner of the inbox.
   * @param beforeId Cursor; the first page when omitted.
   * @param limit Page size.
   * @returns The notifications of the page.
   */
  abstract page(
    userId: string,
    beforeId: string | undefined,
    limit: number,
  ): Promise<readonly NotificationState[]>;

  /**
   * Counts the unread notifications of a user.
   * @param userId Owner of the inbox.
   * @returns The unread count.
   */
  abstract unreadCount(userId: string): Promise<number>;

  /**
   * `false` if the notification does not exist or belongs to another user; marking it again does not change the date.
   * @param userId Owner of the inbox.
   * @param notificationId Notification to mark.
   * @param at Instant it was read.
   * @returns `true` when the notification is the user's.
   */
  abstract markRead(
    userId: string,
    notificationId: string,
    at: Date,
  ): Promise<boolean>;

  /**
   * Marks every notification of the user read.
   * @param userId Owner of the inbox.
   * @param at Instant they were read.
   */
  abstract markAllRead(userId: string, at: Date): Promise<void>;

  /**
   * Deletes the inbox of a user.
   * @param userId User to erase.
   * @returns The deleted notifications, for the restore.
   */
  abstract erase(userId: string): Promise<ErasedInboxNotification[]>;

  /**
   * Puts back the notifications an erase deleted; one that already exists is kept.
   * @param user Owner of the inbox.
   * @param notifications Notifications to put back.
   * @returns How many were inserted.
   */
  abstract restore(
    user: UserRef,
    notifications: readonly ErasedInboxNotification[],
  ): Promise<number>;
}
