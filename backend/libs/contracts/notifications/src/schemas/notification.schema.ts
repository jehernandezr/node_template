import { z } from 'zod';
import { PushTargetSchema } from '@contracts/identity';
import {
  IdSchema,
  pageOf,
  PhoneNumberSchema,
  TimestampSchema,
  UserRefSchema,
} from '@contracts/platform';
import { NotificationsLimits } from '../constants/notifications.constants.ts';
import {
  EmailTemplate,
  PushEvent,
  SmsTemplate,
  TemplateParameter,
} from '../enums/notifications.enum.ts';
import type {
  SendSmsInput,
  SendSmsResult,
  AppNotification,
  EraseNotificationsUserInput,
  EraseNotificationsUserResult,
  RestoreNotificationsUserInput,
  RestoreNotificationsUserResult,
  MarkNotificationReadRequest,
  NotificationPage,
  NotificationPreferenceEntry,
  NotificationPreferences,
  NotifyUserInput,
  NotifyUserResult,
  WithdrawNotificationInput,
  WithdrawNotificationResult,
  SendEmailInput,
  SendEmailResult,
  TemplateParameterValue,
  UnreadCount,
  PushReceiptRequest,
  WakeDeviceInput,
  WakeDeviceResult,
  WebPushKey,
} from '../types/notification.type.ts';
import {
  NotificationChannelSchema,
  NotificationTypeSchema,
} from './event.schema.ts';

const TitleSchema = z.string().min(1).max(NotificationsLimits.titleMaxLength);

const BodySchema = z.string().min(1).max(NotificationsLimits.bodyMaxLength);

const QuietTimeSchema = z
  .string()
  .min(5)
  .max(5)
  .regex(new RegExp(NotificationsLimits.quietTimePattern));

const TimezoneSchema = z
  .string()
  .min(1)
  .max(NotificationsLimits.timezoneMaxLength);

const ParameterValueSchema = z
  .string()
  .min(1)
  .max(NotificationsLimits.parameterValueMaxLength);

export const EmailTemplateSchema = z
  .enum(EmailTemplate)
  .describe('Transactional email template.') satisfies z.ZodType<EmailTemplate>;

export const TemplateParameterSchema = z
  .enum(TemplateParameter)
  .describe(
    'Name of a value that fills a template.',
  ) satisfies z.ZodType<TemplateParameter>;

export const AppNotificationSchema = z
  .object({
    id: IdSchema,
    type: NotificationTypeSchema,
    title: TitleSchema,
    body: BodySchema,
    createdAt: TimestampSchema,
    read: z.boolean(),
  })
  .describe(
    'Notification in the user inbox.',
  ) satisfies z.ZodType<AppNotification>;

export const NotificationPageSchema = pageOf(
  AppNotificationSchema,
  'Page of the inbox, newest to oldest.',
) satisfies z.ZodType<NotificationPage>;

export const UnreadCountSchema = z
  .object({ count: z.int().min(0) })
  .describe(
    'Unread notifications in the inbox.',
  ) satisfies z.ZodType<UnreadCount>;

export const MarkNotificationReadRequestSchema = z
  .strictObject({ notificationId: IdSchema })
  .describe(
    'Notification to mark as read.',
  ) satisfies z.ZodType<MarkNotificationReadRequest>;

export const NotificationPreferenceEntrySchema = z
  .object({
    type: NotificationTypeSchema,
    channels: z
      .array(NotificationChannelSchema)
      .max(NotificationsLimits.maxChannels),
  })
  .describe(
    'Channels through which the user receives a notification type.',
  ) satisfies z.ZodType<NotificationPreferenceEntry>;

export const NotificationPreferencesSchema = z
  .strictObject({
    enabled: z
      .array(NotificationPreferenceEntrySchema)
      .max(NotificationsLimits.maxTypes),
    quietStart: QuietTimeSchema,
    quietEnd: QuietTimeSchema,
    timezone: TimezoneSchema,
  })
  .describe(
    'Notification preferences of the user.',
  ) satisfies z.ZodType<NotificationPreferences>;

export const TemplateParameterValueSchema = z
  .strictObject({
    name: TemplateParameterSchema,
    value: ParameterValueSchema,
  })
  .describe(
    'Value of a template field.',
  ) satisfies z.ZodType<TemplateParameterValue>;

export const SendEmailInputSchema = z
  .strictObject({
    messageId: IdSchema,
    template: EmailTemplateSchema,
    to: z.email().max(NotificationsLimits.recipientMaxLength),
    locale: z
      .string()
      .min(2)
      .max(NotificationsLimits.localeMaxLength)
      .optional(),
    parameters: z
      .array(TemplateParameterValueSchema)
      .max(NotificationsLimits.maxParameters),
  })
  .describe(
    'Transactional email to send, with its template values.',
  ) satisfies z.ZodType<SendEmailInput>;

export const SendEmailResultSchema = z
  .object({ messageId: IdSchema })
  .describe(
    'Transactional email accepted for sending.',
  ) satisfies z.ZodType<SendEmailResult>;

export const SmsTemplateSchema = z
  .enum(SmsTemplate)
  .describe(
    'Text message template, each with a one-time code.',
  ) satisfies z.ZodType<SmsTemplate>;

export const SendSmsInputSchema = z
  .strictObject({
    template: SmsTemplateSchema,
    to: PhoneNumberSchema,
    locale: z
      .string()
      .min(2)
      .max(NotificationsLimits.localeMaxLength)
      .optional(),
    code: z.string().regex(/^\d{4,10}$/),
  })
  .describe(
    'Text message with a one-time code to send to a phone number.',
  ) satisfies z.ZodType<SendSmsInput>;

export const SendSmsResultSchema = z
  .strictObject({})
  .describe(
    'Text message handed to the provider.',
  ) satisfies z.ZodType<SendSmsResult>;

export const NotifyUserInputSchema = z
  .strictObject({
    notificationId: IdSchema,
    user: UserRefSchema,
    tenantId: IdSchema,
    type: NotificationTypeSchema,
    parameters: z
      .array(TemplateParameterValueSchema)
      .max(NotificationsLimits.maxParameters),
  })
  .describe(
    'Notification to deliver to a user through their channels.',
  ) satisfies z.ZodType<NotifyUserInput>;

export const NotifyUserResultSchema = z
  .object({
    notificationId: IdSchema,
    channels: z
      .array(NotificationChannelSchema)
      .max(NotificationsLimits.maxChannels),
  })
  .describe(
    'Channels through which a notification was sent.',
  ) satisfies z.ZodType<NotifyUserResult>;

export const WithdrawNotificationInputSchema = z
  .strictObject({
    notificationId: IdSchema,
    user: UserRefSchema,
  })
  .describe(
    "Notification to withdraw from a user's inbox.",
  ) satisfies z.ZodType<WithdrawNotificationInput>;

export const WithdrawNotificationResultSchema = z
  .object({
    notificationId: IdSchema,
    withdrawn: z.boolean(),
  })
  .describe(
    'Whether the notification was still in the inbox.',
  ) satisfies z.ZodType<WithdrawNotificationResult>;

export const EraseNotificationsUserInputSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'User whose notification data is deleted.',
  ) satisfies z.ZodType<EraseNotificationsUserInput>;

export const EraseNotificationsUserResultSchema = z
  .object({ userId: IdSchema, erasedAt: TimestampSchema })
  .describe(
    'Since when nothing is sent to the user, until the purge deletes its notification data.',
  ) satisfies z.ZodType<EraseNotificationsUserResult>;

export const RestoreNotificationsUserInputSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'Erased user whose erase is undone before the purge.',
  ) satisfies z.ZodType<RestoreNotificationsUserInput>;

export const RestoreNotificationsUserResultSchema = z
  .object({ userId: IdSchema, restored: z.boolean() })
  .describe(
    'Whether the user was still erased in notifications.',
  ) satisfies z.ZodType<RestoreNotificationsUserResult>;

export const PushEventSchema = z
  .enum(PushEvent)
  .describe('What a device reports about a push.');

export const PushReceiptRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    userId: IdSchema,
    deliveryId: IdSchema,
    event: PushEventSchema,
  })
  .describe(
    'A device reports that a push arrived or that the person opened it.',
  ) satisfies z.ZodType<PushReceiptRequest>;

export const WebPushKeySchema = z
  .object({
    publicKey: z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .max(NotificationsLimits.webPushKeyMaxLength)
      .nullable(),
  })
  .describe(
    'The VAPID public key browsers subscribe with, or null when push does not reach browsers.',
  ) satisfies z.ZodType<WebPushKey>;

export const WakeDeviceInputSchema = z
  .strictObject({ user: UserRefSchema, target: PushTargetSchema })
  .describe(
    'Device of the user that is asked to approve a new device.',
  ) satisfies z.ZodType<WakeDeviceInput>;

export const WakeDeviceResultSchema = z
  .object({ sent: z.boolean() })
  .describe(
    'Whether the push provider accepted the wake push.',
  ) satisfies z.ZodType<WakeDeviceResult>;
