import { Compensation, defineCall } from '@contracts/platform';
import {
  NotificationsErrorCode,
  NotificationsCall,
} from '../enums/identifiers.enum.ts';
import {
  EraseNotificationsUserInputSchema,
  EraseNotificationsUserResultSchema,
  RestoreNotificationsUserInputSchema,
  RestoreNotificationsUserResultSchema,
  NotifyUserInputSchema,
  NotifyUserResultSchema,
  WithdrawNotificationInputSchema,
  WithdrawNotificationResultSchema,
  SendEmailInputSchema,
  SendEmailResultSchema,
} from '../schemas/notification.schema.ts';

/**
 * Sends a transactional email. The one-time code travels through the internal
 * API and never through the event bus.
 */
export const SendEmailCall = defineCall({
  id: NotificationsCall.SendMessage,
  input: SendEmailInputSchema,
  output: SendEmailResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'An email already sent cannot be withdrawn.',
  errors: [
    NotificationsErrorCode.EmailRecipientSuppressed,
    NotificationsErrorCode.EmailTemplateUnknown,
    NotificationsErrorCode.EmailTemplateParameterMissing,
  ],
  timeoutMs: 6_000,
  description:
    'Sends a transactional email. The one-time code travels through the internal API and never through the bus.',
});

/**
 * Delivers a notification to a user through their channels, retried with the same `notificationId`.
 * `WithdrawNotificationCall` undoes it.
 */
export const NotifyUserCall = defineCall({
  id: NotificationsCall.NotifyUser,
  input: NotifyUserInputSchema,
  output: NotifyUserResultSchema,
  idempotent: true,
  compensatedBy: NotificationsCall.WithdrawNotification,
  errors: [],
  timeoutMs: 6_000,
  description: 'Delivers a notification to a user through their channels.',
});

/**
 * Undoes `NotifyUserCall`: the notification leaves the inbox and its deliveries that have not gone out are withdrawn.
 * An email or push already sent cannot be taken back.
 */
export const WithdrawNotificationCall = defineCall({
  id: NotificationsCall.WithdrawNotification,
  input: WithdrawNotificationInputSchema,
  output: WithdrawNotificationResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the notification: it undoes it and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Withdraws a notification from the inbox and its deliveries that have not gone out.',
});

/**
 * Erases a user in notifications: nothing is sent to it from now on, and the purge job deletes its notifications,
 * preferences and deliveries once the grace period ends. `RestoreNotificationsUserDataCall` undoes it before the purge.
 */
export const EraseNotificationsUserDataCall = defineCall({
  id: NotificationsCall.EraseUserData,
  input: EraseNotificationsUserInputSchema,
  output: EraseNotificationsUserResultSchema,
  idempotent: true,
  compensatedBy: NotificationsCall.RestoreUserData,
  errors: [],
  timeoutMs: 6_000,
  description:
    'Stops sending to the user until the purge deletes its notifications, preferences and deliveries.',
});

/** Undoes `EraseNotificationsUserDataCall` before the purge: the user is notified again. */
export const RestoreNotificationsUserDataCall = defineCall({
  id: NotificationsCall.RestoreUserData,
  input: RestoreNotificationsUserInputSchema,
  output: RestoreNotificationsUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it undoes the erase and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description: 'Undoes the erase of a user before the purge.',
});
