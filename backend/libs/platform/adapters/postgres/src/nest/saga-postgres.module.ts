import { Global, Module } from '@nestjs/common';
import {
  LoggerPort,
  RequestContextStore,
  TenantContext,
} from '@platform/observability';
import {
  AcrossShards,
  EntityManagerProvider,
  PersistenceContextProvider,
  TenantMaintenanceSession,
} from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { ShardedSagaScopes } from '../saga/sharded-saga-scopes.js';
import { platformSagaShardEntities } from '../saga/platform-saga-shard-entities.js';
import { SagaInstanceMapper } from '../saga/saga-instance.mapper.js';
import { SagaStepLogMapper } from '../saga/saga-step-log.mapper.js';
import { TypeOrmSagaStore } from '../saga/typeorm-saga-store.js';

/**
 * Postgres saga store for `SagaModule`: declares the log tables
 * in the tenant shard and provides `TypeOrmSagaStore` and
 * `ShardedSagaScopes`. It is global, like `SagaModule`. It goes before `SagaModule`:
 *
 * ```ts
 * imports: [
 *   SagaPostgresModule,
 *   SagaModule.forRoot({ store: TypeOrmSagaStore, scopes: ShardedSagaScopes }),
 * ]
 * ```
 */
@Global()
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [...platformSagaShardEntities],
      sharding: { key: ShardKey.Tenant },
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
      provide: ShardedSagaScopes,
      useFactory: (store: RequestContextStore) =>
        new ShardedSagaScopes(new TenantContext(store)),
      inject: [RequestContextStore],
    },
  ],
  exports: [TypeOrmSagaStore, ShardedSagaScopes],
})
export class SagaPostgresModule {}
