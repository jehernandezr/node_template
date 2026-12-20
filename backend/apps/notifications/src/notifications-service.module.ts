import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  notificationsContract,
  NotificationsTenantDirectoryDescribeRpc,
  NotificationsTenantDirectoryRpcs,
  NotificationsTenantMoveRpcs,
} from '@contracts/notifications';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { NOTIFICATIONS_ERROR_CATALOGS } from './shared/constants/notifications-error-catalogs.constants.ts';
import { DispatchModule } from './modules/dispatch/dispatch.module.ts';
import { EmailModule } from './modules/email/email.module.ts';
import { InboxModule } from './modules/inbox/inbox.module.ts';
import { PreferencesModule } from './modules/preferences/preferences.module.ts';
import { PrivacyModule } from './modules/privacy/privacy.module.ts';
import { PushModule } from './modules/push/push.module.ts';
import { SmsModule } from './modules/sms/sms.module.ts';
import { NotificationsRealtimeModule } from './modules/realtime/notifications-realtime.module.ts';
import { TriggersModule } from './modules/triggers/triggers.module.ts';
// generated:modules:imports

/** Root module of notifications: dispatch, email, push, SMS, inbox, preferences, real-time fan-out and the event triggers. */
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
    SmsModule,
    DispatchModule,
    TriggersModule,
    PrivacyModule,
    TenantMoveModule.forFeature({
      rpcs: NotificationsTenantMoveRpcs,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      NotificationsTenantDirectoryDescribeRpc,
    ),
    TenantDirectoryModule.forFeature({
      service: notificationsContract.service,
      manifests: [
        PreferencesModule.tenantMoveManifest,
        InboxModule.tenantMoveManifest,
        DispatchModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      rpcs: NotificationsTenantDirectoryRpcs,
    }),
    // generated:modules
  ],
})
export class NotificationsServiceModule {}
