import { Compensation, defineCall } from '@contracts/platform';
import {
  NotificationsErrorCode,
  NotificationsCall,
} from '../enums/identifiers.enum.js';
import {
  EraseNotificationsUserInputSchema,
  EraseNotificationsUserResultSchema,
  RestoreNotificationsUserInputSchema,
  RestoreNotificationsUserResultSchema,
  NotifyUserInputSchema,
  NotifyUserResultSchema,
  SendEmailInputSchema,
  SendEmailResultSchema,
} from '../schemas/notification.schema.js';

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
 * Delivers a notification to a user through their channels. Runs after the
 * saga pivot and is retried with the same `notificationId`.
 */
export const NotifyUserCall = defineCall({
  id: NotificationsCall.NotifyUser,
  input: NotifyUserInputSchema,
  output: NotifyUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A delivered notification is not withdrawn; the step runs after the saga pivot and is retried with the same notificationId.',
  errors: [],
  timeoutMs: 6_000,
  description: 'Delivers a notification to a user through their channels.',
});

/**
 * Deletes a user's notifications, preferences and deliveries and answers with the deleted rows, which
 * `RestoreNotificationsUserDataCall` puts back to undo it.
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
    'Deletes the notifications, preferences and deliveries of a user and returns them.',
});

/** Puts back the rows `EraseNotificationsUserDataCall` deleted. */
export const RestoreNotificationsUserDataCall = defineCall({
  id: NotificationsCall.RestoreUserData,
  input: RestoreNotificationsUserInputSchema,
  output: RestoreNotificationsUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it puts the rows back and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Puts back the notifications, preferences and deliveries an erase deleted; a row that already exists is kept.',
});
