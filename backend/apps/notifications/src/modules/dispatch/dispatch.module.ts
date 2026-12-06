import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { dispatchShardMigrations } from './adapters/persistence/migrations/index.js';
import { DispatchTenantMoveManifest } from './adapters/persistence/dispatch-tenant-move.manifest.js';
import { ChannelDeliverer } from './application/channel-deliverer.js';
import { DispatchFacade } from './application/dispatch.facade.js';
import { RestoreUserDeliveriesUseCase } from './application/use-cases/restore-user-deliveries.use-case.js';
import { EraseUserDeliveriesUseCase } from './application/use-cases/erase-user-deliveries.use-case.js';
import { LocalDispatchFacade } from './application/local-dispatch.facade.js';
import { NotifyUserUseCase } from './application/use-cases/notify-user.use-case.js';
import { RetryDeliveriesJob } from './handlers/retry-deliveries.job.js';
import { RetryDeliveriesUseCase } from './application/use-cases/retry-deliveries.use-case.js';
import { DeliveryRepository } from './domain/ports/delivery.repository.js';
import { FailedDeliveries } from './domain/ports/failed-deliveries.js';
import { RecipientDirectory } from './domain/ports/recipient-directory.js';
import { IdentityRecipientDirectory } from './adapters/identity/identity-recipient-directory.js';
import { DeliveryEntity } from './adapters/persistence/entities/delivery.entity.js';
import { TypeOrmDeliveryRepository } from './adapters/persistence/typeorm-delivery.repository.js';
import { TypeOrmFailedDeliveries } from './adapters/persistence/typeorm-failed-deliveries.js';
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
    RestoreUserDeliveriesUseCase,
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
