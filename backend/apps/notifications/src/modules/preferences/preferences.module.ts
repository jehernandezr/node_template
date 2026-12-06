import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { preferencesShardMigrations } from './adapters/migrations/index.js';
import { PreferencesTenantMoveManifest } from './adapters/preferences-tenant-move.manifest.js';
import { ManagePreferencesUseCase } from './application/manage-preferences.use-case.js';
import { PreferencesFacade } from './application/preferences.facade.js';
import { PreferencesRepository } from './ports/preferences.repository.js';
import { NotificationPreferencesEntity } from './adapters/entities/notification-preferences.entity.js';
import { TypeOrmPreferencesRepository } from './adapters/typeorm-preferences.repository.js';
import { PreferencesController } from './handlers/preferences.controller.js';

/** Per-user notification preferences. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [NotificationPreferencesEntity],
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
