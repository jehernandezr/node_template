import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  notificationsContract,
  NotificationsTenantDirectoryDescribeCall,
  NotificationsTenantSagasCall,
  NotificationsTenantDirectoryCalls,
  NotificationsTenantMoveCalls,
} from '@contracts/notifications';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
import { NOTIFICATIONS_ERROR_CATALOGS } from './shared/constants/notifications-error-catalogs.constants.ts';
import { DispatchModule } from './modules/dispatch/dispatch.module.ts';
import { EmailModule } from './modules/email/email.module.ts';
import { InboxModule } from './modules/inbox/inbox.module.ts';
import { PreferencesModule } from './modules/preferences/preferences.module.ts';
import { PrivacyModule } from './modules/privacy/privacy.module.ts';
import { PushModule } from './modules/push/push.module.ts';
import { NotificationsRealtimeModule } from './modules/realtime/notifications-realtime.module.ts';
import { TriggersModule } from './modules/triggers/triggers.module.ts';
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
      calls: NotificationsTenantMoveCalls,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      NotificationsTenantDirectoryDescribeCall,
    ),
    TenantSagasModule.forFeature(NotificationsTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: notificationsContract.service,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      calls: NotificationsTenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class NotificationsServiceModule {}
