import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { inboxShardMigrations } from './adapters/migrations/index.ts';
import { InboxTenantMoveManifest } from './adapters/inbox-tenant-move.manifest.ts';
import { InboxFacade } from './application/inbox.facade.ts';
import { ManageInboxUseCase } from './application/manage-inbox.use-case.ts';
import { PurgeReadNotificationsJob } from './handlers/purge-read-notifications.job.ts';
import { PurgeReadNotificationsUseCase } from './application/purge-read-notifications.use-case.ts';
import { InboxMaintenance } from './ports/inbox-maintenance.ts';
import { InboxRepository } from './ports/inbox.repository.ts';
import { NotificationEntity } from './adapters/entities/notification.entity.ts';
import { TypeOrmInboxMaintenance } from './adapters/typeorm-inbox-maintenance.ts';
import { TypeOrmInboxRepository } from './adapters/typeorm-inbox.repository.ts';
import { InboxController } from './handlers/inbox.controller.ts';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.ts';

/** Per-user notification inbox. */
@Module({
  imports: [
    NotificationsRealtimeModule,
    PersistenceModule.forFeature({
      entities: [NotificationEntity],
    }),
  ],
  controllers: [InboxController],
  providers: [
    NotificationsSettings,
    { provide: InboxRepository, useClass: TypeOrmInboxRepository },
    { provide: InboxMaintenance, useClass: TypeOrmInboxMaintenance },
    ManageInboxUseCase,
    { provide: InboxFacade, useExisting: ManageInboxUseCase },
    PurgeReadNotificationsUseCase,
    PurgeReadNotificationsJob,
  ],
  exports: [InboxFacade],
})
export class InboxModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = inboxShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new InboxTenantMoveManifest();
}
