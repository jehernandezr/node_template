import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { dispatchShardMigrations } from './adapters/migrations/index.ts';
import { DispatchTenantMoveManifest } from './adapters/dispatch-tenant-move.manifest.ts';
import { ChannelDeliverer } from './application/channel-deliverer.ts';
import { DispatchFacade } from './application/dispatch.facade.ts';
import { EraseUserDeliveriesUseCase } from './application/erase-user-deliveries.use-case.ts';
import { LocalDispatchFacade } from './application/local-dispatch.facade.ts';
import { NotifyUserUseCase } from './application/notify-user.use-case.ts';
import { RecordPushReceiptUseCase } from './application/record-push-receipt.use-case.ts';
import { PushReceiptsController } from './handlers/push-receipts.controller.ts';
import { RetryDeliveriesJob } from './handlers/retry-deliveries.job.ts';
import { RetryDeliveriesUseCase } from './application/retry-deliveries.use-case.ts';
import { WakeDeviceUseCase } from './application/wake-device.use-case.ts';
import { WithdrawNotificationUseCase } from './application/withdraw-notification.use-case.ts';
import { DeliveryRepository } from './ports/delivery.repository.ts';
import { FailedDeliveries } from './ports/failed-deliveries.ts';
import { RecipientDirectory } from './ports/recipient-directory.ts';
import { IdentityRecipientDirectory } from './adapters/identity-recipient-directory.ts';
import { DeliveryEntity } from './adapters/entities/delivery.entity.ts';
import { TypeOrmDeliveryRepository } from './adapters/typeorm-delivery.repository.ts';
import { TypeOrmFailedDeliveries } from './adapters/typeorm-failed-deliveries.ts';
import { DispatchInternalHandler } from './handlers/dispatch.internal.ts';
import { EmailModule } from '../email/email.module.ts';
import { InboxModule } from '../inbox/inbox.module.ts';
import { PreferencesModule } from '../preferences/preferences.module.ts';
import { PushModule } from '../push/push.module.ts';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.ts';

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
  controllers: [PushReceiptsController],
  providers: [
    { provide: RecipientDirectory, useClass: IdentityRecipientDirectory },
    { provide: DeliveryRepository, useClass: TypeOrmDeliveryRepository },
    { provide: FailedDeliveries, useClass: TypeOrmFailedDeliveries },
    ChannelDeliverer,
    NotifyUserUseCase,
    EraseUserDeliveriesUseCase,
    WithdrawNotificationUseCase,
    { provide: DispatchFacade, useClass: LocalDispatchFacade },
    RetryDeliveriesUseCase,
    RetryDeliveriesJob,
    RecordPushReceiptUseCase,
    WakeDeviceUseCase,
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
