import type { Page, UserRef } from '@contracts/platform';
import type {
  EmailTemplate,
  NotificationChannel,
  NotificationType,
  TemplateParameter,
} from '../enums/notifications.enum.js';

/** Notification in a user's inbox. The server generates the text in the user's language. */
export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export type NotificationPage = Page<AppNotification>;

/** Number of unread notifications in the inbox. */
export interface UnreadCount {
  count: number;
}

/** Marks a notification in the user's inbox as read. */
export interface MarkNotificationReadRequest {
  notificationId: string;
}

/** Channels through which the user receives a notification type. */
export interface NotificationPreferenceEntry {
  type: NotificationType;
  channels: NotificationChannel[];
}

/** User preferences: types and channels, quiet hours and time zone. */
export interface NotificationPreferences {
  enabled: NotificationPreferenceEntry[];
  /** Start time of the quiet hours, `HH:mm`. */
  quietStart: string;
  /** End time of the quiet hours, `HH:mm`. */
  quietEnd: string;
  /** IANA time zone where the quiet hours apply. */
  timezone: string;
}

/** Value that fills an email template or the text of a notification. */
export interface TemplateParameterValue {
  name: TemplateParameter;
  value: string;
}

/** Input of the call that sends a transactional email. */
export interface SendEmailInput {
  messageId: string;
  template: EmailTemplate;
  to: string;
  locale?: string;
  parameters: TemplateParameterValue[];
}

/** Result of sending a transactional email. */
export interface SendEmailResult {
  messageId: string;
}

/** Input of the call that notifies a user through their channels. */
export interface NotifyUserInput {
  notificationId: string;
  user: UserRef;
  tenantId: string;
  type: NotificationType;
  parameters: TemplateParameterValue[];
}

/** Result of notifying a user: the channels through which it went out. */
export interface NotifyUserResult {
  notificationId: string;
  channels: NotificationChannel[];
}

/** Input of the call that deletes a user's notification data. */
export interface EraseNotificationsUserInput {
  user: UserRef;
}

/** A delivery an erase deleted, with everything the restore needs to put it back. */
export interface ErasedDelivery {
  id: string;
  notificationId: string;
  channel: NotificationChannel;
  status: string;
  attempts: number;
  title: string;
  body: string;
  locale: string;
  nextAttemptAt: string;
  providerId: string | null;
  error: string | null;
}

/** An inbox notification an erase deleted. */
export interface ErasedInboxNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  locale: string;
  readAt: string | null;
  createdAt: string;
}

/** The preferences an erase deleted. */
export interface ErasedPreferences {
  id: string;
  enabled: NotificationPreferenceEntry[];
  quietStart: string;
  quietEnd: string;
  timezone: string;
}

/** Everything an erase deleted for a user, which the restore puts back. */
export interface ErasedNotificationsData {
  deliveries: ErasedDelivery[];
  notifications: ErasedInboxNotification[];
  preferences: ErasedPreferences[];
}

/** Result of deleting a user's notification data, with what the restore needs to undo it. */
export interface EraseNotificationsUserResult {
  userId: string;
  affectedRows: number;
  erased: ErasedNotificationsData;
}

/** Input of the call that puts back what an erase deleted. */
export interface RestoreNotificationsUserInput {
  user: UserRef;
  erased: ErasedNotificationsData;
}

/** Result of putting back a user's notification data. */
export interface RestoreNotificationsUserResult {
  userId: string;
  affectedRows: number;
}
