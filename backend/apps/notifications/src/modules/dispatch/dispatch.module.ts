import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { dispatchShardMigrations } from './adapters/migrations/index.js';
import { DispatchTenantMoveManifest } from './adapters/dispatch-tenant-move.manifest.js';
import { ChannelDeliverer } from './application/channel-deliverer.js';
import { DispatchFacade } from './application/dispatch.facade.js';
import { EraseUserDeliveriesUseCase } from './application/erase-user-deliveries.use-case.js';
import { LocalDispatchFacade } from './application/local-dispatch.facade.js';
import { NotifyUserUseCase } from './application/notify-user.use-case.js';
import { RetryDeliveriesJob } from './handlers/retry-deliveries.job.js';
import { RetryDeliveriesUseCase } from './application/retry-deliveries.use-case.js';
import { DeliveryRepository } from './ports/delivery.repository.js';
import { FailedDeliveries } from './ports/failed-deliveries.js';
import { RecipientDirectory } from './ports/recipient-directory.js';
import { IdentityRecipientDirectory } from './adapters/identity-recipient-directory.js';
import { DeliveryEntity } from './adapters/entities/delivery.entity.js';
import { TypeOrmDeliveryRepository } from './adapters/typeorm-delivery.repository.js';
import { TypeOrmFailedDeliveries } from './adapters/typeorm-failed-deliveries.js';
import { DispatchInternalHandler } from './handlers/dispatch.internal.js';
import { EmailModule } from '../email/email.module.js';
import { InboxModule } from '../inbox/inbox.module.js';
import { PreferencesModule } from '../preferences/preferences.module.js';
import { PushModule } from '../push/push.module.js';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.js';

/** Single entry point for notifications: channels, texts, deliveries and their retries. */
@Module({
  imports: [
    EmailModule,
    InboxModule,
    PreferencesModule,
    PushModule,
    NotificationsRealtimeModule,
    PersistenceModule.forFeature({
      entities: [DeliveryEntity],
    }),
  ],
  providers: [
    { provide: RecipientDirectory, useClass: IdentityRecipientDirectory },
    { provide: DeliveryRepository, useClass: TypeOrmDeliveryRepository },
    { provide: FailedDeliveries, useClass: TypeOrmFailedDeliveries },
    ChannelDeliverer,
    NotifyUserUseCase,
    EraseUserDeliveriesUseCase,
    { provide: DispatchFacade, useClass: LocalDispatchFacade },
    RetryDeliveriesUseCase,
    RetryDeliveriesJob,
    DispatchInternalHandler,
  ],
  exports: [DispatchFacade, RecipientDirectory],
})
export class DispatchModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = dispatchShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new DispatchTenantMoveManifest();
}
