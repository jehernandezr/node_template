import { Module } from '@nestjs/common';
import { SagasController } from './handlers/sagas.controller.ts';
import { sagasCatalogMigrations } from './adapters/migrations/index.ts';

/** The status route of the sagas a user requested; starting and tracking them is `TrackedSagas` of `@platform/saga`. */
@Module({
  controllers: [SagasController],
})
export class SagasModule {
  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = sagasCatalogMigrations;
}
