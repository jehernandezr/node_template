import { Module } from '@nestjs/common';
import { TenantMembers } from './ports/tenant-members.js';
import { TriggerNotificationsUseCase } from './application/trigger-notifications.use-case.js';
import { IdentityTenantMembers } from './adapters/identity-tenant-members.js';
import { RealtimeControlConsumer } from './handlers/realtime-control.consumer.js';
import { TriggersConsumer } from './handlers/triggers.consumer.js';
import { DispatchModule } from '../dispatch/dispatch.module.js';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.js';

/** Consumers that turn events from other services into notices and close revoked connections. */
@Module({
  imports: [DispatchModule, NotificationsRealtimeModule],
  providers: [
    { provide: TenantMembers, useClass: IdentityTenantMembers },
    TriggerNotificationsUseCase,
    TriggersConsumer,
    RealtimeControlConsumer,
  ],
})
export class TriggersModule {}
