import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantMoveCalls,
} from '@contracts/platform';
import {
  NotificationPolicy,
  NotificationsLimits,
} from './constants/notifications.constants.js';
import {
  NotificationsErrorCode,
  NotificationsEvent,
  NotificationsCall,
  NotificationsQueue,
  NotificationsRoute,
  NotificationsTopic,
} from './enums/identifiers.enum.js';
import {
  EmailTemplate,
  NotificationChannel,
  NotificationFrameType,
  NotificationType,
  TemplateParameter,
} from './enums/notifications.enum.js';
import { notificationsErrorCatalog } from './errors/notifications-error-catalog.js';
import {
  NotificationCreatedEvent,
  NotificationsEventsTopic,
  RealtimeControlQueue,
  TriggersQueue,
} from './events/index.js';
import * as http from './http/index.js';
import * as internal from './internal/index.js';
import * as schemas from './schemas/index.js';

/** The tenant move calls of notifications, with their exact type to register and call them. */
export const NotificationsTenantMoveCalls =
  defineTenantMoveCalls('notifications');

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
    EraseNotificationsUserInput: schemas.EraseNotificationsUserInputSchema,
    EraseNotificationsUserResult: schemas.EraseNotificationsUserResultSchema,
    ErasedDelivery: schemas.ErasedDeliverySchema,
    ErasedInboxNotification: schemas.ErasedInboxNotificationSchema,
    ErasedPreferences: schemas.ErasedPreferencesSchema,
    ErasedNotificationsData: schemas.ErasedNotificationsDataSchema,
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
    eraseUserData: internal.EraseNotificationsUserDataCall,
    restoreUserData: internal.RestoreNotificationsUserDataCall,
    tenantMoveSync: NotificationsTenantMoveCalls.tenantMoveSync,
    tenantMoveFinalize: NotificationsTenantMoveCalls.tenantMoveFinalize,
    tenantMoveAbort: NotificationsTenantMoveCalls.tenantMoveAbort,
    tenantMoveSwitch: NotificationsTenantMoveCalls.tenantMoveSwitch,
    tenantMoveCleanup: NotificationsTenantMoveCalls.tenantMoveCleanup,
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
