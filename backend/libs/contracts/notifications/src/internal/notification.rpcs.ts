import { Compensation, defineRpc } from '@contracts/platform';
import {
  NotificationsErrorCode,
  NotificationsRpc,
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
  SendSmsInputSchema,
  SendSmsResultSchema,
  WakeDeviceInputSchema,
  WakeDeviceResultSchema,
} from '../schemas/notification.schema.ts';

/**
 * Sends a transactional email. The one-time code travels through the internal
 * API and never through the event bus.
 */
export const SendEmailRpc = defineRpc({
  id: NotificationsRpc.SendMessage,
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
 * Sends a text message with a one-time code. It is not idempotent: a retry could send a second message, so the
 * caller does not retry it and the person asks for a new code instead.
 */
export const SendSmsRpc = defineRpc({
  id: NotificationsRpc.SendSms,
  input: SendSmsInputSchema,
  output: SendSmsResultSchema,
  idempotent: false,
  compensatedBy: Compensation.None,
  compensationReason: 'A text message already sent cannot be withdrawn.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Sends a text message with a one-time code. The code travels through the internal API and never through the bus.',
});

/**
 * Sends a push to one device of the user so the person approves, from that device, a new one that is signing in.
 * A retry sends the push again, which only shows the same prompt twice.
 */
export const WakeDeviceRpc = defineRpc({
  id: NotificationsRpc.WakeDevice,
  input: WakeDeviceInputSchema,
  output: WakeDeviceResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'A push already sent cannot be withdrawn.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Sends a push to a device of the user asking to approve a new device.',
});

/**
 * Delivers a notification to a user through their channels, retried with the same `notificationId`.
 * `WithdrawNotificationRpc` undoes it.
 */
export const NotifyUserRpc = defineRpc({
  id: NotificationsRpc.NotifyUser,
  input: NotifyUserInputSchema,
  output: NotifyUserResultSchema,
  idempotent: true,
  compensatedBy: NotificationsRpc.WithdrawNotification,
  errors: [],
  timeoutMs: 6_000,
  description: 'Delivers a notification to a user through their channels.',
});

/**
 * Undoes `NotifyUserRpc`: the notification leaves the inbox and its deliveries that have not gone out are withdrawn.
 * An email or push already sent cannot be taken back.
 */
export const WithdrawNotificationRpc = defineRpc({
  id: NotificationsRpc.WithdrawNotification,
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
 * preferences and deliveries once the grace period ends. `RestoreNotificationsUserDataRpc` undoes it before the purge.
 */
export const EraseNotificationsUserDataRpc = defineRpc({
  id: NotificationsRpc.EraseUserData,
  input: EraseNotificationsUserInputSchema,
  output: EraseNotificationsUserResultSchema,
  idempotent: true,
  compensatedBy: NotificationsRpc.RestoreUserData,
  errors: [],
  timeoutMs: 6_000,
  description:
    'Stops sending to the user until the purge deletes its notifications, preferences and deliveries.',
});

/** Undoes `EraseNotificationsUserDataRpc` before the purge: the user is notified again. */
export const RestoreNotificationsUserDataRpc = defineRpc({
  id: NotificationsRpc.RestoreUserData,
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
