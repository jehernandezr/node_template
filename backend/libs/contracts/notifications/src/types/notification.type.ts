import type { PushTarget } from '@contracts/identity';
import type { Page, UserRef } from '@contracts/platform';
import type {
  EmailTemplate,
  NotificationChannel,
  NotificationType,
  PushEvent,
  SmsTemplate,
  TemplateParameter,
} from '../enums/notifications.enum.ts';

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

/** Input of the RPC that sends a transactional email. */
export interface SendEmailInput {
  messageId: string;
  template: EmailTemplate;
  to: string;
  locale?: string;
  parameters: TemplateParameterValue[];
}

/** Text message with a one-time code to send to a phone number. */
export interface SendSmsInput {
  template: SmsTemplate;
  /** Number in E.164. */
  to: string;
  locale?: string;
  code: string;
}

/** Result of sending a text message: the message was handed to the provider. */
export type SendSmsResult = Record<string, never>;

/** Result of sending a transactional email. */
export interface SendEmailResult {
  messageId: string;
}

/** Input of the RPC that notifies a user through their channels. */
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

/** Input of the RPC that withdraws a notification from a user's inbox. */
export interface WithdrawNotificationInput {
  notificationId: string;
  user: UserRef;
}

/** Result of withdrawing a notification. */
export interface WithdrawNotificationResult {
  notificationId: string;
  /** Whether the inbox still held it; `false` when it was withdrawn before or never stored. */
  withdrawn: boolean;
}

/** Input of the RPC that deletes a user's notification data. */
export interface EraseNotificationsUserInput {
  user: UserRef;
}

/** Result of erasing a user in notifications: since when nothing is sent to it, until the purge deletes its data. */
export interface EraseNotificationsUserResult {
  userId: string;
  erasedAt: string;
}

/** Input of the RPC that undoes an erase before the purge. */
export interface RestoreNotificationsUserInput {
  user: UserRef;
}

/** Result of undoing an erase: whether the user was still erased. */
export interface RestoreNotificationsUserResult {
  userId: string;
  restored: boolean;
}

/** What a device reports about a push: the tenant, the user and the delivery come from the push data. */
export interface PushReceiptRequest {
  tenantId: string;
  userId: string;
  deliveryId: string;
  event: PushEvent;
}

/** The VAPID public key browsers subscribe with, or null when push does not reach browsers. */
export interface WebPushKey {
  publicKey: string | null;
}

/** Input of the RPC that wakes a device so the person approves a new one from it. */
export interface WakeDeviceInput {
  user: UserRef;
  target: PushTarget;
}

/** Whether the push provider accepted the wake push. */
export interface WakeDeviceResult {
  sent: boolean;
}
