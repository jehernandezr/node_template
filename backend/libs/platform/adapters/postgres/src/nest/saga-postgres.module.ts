import { Global, Module } from '@nestjs/common';
import {
  LoggerPort,
  RequestContextStore,
  TenantContext,
} from '@platform/observability';
import {
  AcrossShards,
  CatalogDataSource,
  EntityManagerProvider,
  PersistenceContextProvider,
  TenantMaintenanceSession,
} from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardedSagaScopes } from '../saga/sharded-saga-scopes.ts';
import { platformSagaShardEntities } from '../saga/platform-saga-shard-entities.ts';
import { SagaInstanceMapper } from '../saga/saga-instance.mapper.ts';
import { SagaStepLogMapper } from '../saga/saga-step-log.mapper.ts';
import { TypeOrmSagaStore } from '../saga/typeorm-saga-store.ts';
import { TypeOrmSagaDirectory } from '../saga/typeorm-saga-directory.ts';

/**
 * Postgres saga store for `SagaModule`: declares the log tables
 * in the tenant shard and provides `TypeOrmSagaStore`, `ShardedSagaScopes` and `TypeOrmSagaDirectory`, whose table
 * lives in the catalog. It is global, like `SagaModule`. It goes before `SagaModule`:
 *
 * ```ts
 * imports: [
 *   SagaPostgresModule,
 *   SagaModule.forRoot({
 *     store: TypeOrmSagaStore,
 *     scopes: ShardedSagaScopes,
 *     directory: TypeOrmSagaDirectory,
 *   }),
 * ]
 * ```
 */
@Global()
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [...platformSagaShardEntities],
    }),
  ],
  providers: [
    SagaInstanceMapper,
    SagaStepLogMapper,
    {
      provide: TypeOrmSagaStore,
      useFactory: (
        provider: EntityManagerProvider,
        context: PersistenceContextProvider,
        acrossShards: AcrossShards,
        maintenance: TenantMaintenanceSession,
        instances: SagaInstanceMapper,
        steps: SagaStepLogMapper,
        logger?: LoggerPort,
      ) =>
        new TypeOrmSagaStore({
          provider,
          context,
          acrossShards,
          maintenance,
          instances,
          steps,
          ...(logger === undefined ? {} : { logger }),
        }),
      inject: [
        EntityManagerProvider,
        PersistenceContextProvider,
        AcrossShards,
        TenantMaintenanceSession,
        SagaInstanceMapper,
        SagaStepLogMapper,
        { token: LoggerPort, optional: true },
      ],
    },
    {
      provide: TypeOrmSagaDirectory,
      useFactory: (catalog: CatalogDataSource) =>
        new TypeOrmSagaDirectory(catalog),
      inject: [CatalogDataSource],
    },
    {
      provide: ShardedSagaScopes,
      useFactory: (store: RequestContextStore) =>
        new ShardedSagaScopes(new TenantContext(store)),
      inject: [RequestContextStore],
    },
  ],
  exports: [TypeOrmSagaStore, ShardedSagaScopes, TypeOrmSagaDirectory],
})
export class SagaPostgresModule {}
