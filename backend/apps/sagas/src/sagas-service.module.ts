import { Module } from '@nestjs/common';
import {
  SagasTenantDirectoryCalls,
  SagasTenantDirectoryDescribeCall,
  SagasTenantSagasCall,
  SagasTenantMoveCalls,
  sagasContract,
} from '@contracts/sagas';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import {
  TypeOrmSagaDirectory,
  TypeOrmSagaStore,
} from '@platform/adapters-postgres';
import { SagaPostgresModule } from '@platform/adapters-postgres/nest';
import { SagaModule, TenantSagasModule } from '@platform/saga/nest';
import { SagasHomeTenant } from './modules/sagas/adapters/sagas-home-tenant.ts';
import { SagasModule } from './modules/sagas/sagas.module.ts';
import { SagasSettings } from './sagas.settings.ts';
import { SAGAS_ERROR_CATALOGS } from './shared/constants/sagas-error-catalogs.constants.ts';
// generated:modules:imports

/** Root module of sagas: the saga engine with its Postgres store, its modules and the tenant directory calls. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    SagaPostgresModule.withHomeTenant(SagasHomeTenant, [SagasSettings]),
    SagaModule.forRoot({
      store: TypeOrmSagaStore,
      directory: TypeOrmSagaDirectory,
    }),
    SagasModule,
    HttpModule.forRoot({
      contract: sagasContract,
      catalogs: SAGAS_ERROR_CATALOGS,
    }),
    TenantMoveModule.forFeature({
      calls: SagasTenantMoveCalls,
      manifests: [
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(SagasTenantDirectoryDescribeCall),
    TenantSagasModule.forFeature(SagasTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: sagasContract.service,
      manifests: [
        // generated:modules:manifests
      ],
      calls: SagasTenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class SagasServiceModule {}
