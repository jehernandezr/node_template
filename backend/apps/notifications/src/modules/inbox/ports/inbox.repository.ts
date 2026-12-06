import type { UserRef } from '@contracts/platform';
import type { NotificationState } from '../domain/notification.ts';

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
   * Deletes one notification of a user; deleting it again does nothing.
   * @param userId Owner of the inbox.
   * @param notificationId Notification to delete.
   * @returns `true` when the inbox still held it.
   */
  abstract remove(userId: string, notificationId: string): Promise<boolean>;

  /**
   * Deletes the inbox of a user.
   * @param userId User to erase.
   * @returns How many notifications were deleted.
   */
  abstract erase(userId: string): Promise<number>;
}
