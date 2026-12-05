import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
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
export class PreferencesModule {}
