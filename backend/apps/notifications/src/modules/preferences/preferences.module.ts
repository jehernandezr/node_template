import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { preferencesShardMigrations } from './adapters/persistence/migrations/index.js';
import { PreferencesTenantMoveManifest } from './adapters/persistence/preferences-tenant-move.manifest.js';
import { ShardKey } from '@platform/sharding';
import { ManagePreferencesUseCase } from './application/use-cases/manage-preferences.use-case.js';
import { PreferencesFacade } from './application/preferences.facade.js';
import { PreferencesRepository } from './domain/ports/preferences.repository.js';
import { NotificationPreferencesEntity } from './adapters/persistence/entities/notification-preferences.entity.js';
import { TypeOrmPreferencesRepository } from './adapters/persistence/typeorm-preferences.repository.js';
import { PreferencesController } from './handlers/http/preferences.controller.js';

/** Per-user notification preferences. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [NotificationPreferencesEntity],
      sharding: { key: ShardKey.User },
    }),
  ],
  controllers: [PreferencesController],
  providers: [
    { provide: PreferencesRepository, useClass: TypeOrmPreferencesRepository },
    ManagePreferencesUseCase,
    { provide: PreferencesFacade, useExisting: ManagePreferencesUseCase },
  ],
  exports: [PreferencesFacade],
})
export class PreferencesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = preferencesShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new PreferencesTenantMoveManifest();
}
