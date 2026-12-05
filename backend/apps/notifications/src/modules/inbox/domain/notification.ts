import type { NotificationType } from '@contracts/notifications';

/** A notification in a user's inbox. */
export interface NotificationState {
  readonly id: string;
  readonly userId: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  readonly locale: string;
  readonly createdAt: Date;
  readonly readAt?: Date;
}
