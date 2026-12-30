import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import {
  NotificationPolicy,
  NotificationsLimits,
} from './constants/notifications.constants.ts';
import {
  NotificationsErrorCode,
  NotificationsEvent,
  NotificationsRpc,
  NotificationsQueue,
  NotificationsRoute,
  NotificationsTopic,
} from './enums/identifiers.enum.ts';
import {
  EmailTemplate,
  NotificationChannel,
  NotificationFrameType,
  NotificationType,
  PushEvent,
  PushKind,
  TemplateParameter,
} from './enums/notifications.enum.ts';
import { notificationsErrorCatalog } from './errors/notifications-error-catalog.ts';
import {
  NotificationCreatedEvent,
  NotificationsEventsTopic,
  RealtimeControlQueue,
  TriggersQueue,
} from './events/index.ts';
import * as http from './http/index.ts';
import * as internal from './internal/index.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of notifications, with their exact type to register and call them. */
export const NotificationsTenantMoveRpcs =
  defineTenantMoveRpcs('notifications');

/** The scheduled job RPCs of notifications, with their exact type to register and call them. */
export const NotificationsScheduledJobRpcs =
  defineScheduledJobRpcs('notifications');

/** The feature flag RPCs of notifications, with their exact type to register and call them. */
export const NotificationsFeatureFlagRpcs =
  defineFeatureFlagRpcs('notifications');

/** The notifications tenant directory describe RPC, with its exact type to register and call it. */
export const NotificationsTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('notifications');

/** The tenant directory RPCs of notifications, with their exact type to register and call them. */
export const NotificationsTenantDirectoryRpcs =
  defineTenantDirectoryRpcs('notifications');

/** Contract of the notifications service: inbox, preferences, per-channel dispatch, transactional email and real time. */
export const notificationsContract = defineServiceContract({
  service: 'notifications',
  description:
    'Notifications: user inbox, preferences, per-channel dispatch, transactional email and realtime.',
  enums: {
    NotificationType,
    NotificationChannel,
    NotificationFrameType,
    PushEvent,
    PushKind,
    EmailTemplate,
    TemplateParameter,
    NotificationsErrorCode,
    NotificationsRoute,
    NotificationsRpc,
    NotificationsEvent,
    NotificationsTopic,
    NotificationsQueue,
  },
  constants: { NotificationsLimits, NotificationPolicy },
  schemas: {
    NotificationType: schemas.NotificationTypeSchema,
    NotificationChannel: schemas.NotificationChannelSchema,
    NotificationCreatedPayload: schemas.NotificationCreatedPayloadSchema,
    AppNotification: schemas.AppNotificationSchema,
    NotificationPage: schemas.NotificationPageSchema,
    UnreadCount: schemas.UnreadCountSchema,
    MarkNotificationReadRequest: schemas.MarkNotificationReadRequestSchema,
    NotificationPreferenceEntry: schemas.NotificationPreferenceEntrySchema,
    NotificationPreferences: schemas.NotificationPreferencesSchema,
    EmailTemplate: schemas.EmailTemplateSchema,
    SmsTemplate: schemas.SmsTemplateSchema,
    TemplateParameter: schemas.TemplateParameterSchema,
    TemplateParameterValue: schemas.TemplateParameterValueSchema,
    SendEmailInput: schemas.SendEmailInputSchema,
    SendEmailResult: schemas.SendEmailResultSchema,
    SendSmsInput: schemas.SendSmsInputSchema,
    SendSmsResult: schemas.SendSmsResultSchema,
    NotifyUserInput: schemas.NotifyUserInputSchema,
    NotifyUserResult: schemas.NotifyUserResultSchema,
    WithdrawNotificationInput: schemas.WithdrawNotificationInputSchema,
    WithdrawNotificationResult: schemas.WithdrawNotificationResultSchema,
    EraseNotificationsUserInput: schemas.EraseNotificationsUserInputSchema,
    EraseNotificationsUserResult: schemas.EraseNotificationsUserResultSchema,
    RestoreNotificationsUserInput: schemas.RestoreNotificationsUserInputSchema,
    RestoreNotificationsUserResult:
      schemas.RestoreNotificationsUserResultSchema,
    PushEvent: schemas.PushEventSchema,
    PushReceiptRequest: schemas.PushReceiptRequestSchema,
    WakeDeviceInput: schemas.WakeDeviceInputSchema,
    WakeDeviceResult: schemas.WakeDeviceResultSchema,
    WebPushKey: schemas.WebPushKeySchema,
  },
  routes: {
    listInbox: http.ListInboxRoute,
    getUnreadCount: http.GetUnreadCountRoute,
    markRead: http.MarkReadRoute,
    markAllRead: http.MarkAllReadRoute,
    getPreferences: http.GetPreferencesRoute,
    savePreferences: http.SavePreferencesRoute,
    recordPushReceipt: http.RecordPushReceiptRoute,
    getWebPushKey: http.GetWebPushKeyRoute,
  },
  rpcs: {
    sendEmail: internal.SendEmailRpc,
    sendSms: internal.SendSmsRpc,
    notifyUser: internal.NotifyUserRpc,
    wakeDevice: internal.WakeDeviceRpc,
    withdrawNotification: internal.WithdrawNotificationRpc,
    eraseUserData: internal.EraseNotificationsUserDataRpc,
    restoreUserData: internal.RestoreNotificationsUserDataRpc,
    tenantMoveSync: NotificationsTenantMoveRpcs.tenantMoveSync,
    tenantMoveFinalize: NotificationsTenantMoveRpcs.tenantMoveFinalize,
    tenantMoveAbort: NotificationsTenantMoveRpcs.tenantMoveAbort,
    tenantMovePoint: NotificationsTenantMoveRpcs.tenantMovePoint,
    tenantMoveUnpoint: NotificationsTenantMoveRpcs.tenantMoveUnpoint,
    tenantMoveReopen: NotificationsTenantMoveRpcs.tenantMoveReopen,
    tenantMoveCleanup: NotificationsTenantMoveRpcs.tenantMoveCleanup,
    tenantMoveErase: NotificationsTenantMoveRpcs.tenantMoveErase,
    ...NotificationsScheduledJobRpcs,
    ...NotificationsFeatureFlagRpcs,
    tenantDirectoryDescribe: NotificationsTenantDirectoryDescribeRpc,
    tenantDirectoryPlace: NotificationsTenantDirectoryRpcs.tenantDirectoryPlace,
    tenantDirectoryRemove:
      NotificationsTenantDirectoryRpcs.tenantDirectoryRemove,
  },
  events: { notificationCreated: NotificationCreatedEvent },
  topics: { events: NotificationsEventsTopic },
  queues: {
    triggers: TriggersQueue,
    realtimeControl: RealtimeControlQueue,
  },
  sends: [RecordUsageCommand],
  errors: { NotificationsErrorCode: notificationsErrorCatalog },
});
