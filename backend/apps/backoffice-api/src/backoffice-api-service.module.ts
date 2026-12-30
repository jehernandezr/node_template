import { Module } from '@nestjs/common';
import {
  BackofficeApiTenantDirectoryRpcs,
  BackofficeApiTenantDirectoryDescribeRpc,
  BackofficeApiTenantMoveRpcs,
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
import { BACKOFFICE_API_ERROR_CATALOGS } from './shared/constants/backoffice-api-error-catalogs.constants.ts';
import { CompaniesModule } from './modules/companies/companies.module.ts';
import { JobsModule } from './modules/jobs/jobs.module.ts';
import { FeatureFlagsModule } from './modules/feature-flags/feature-flags.module.ts';
import { AgreementsModule } from './modules/agreements/agreements.module.ts';
import { ReconciliationModule } from './modules/reconciliation/reconciliation.module.ts';
import { SagasModule } from './modules/sagas/sagas.module.ts';
import { DeadLettersModule } from './modules/dead-letters/dead-letters.module.ts';
import { OverviewModule } from './modules/overview/overview.module.ts';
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
      rpcs: BackofficeApiTenantMoveRpcs,
      manifests: [
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      BackofficeApiTenantDirectoryDescribeRpc,
    ),
    TenantDirectoryModule.forFeature({
      service: backofficeApiContract.service,
      manifests: [
        // generated:modules:manifests
      ],
      rpcs: BackofficeApiTenantDirectoryRpcs,
    }),
    CompaniesModule,
    JobsModule,
    FeatureFlagsModule,
    AgreementsModule,
    ReconciliationModule,
    SagasModule,
    DeadLettersModule,
    OverviewModule,
    // generated:modules
  ],
})
export class BackofficeApiServiceModule {}
