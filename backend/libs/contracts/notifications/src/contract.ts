import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
} from '@contracts/platform';
import {
  NotificationPolicy,
  NotificationsLimits,
} from './constants/notifications.constants.ts';
import {
  NotificationsErrorCode,
  NotificationsEvent,
  NotificationsCall,
  NotificationsQueue,
  NotificationsRoute,
  NotificationsTopic,
} from './enums/identifiers.enum.ts';
import {
  EmailTemplate,
  NotificationChannel,
  NotificationFrameType,
  NotificationType,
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

/** The tenant move calls of notifications, with their exact type to register and call them. */
export const NotificationsTenantMoveCalls =
  defineTenantMoveCalls('notifications');

/** The notifications tenant directory describe call, with its exact type to register and call it. */
export const NotificationsTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('notifications');

/** The notifications call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const NotificationsTenantSagasCall =
  defineTenantSagasCall('notifications');

/** The tenant directory calls of notifications, with their exact type to register and call them. */
export const NotificationsTenantDirectoryCalls =
  defineTenantDirectoryCalls('notifications');

/** Contract of the notifications service: inbox, preferences, per-channel dispatch, transactional email and real time. */
export const notificationsContract = defineServiceContract({
  service: 'notifications',
  description:
    'Notifications: user inbox, preferences, per-channel dispatch, transactional email and realtime.',
  enums: {
    NotificationType,
    NotificationChannel,
    NotificationFrameType,
    EmailTemplate,
    TemplateParameter,
    NotificationsErrorCode,
    NotificationsRoute,
    NotificationsCall,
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
    TemplateParameter: schemas.TemplateParameterSchema,
    TemplateParameterValue: schemas.TemplateParameterValueSchema,
    SendEmailInput: schemas.SendEmailInputSchema,
    SendEmailResult: schemas.SendEmailResultSchema,
    NotifyUserInput: schemas.NotifyUserInputSchema,
    NotifyUserResult: schemas.NotifyUserResultSchema,
    WithdrawNotificationInput: schemas.WithdrawNotificationInputSchema,
    WithdrawNotificationResult: schemas.WithdrawNotificationResultSchema,
    EraseNotificationsUserInput: schemas.EraseNotificationsUserInputSchema,
    EraseNotificationsUserResult: schemas.EraseNotificationsUserResultSchema,
    RestoreNotificationsUserInput: schemas.RestoreNotificationsUserInputSchema,
    RestoreNotificationsUserResult:
      schemas.RestoreNotificationsUserResultSchema,
  },
  routes: {
    listInbox: http.ListInboxRoute,
    getUnreadCount: http.GetUnreadCountRoute,
    markRead: http.MarkReadRoute,
    markAllRead: http.MarkAllReadRoute,
    getPreferences: http.GetPreferencesRoute,
    savePreferences: http.SavePreferencesRoute,
  },
  calls: {
    sendEmail: internal.SendEmailCall,
    notifyUser: internal.NotifyUserCall,
    withdrawNotification: internal.WithdrawNotificationCall,
    eraseUserData: internal.EraseNotificationsUserDataCall,
    restoreUserData: internal.RestoreNotificationsUserDataCall,
    tenantMoveSync: NotificationsTenantMoveCalls.tenantMoveSync,
    tenantMoveFinalize: NotificationsTenantMoveCalls.tenantMoveFinalize,
    tenantMoveAbort: NotificationsTenantMoveCalls.tenantMoveAbort,
    tenantMovePoint: NotificationsTenantMoveCalls.tenantMovePoint,
    tenantMoveUnpoint: NotificationsTenantMoveCalls.tenantMoveUnpoint,
    tenantMoveReopen: NotificationsTenantMoveCalls.tenantMoveReopen,
    tenantMoveCleanup: NotificationsTenantMoveCalls.tenantMoveCleanup,
    tenantDirectoryDescribe: NotificationsTenantDirectoryDescribeCall,
    tenantSagas: NotificationsTenantSagasCall,
    tenantDirectoryPlace:
      NotificationsTenantDirectoryCalls.tenantDirectoryPlace,
    tenantDirectoryRemove:
      NotificationsTenantDirectoryCalls.tenantDirectoryRemove,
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
