import {
  Global,
  Module,
  type DynamicModule,
  type Provider,
  type Type,
} from '@nestjs/common';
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
import { platformSagaShardEntities } from '../saga/platform-saga-shard-entities.ts';
import { SagaInstanceMapper } from '../saga/saga-instance.mapper.ts';
import { SagaStepLogMapper } from '../saga/saga-step-log.mapper.ts';
import { TypeOrmSagaStore } from '../saga/typeorm-saga-store.ts';
import { TypeOrmSagaDirectory } from '../saga/typeorm-saga-directory.ts';
import { SagaHomeTenant } from '../saga/saga-home-tenant.ts';

/**
 * Postgres saga store for `SagaModule`: declares the log tables
 * in the tenant shard and provides `TypeOrmSagaStore` and `TypeOrmSagaDirectory`, whose table
 * lives in the catalog. It is global, like `SagaModule`. It goes before `SagaModule`:
 *
 * ```ts
 * imports: [
 *   SagaPostgresModule,
 *   SagaModule.forRoot({
 *     store: TypeOrmSagaStore,
 *     directory: TypeOrmSagaDirectory,
 *   }),
 * ]
 * ```
 *
 * A service that keeps every saga under one home tenant imports `SagaPostgresModule.withHomeTenant(...)` instead.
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
        requests: RequestContextStore,
        logger?: LoggerPort,
        home?: SagaHomeTenant,
      ) =>
        new TypeOrmSagaStore({
          provider,
          context,
          acrossShards,
          maintenance,
          instances,
          steps,
          tenants: new TenantContext(requests),
          ...(logger === undefined ? {} : { logger }),
          ...(home === undefined ? {} : { homeTenantId: home.tenantId }),
        }),
      inject: [
        EntityManagerProvider,
        PersistenceContextProvider,
        AcrossShards,
        TenantMaintenanceSession,
        SagaInstanceMapper,
        SagaStepLogMapper,
        RequestContextStore,
        { token: LoggerPort, optional: true },
        { token: SagaHomeTenant, optional: true },
      ],
    },
    {
      provide: TypeOrmSagaDirectory,
      useFactory: (catalog: CatalogDataSource) =>
        new TypeOrmSagaDirectory(catalog),
      inject: [CatalogDataSource],
    },
  ],
  exports: [TypeOrmSagaStore, TypeOrmSagaDirectory],
})
export class SagaPostgresModule {
  /**
   * The same store, routing every saga to the shard of one home tenant.
   * @param homeTenant Class that gives the home tenant.
   * @param dependencies Providers the home tenant class needs.
   * @returns The module.
   */
  static withHomeTenant(
    homeTenant: Type<SagaHomeTenant>,
    dependencies: readonly Provider[] = [],
  ): DynamicModule {
    return {
      module: SagaPostgresModule,
      providers: [
        ...dependencies,
        { provide: SagaHomeTenant, useClass: homeTenant },
      ],
    };
  }
}
