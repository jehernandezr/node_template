import { Module } from '@nestjs/common';
import {
  BackofficeApiTenantDirectoryCalls,
  BackofficeApiTenantDirectoryDescribeCall,
  BackofficeApiTenantSagasCall,
  BackofficeApiTenantMoveCalls,
  backofficeApiContract,
} from '@contracts/backoffice-api';
import { TokenAudience } from '@contracts/identity';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
import { BACKOFFICE_API_ERROR_CATALOGS } from './shared/constants/backoffice-api-error-catalogs.constants.ts';
import { CompaniesModule } from './modules/companies/companies.module.ts';
// generated:modules:imports

/**
 * Root module of backoffice-api, the backoffice BFF: it accepts only `aud: backoffice` tokens and reads the company
 * console from the internal API of every service.
 */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: backofficeApiContract,
      catalogs: BACKOFFICE_API_ERROR_CATALOGS,
      audience: TokenAudience.Backoffice,
    }),
    TenantMoveModule.forFeature({
      calls: BackofficeApiTenantMoveCalls,
      manifests: [
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      BackofficeApiTenantDirectoryDescribeCall,
    ),
    TenantSagasModule.forFeature(BackofficeApiTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: backofficeApiContract.service,
      manifests: [
        // generated:modules:manifests
      ],
      calls: BackofficeApiTenantDirectoryCalls,
    }),
    CompaniesModule,
    // generated:modules
  ],
})
export class BackofficeApiServiceModule {}
