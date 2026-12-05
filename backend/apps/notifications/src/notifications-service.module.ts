import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  notificationsContract,
  NotificationsTenantDirectoryOperations,
  NotificationsTenantMoveOperations,
} from '@contracts/notifications';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { NOTIFICATIONS_ERROR_CATALOGS } from './shared/constants/notifications-error-catalogs.constants.js';
import { DispatchModule } from './modules/dispatch/dispatch.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { InboxModule } from './modules/inbox/inbox.module.js';
import { PreferencesModule } from './modules/preferences/preferences.module.js';
import { PrivacyModule } from './modules/privacy/privacy.module.js';
import { PushModule } from './modules/push/push.module.js';
import { NotificationsRealtimeModule } from './modules/realtime/notifications-realtime.module.js';
import { TriggersModule } from './modules/triggers/triggers.module.js';
// generated:modules:imports

/** Root module of notifications: dispatch, email, push, inbox, preferences, real-time fan-out and the event triggers. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: notificationsContract,
      catalogs: NOTIFICATIONS_ERROR_CATALOGS,
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: notificationsContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    NotificationsRealtimeModule,
    PreferencesModule,
    InboxModule,
    EmailModule,
    PushModule,
    DispatchModule,
    TriggersModule,
    PrivacyModule,
    TenantMoveModule.forFeature({
      operations: NotificationsTenantMoveOperations,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryModule.forFeature({
      service: notificationsContract.service,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      operations: NotificationsTenantDirectoryOperations,
    }),
    // generated:modules
  ],
})
export class NotificationsServiceModule {}
