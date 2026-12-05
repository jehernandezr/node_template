import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { IdentitySagas } from './application/identity-sagas.js';
import { SagaDirectory } from './domain/ports/saga-directory.js';
import { SagaDirectoryEntity } from './adapters/persistence/entities/saga-directory.entity.js';
import { TypeOrmSagaDirectory } from './adapters/persistence/typeorm-saga-directory.js';
import { SagasController } from './handlers/http/sagas.controller.js';
import { sagasCatalogMigrations } from './adapters/persistence/migrations/index.js';

/** Starting and querying identity's sagas. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [SagaDirectoryEntity],
      catalog: true,
    }),
  ],
  controllers: [SagasController],
  providers: [
    { provide: SagaDirectory, useClass: TypeOrmSagaDirectory },
    IdentitySagas,
  ],
  exports: [IdentitySagas],
})
export class SagasModule {
  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = sagasCatalogMigrations;
}
