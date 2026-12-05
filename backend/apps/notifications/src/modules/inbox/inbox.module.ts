import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { inboxShardMigrations } from './adapters/persistence/migrations/index.js';
import { InboxTenantMoveManifest } from './adapters/persistence/inbox-tenant-move.manifest.js';
import { ShardKey } from '@platform/sharding';
import { InboxFacade } from './application/inbox.facade.js';
import { ManageInboxUseCase } from './application/use-cases/manage-inbox.use-case.js';
import { PurgeReadNotificationsJob } from './handlers/jobs/purge-read-notifications.job.js';
import { PurgeReadNotificationsUseCase } from './application/use-cases/purge-read-notifications.use-case.js';
import { InboxMaintenance } from './domain/ports/inbox-maintenance.js';
import { InboxRepository } from './domain/ports/inbox.repository.js';
import { NotificationEntity } from './adapters/persistence/entities/notification.entity.js';
import { TypeOrmInboxMaintenance } from './adapters/persistence/typeorm-inbox-maintenance.js';
import { TypeOrmInboxRepository } from './adapters/persistence/typeorm-inbox.repository.js';
import { InboxController } from './handlers/http/inbox.controller.js';
import { NotificationsSettings } from '../../notifications.settings.js';
import { NotificationsRealtimeModule } from '../realtime/notifications-realtime.module.js';

/** Per-user notification inbox. */
@Module({
  imports: [
    NotificationsRealtimeModule,
    PersistenceModule.forFeature({
      entities: [NotificationEntity],
      sharding: { key: ShardKey.User },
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
