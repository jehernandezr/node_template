import type { AppNotification } from '@contracts/notifications';
import type { NotificationState } from './notification.js';

/** How an inbox notification goes out through the contract. Pure utility. */
export class NotificationViews {
  /**
   * Builds the API view of a notification.
   * @param state Stored notification.
   * @returns The notification as the API returns it.
   */
  static of(state: NotificationState): AppNotification {
    return {
      id: state.id,
      type: state.type,
      title: state.title,
      body: state.body,
      createdAt: state.createdAt.toISOString(),
      read: state.readAt !== undefined,
    };
  }
}
