import { Module } from '@nestjs/common';
import {
  SagasTenantDirectoryCalls,
  SagasTenantDirectoryDescribeCall,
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
import { SagasModule } from './modules/sagas/sagas.module.ts';
import { SAGAS_ERROR_CATALOGS } from './shared/constants/sagas-error-catalogs.constants.ts';
// generated:modules:imports

/** Root module of sagas: the saga engine with every saga, and the tenant directory calls. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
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
