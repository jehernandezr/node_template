import { Module } from '@nestjs/common';
import { TenantMembers } from './ports/tenant-members.ts';
import { TriggerNotificationsUseCase } from './application/trigger-notifications.use-case.ts';
import { IdentityTenantMembers } from './adapters/identity-tenant-members.ts';
import { RealtimeControlConsumer } from './handlers/realtime-control.consumer.ts';
import { TriggersConsumer } from './handlers/triggers.consumer.ts';
import { DispatchModule } from '../dispatch/dispatch.module.ts';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.ts';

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
